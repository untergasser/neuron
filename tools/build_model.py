#!/usr/bin/env python3
"""Recalculate the model of the simulation from the drawn shapes in neuron.svg.

The invisible group "model" in neuron.svg holds the center lines of all neurons, one
polyline per branch. This script calculates them from the shapes and replaces the group
in the file. Run it after changing the outline of a neuron or of a Schwann cell:

    python3 tools/build_model.py              changes neuron.svg next to tools/
    python3 tools/build_model.py copy.svg     changes copy.svg

It needs Python 3 with numpy and scipy. How it works:

1. Each shape is filled into a mask with one pixel per drawing unit.
2. The mask is thinned to a line one pixel wide (Zhang-Suen).
3. The pixels are joined into a tree. Short side branches from bumps in the outline are
   removed, and each branch is simplified to a few corners (Douglas-Peucker).
4. The cell body of the main neuron is the largest circle that fits into its shape. Its
   branches end at the edge of the circle; the simulation treats it as a single point.
5. The Schwann cells divide the main axon into the hillock, the myelinated parts, the
   nodes of Ranvier and the unmyelinated end.
"""

import re
import sys
import xml.dom.minidom
from pathlib import Path

import numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import minimum_spanning_tree

SVG_FILE = Path(__file__).resolve().parent.parent / 'neuron.svg'
VIEW_BOX = '0 -620 2236 1596'
WIDTH, HEIGHT = 2236, 1596   # size of the drawing, one pixel per unit
TOP = -620                   # y of the top edge; pixel (row, column) is x = column, y = TOP + row
SPUR = 12                    # shorter end branches are bumps in the outline
TOLERANCE = 1.5              # how far a simplified branch may deviate from the pixels
CURVE_STEPS = 24             # straight pieces per Bezier curve when filling a shape
NUMBER = r'-?(?:\d+\.?\d*|\.\d+)'
NEIGHBOR_STEPS = ((0, 1, 1.0), (1, 0, 1.0), (1, 1, 2 ** 0.5), (1, -1, 2 ** 0.5))

NEURONS = ['cell', 'axon_top', 'axon_middle', 'axon_bottom', 'axon_inhibitory',
           'dendrite_top', 'dendrite_bottom']
DENDRITES = ['dendrite_top', 'dendrite_bottom']

MODEL_START = ('  <!-- ===== Model: center lines of the neurons for the simulation'
               ' (invisible) =====')
MODEL_COMMENT = [
    MODEL_START,
    '       Calculated from the drawn shapes by tools/build_model.py: run it again after',
    '       changing a shape instead of editing this group. One path per branch; branches',
    '       that share an end point are connected, ends at the edge of model_soma belong',
    '       to the cell body. data-kind: dendrite, hillock, axon, myelinated or node;',
    '       data-diameter: median thickness of the branch in drawing units. -->',
]
MODEL_END = '\n  </g>'


# ----- Shapes -----

def has_transform(element):
    """True if the element or one of its groups is moved, turned or scaled."""
    while element is not None and element.nodeType == element.ELEMENT_NODE:
        if element.getAttribute('transform'):
            return True
        element = element.parentNode
    return False


def read_shapes(svg_text):
    """Path data of the neurons and of the Schwann cells (class "sheath")."""
    document = xml.dom.minidom.parseString(svg_text.encode('utf-8'))
    if document.documentElement.getAttribute('viewBox') != VIEW_BOX:
        sys.exit(f'The viewBox is no longer "{VIEW_BOX}": adapt the constants of this script.')
    shapes = {'sheaths': []}
    for element in document.getElementsByTagName('path'):
        name = element.getAttribute('id')
        is_sheath = 'sheath' in element.getAttribute('class').split()
        if name not in NEURONS and not is_sheath:
            continue
        if has_transform(element):
            sys.exit(f'Shape {name or "sheath"}: transforms are not supported.')
        if is_sheath:
            shapes['sheaths'].append(element.getAttribute('d'))
        else:
            shapes[name] = [element.getAttribute('d')]
    for name in NEURONS:
        if name not in shapes:
            sys.exit(f'Shape {name} not found.')
    if not shapes['sheaths']:
        sys.exit('No Schwann cell (class "sheath") found.')
    return shapes


def bezier_points(start, numbers):
    """Points along one cubic Bezier curve, without its start point."""
    x0, y0 = start
    x1, y1, x2, y2, x3, y3 = numbers
    points = []
    for step in range(1, CURVE_STEPS + 1):
        t = step / CURVE_STEPS
        s = 1 - t
        x = s ** 3 * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t ** 3 * x3
        y = s ** 3 * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * y3
        points.append((x, y))
    return points


def outline(path_data):
    """Corners of a path made of one M, then C and Z: the only commands the shapes use."""
    points = []
    for letter, arguments in re.findall(r'([A-Za-z])([^A-Za-z]*)', path_data):
        numbers = [float(text) for text in re.findall(NUMBER, arguments)]
        if letter == 'M' and len(numbers) == 2 and not points:
            points.append((numbers[0], numbers[1]))
        elif letter == 'C' and points and numbers and len(numbers) % 6 == 0:
            for start in range(0, len(numbers), 6):
                points.extend(bezier_points(points[-1], numbers[start:start + 6]))
        elif letter == 'Z' and not numbers:
            pass   # the outline is closed anyway
        else:
            sys.exit(f'Path command {letter} is not supported: only one M, then C and Z.')
    return np.array(points)


def fill(inside, corners):
    """Sets the pixels whose centers lie inside the polygon, as the browser draws it."""
    x0 = corners[:, 0]
    y0 = corners[:, 1] - TOP
    x1 = np.roll(x0, -1)
    y1 = np.roll(y0, -1)
    centers = np.arange(WIDTH) + 0.5
    for row in range(HEIGHT):
        y = row + 0.5
        crosses = (y0 <= y) != (y1 <= y)
        if not crosses.any():
            continue
        share = (y - y0[crosses]) / (y1[crosses] - y0[crosses])
        edges = np.sort(x0[crosses] + share * (x1[crosses] - x0[crosses]))
        for left, right in zip(edges[0::2], edges[1::2]):
            first = np.searchsorted(centers, left, side='right')
            stop = np.searchsorted(centers, right, side='left')
            inside[row, first:stop] = True


def mask(paths):
    """True for the pixels inside one of the paths."""
    inside = np.zeros((HEIGHT, WIDTH), dtype=bool)
    for path_data in paths:
        fill(inside, outline(path_data))
    return inside


# ----- Center lines -----

def thin(inside):
    """Thins a filled area to a line one pixel wide (Zhang-Suen)."""
    m = inside.astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            p = np.pad(m, 1)
            # The eight neighbors, clockwise from the one above
            p2, p3, p4 = p[:-2, 1:-1], p[:-2, 2:], p[1:-1, 2:]
            p5, p6, p7 = p[2:, 2:], p[2:, 1:-1], p[2:, :-2]
            p8, p9 = p[1:-1, :-2], p[:-2, :-2]
            ring = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            neighbors = sum(ring[:8])
            changes = np.zeros_like(m)
            for i in range(8):
                changes += (ring[i] == 0) & (ring[i + 1] == 1)
            if step == 0:
                condition = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                condition = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            remove = (m == 1) & (neighbors >= 2) & (neighbors <= 6) & (changes == 1)
            remove &= condition
            if remove.any():
                m[remove] = 0
                changed = True
        if not changed:
            return m.astype(bool)


def spanning_tree(skeleton):
    """Joins the pixels of the line into a tree, which removes stair steps and small loops.
    Returns the coordinates of the pixels and the neighbors of each pixel in the tree."""
    rows, columns = np.nonzero(skeleton)
    count = len(rows)
    number = -np.ones(skeleton.shape, dtype=np.int64)
    number[rows, columns] = np.arange(count)
    sources = []
    targets = []
    weights = []
    for d_row, d_column, weight in NEIGHBOR_STEPS:
        row2 = rows + d_row
        column2 = columns + d_column
        valid = (row2 < HEIGHT) & (column2 >= 0) & (column2 < WIDTH)
        source = np.nonzero(valid)[0]
        target = number[row2[valid], column2[valid]]
        found = target >= 0
        sources.append(source[found])
        targets.append(target[found])
        weights.append(np.full(int(found.sum()), weight))
    pairs = (np.concatenate(sources), np.concatenate(targets))
    links = coo_matrix((np.concatenate(weights), pairs), shape=(count, count))
    tree = minimum_spanning_tree(links).tocoo()
    neighbors = [[] for _ in range(count)]
    for a, b in zip(tree.row, tree.col):
        neighbors[a].append(b)
        neighbors[b].append(a)
    points = np.stack([columns, rows + TOP], axis=1).astype(float)
    return points, neighbors


def branches(neighbors):
    """Splits the tree into branches between ends and forks (lists of pixel numbers)."""
    knots = []
    for pixel, near in enumerate(neighbors):
        if len(near) != 2:
            knots.append(pixel)
    knot_set = set(knots)
    done = set()
    result = []
    for start in knots:
        for first in sorted(neighbors[start]):
            if (start, first) in done:
                continue
            way = [start, first]
            while way[-1] not in knot_set:
                previous = way[-2]
                for following in neighbors[way[-1]]:
                    if following != previous:
                        way.append(following)
                        break
            done.add((way[0], way[1]))
            done.add((way[-1], way[-2]))
            result.append(way)
    return result


def length_of(points, way):
    """Length of a branch, given as the numbers of its points."""
    steps = np.diff(points[way], axis=0)
    return float(np.hypot(steps[:, 0], steps[:, 1]).sum())


def remove_spurs(points, neighbors):
    """Removes short end branches until nothing changes any more."""
    while True:
        removed = False
        for way in branches(neighbors):
            first_free = len(neighbors[way[0]]) == 1
            last_free = len(neighbors[way[-1]]) == 1
            if first_free == last_free or length_of(points, way) >= SPUR:
                continue
            for a, b in zip(way[:-1], way[1:]):
                neighbors[a].remove(b)
                neighbors[b].remove(a)
            removed = True
        if not removed:
            return


def simplify(line, tolerance):
    """Douglas-Peucker: keeps only the points that carry the shape of the line."""
    if len(line) < 3:
        return line
    a = line[0]
    direction = line[-1] - a
    length = np.hypot(direction[0], direction[1])
    offsets = line - a
    if length == 0:
        distances = np.hypot(offsets[:, 0], offsets[:, 1])
    else:
        cross = direction[0] * offsets[:, 1] - direction[1] * offsets[:, 0]
        distances = np.abs(cross) / length
    farthest = int(np.argmax(distances))
    if distances[farthest] <= tolerance:
        return np.array([line[0], line[-1]])
    left = simplify(line[:farthest + 1], tolerance)
    right = simplify(line[farthest:], tolerance)
    return np.vstack([left[:-1], right])


def center_lines(inside, with_soma):
    """Branches of one shape with their median diameter. For the main cell also the cell
    body: the largest circle inside the shape, without the lines inside it."""
    distance = ndimage.distance_transform_edt(inside)
    skeleton = thin(inside)
    soma = None
    if with_soma:
        row, column = np.unravel_index(np.argmax(distance), distance.shape)
        radius = float(distance[row, column])
        soma = {'x': int(column), 'y': int(row + TOP), 'r': round(radius, 1)}
        all_rows, all_columns = np.ogrid[:HEIGHT, :WIDTH]
        in_circle = (all_rows - row) ** 2 + (all_columns - column) ** 2 <= radius ** 2
        skeleton[in_circle] = False
    points, neighbors = spanning_tree(skeleton)
    remove_spurs(points, neighbors)
    result = []
    for way in branches(neighbors):
        line = simplify(points[way], TOLERANCE)
        diameters = []
        for x, y in points[way]:
            diameters.append(2 * distance[int(y) - TOP, int(x)])
        result.append({'points': np.round(line).astype(int).tolist(),
                       'diameter': round(float(np.median(diameters)), 1)})
    return soma, result


# ----- Kinds of the branches -----

def distance_between(a, b):
    """Distance between two points (x, y)."""
    return float(np.hypot(a[0] - b[0], a[1] - b[1]))


def at_soma(point, soma):
    """True for the ends of branches at the edge of the cell body."""
    return distance_between(point, (soma['x'], soma['y'])) <= soma['r'] + 4


def find_axon(soma, cell_branches):
    """Number of the branch that leaves the cell body to the right: the axon."""
    found = []
    for index, branch in enumerate(cell_branches):
        for end in (branch['points'][0], branch['points'][-1]):
            to_the_right = end[0] > soma['x'] + 50 and abs(end[1] - soma['y']) < 40
            if at_soma(end, soma) and to_the_right and index not in found:
                found.append(index)
    if len(found) != 1:
        sys.exit(f'Expected one axon to the right of the cell body, found {len(found)}.')
    return found[0]


def beyond(fork, axon_index, cell_branches):
    """Numbers of the branches that are connected to the axon beyond its fork."""
    found = set()
    open_ends = [tuple(fork)]
    seen = {tuple(fork)}
    while open_ends:
        knot = open_ends.pop()
        for index, branch in enumerate(cell_branches):
            if index == axon_index or index in found:
                continue
            ends = (tuple(branch['points'][0]), tuple(branch['points'][-1]))
            if knot not in ends:
                continue
            found.add(index)
            for end in ends:
                if end not in seen:
                    seen.add(end)
                    open_ends.append(end)
    return found


def dense(points):
    """The polyline in steps of about one unit."""
    result = [np.array(points[0], float)]
    for a, b in zip(points[:-1], points[1:]):
        a = np.array(a, float)
        b = np.array(b, float)
        steps = max(1, int(np.ceil(distance_between(a, b))))
        for i in range(1, steps + 1):
            result.append(a + (b - a) * i / steps)
    return np.array(result)


def split_axon(axon, sheaths):
    """Divides the axon by the Schwann cells into hillock, myelinated parts, nodes of
    Ranvier and the unmyelinated end."""
    samples = dense(axon['points'])
    covered = []
    for x, y in samples:
        covered.append(bool(sheaths[int(round(y)) - TOP, int(round(x))]))
    if True not in covered:
        sys.exit('No Schwann cell lies on the axon.')
    first = covered.index(True)
    last = len(covered) - 1 - covered[::-1].index(True)
    kinds = []
    for index, inside in enumerate(covered):
        if inside:
            kinds.append('myelinated')
        elif index < first:
            kinds.append('hillock')
        elif index > last:
            kinds.append('axon')
        else:
            kinds.append('node')
    parts = []
    start = 0
    for index in range(1, len(kinds) + 1):
        if index < len(kinds) and kinds[index] == kinds[start]:
            continue
        piece = samples[max(start - 1, 0):index]   # starts where the previous part ended
        line = simplify(piece, TOLERANCE)
        parts.append({'kind': kinds[start], 'diameter': axon['diameter'],
                      'points': np.round(line).astype(int).tolist()})
        start = index
    return parts


def sorted_branches(branch_list, kind, starts_first):
    """Gives each branch its kind and a fixed direction; sorted for a stable file."""
    result = []
    for branch in branch_list:
        points = branch['points']
        if starts_first(points[-1], points[0]):
            points = points[::-1]
        result.append(dict(branch, kind=kind, points=points))
    result.sort(key=lambda branch: (branch['points'][0], branch['points'][-1]))
    return result


def kinds_of_main_cell(soma, cell_branches, sheaths):
    """Divides the main cell into the parts of its axon, its terminal branches and its
    dendrites. Each branch starts at the end nearer to the cell body."""
    center = (soma['x'], soma['y'])

    def nearer_to_center(a, b):
        """True if a lies nearer to the center of the cell body than b."""
        return distance_between(a, center) < distance_between(b, center)

    axon_index = find_axon(soma, cell_branches)
    axon = cell_branches[axon_index]
    if not at_soma(axon['points'][0], soma):
        axon['points'] = axon['points'][::-1]
    terminal_indices = beyond(axon['points'][-1], axon_index, cell_branches)
    terminals = []
    dendrites = []
    for index, branch in enumerate(cell_branches):
        if index in terminal_indices:
            terminals.append(branch)
        elif index != axon_index:
            dendrites.append(branch)
    result = split_axon(axon, sheaths)
    result += sorted_branches(terminals, 'axon', nearer_to_center)
    result += sorted_branches(dendrites, 'dendrite', nearer_to_center)
    return result


def further_left(a, b):
    """True if a lies further to the left than b."""
    return a[0] < b[0]


# ----- Markup -----

def path_markup(branch):
    """A branch as a path element, with short lines."""
    pairs = []
    for x, y in branch['points']:
        pairs.append(f'{x} {y}')
    pieces = ['M ' + pairs[0]]
    for pair in pairs[1:]:
        pieces.append('L ' + pair)
    lines = []
    line = ''
    for piece in pieces:
        if len(line) + len(piece) + 1 > 76:
            lines.append(line)
            line = ''
        line = (line + ' ' + piece).strip()
    lines.append(line)
    head = f'      <path data-kind="{branch["kind"]}" data-diameter="{branch["diameter"]:g}"'
    if len(lines) == 1 and len(head) + len(lines[0]) + 8 <= 100:
        return f'{head} d="{lines[0]}" />'
    inner = []
    for text in lines:
        inner.append('        ' + text)
    return head + ' d="\n' + '\n'.join(inner) + '" />'


def model_markup(soma, groups):
    """The whole group "model" as text for the SVG file."""
    lines = list(MODEL_COMMENT)
    lines.append('  <g id="model" display="none">')
    lines.append(f'    <circle id="model_soma" data-kind="soma" cx="{soma["x"]}"'
                 f' cy="{soma["y"]}" r="{soma["r"]:g}" />')
    for name in NEURONS:
        lines.append('')
        lines.append(f'    <g id="model_{name}" data-shape="{name}">')
        for branch in groups[name]:
            lines.append(path_markup(branch))
        lines.append('    </g>')
    lines.append('  </g>')
    return '\n'.join(lines)


def replace_model(svg_text, markup):
    """Replaces the comment and the group "model" in the text of the SVG."""
    start = svg_text.find(MODEL_START)
    group = svg_text.find('<g id="model" display="none">', start)
    end = svg_text.find(MODEL_END, group)
    if start < 0 or group < 0 or end < 0:
        sys.exit('The group "model" with its comment was not found.')
    return svg_text[:start] + markup + svg_text[end + len(MODEL_END):]


def main():
    """Calculates the model from the shapes and writes it into the file."""
    if len(sys.argv) > 2:
        sys.exit('Usage: python3 tools/build_model.py [file.svg]')
    svg_file = SVG_FILE
    if len(sys.argv) == 2:
        svg_file = Path(sys.argv[1])
    svg_text = svg_file.read_text(encoding='utf-8')
    shapes = read_shapes(svg_text)
    sheaths = mask(shapes['sheaths'])
    groups = {}
    soma = None
    for name in NEURONS:
        found_soma, found = center_lines(mask(shapes[name]), with_soma=(name == 'cell'))
        if name == 'cell':
            soma = found_soma
            groups[name] = kinds_of_main_cell(soma, found, sheaths)
        elif name in DENDRITES:
            groups[name] = sorted_branches(found, 'dendrite', further_left)
        else:
            groups[name] = sorted_branches(found, 'axon', further_left)
        print(f'{name}: {len(groups[name])} branches')
    with open(svg_file, 'w', encoding='utf-8', newline='\n') as output:
        output.write(replace_model(svg_text, model_markup(soma, groups)))
    print(f'Cell body at {soma["x"]} {soma["y"]}, radius {soma["r"]:g}. Written: {svg_file}')


if __name__ == '__main__':
    main()
