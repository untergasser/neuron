# Neuron: interactive neuron for teaching

Simulation of a neuron in the browser, pure SVG + JavaScript, without libraries.
Model for structure and look: https://github.com/untergasser/eudiometer
Repository: https://github.com/untergasser/neuron (GPL-3.0)
Address: https://untergasser.github.io/neuron/

## Status (2026-12-19)

- Drawing, devices, control box, legal notice and privacy policy are done.
- The simulation works: calculation, stimulus, synapses, oscilloscopes, myelin sheath,
  voltage colors. The background pages in `about/` describe this state, the tutorial in
  `tutorial/` works with it.
- The simulation is online with GitHub Pages; what is pushed to `main` appears there.

| Works | Still missing |
|---|---|
| Controls of all devices (steps with − and +) | |
| Clock with play, pause, stop and slow motion | |
| Action potentials on the model points (Hodgkin-Huxley) | |
| Synapses: EPSP, IPSP, summation on every axon, transmission to the right | |
| Single pulse and pulse train stimulate what a needle touches | |
| Oscilloscopes: scrolling picture or beam, up to 2 s/Div, center, pulse strips | |
| Checkbox "Myelin sheath": saltatory conduction | |
| Checkbox "Voltage in color" (also key F) colors the cells by their voltage | |
| Checkbox "Labels" | |
| Needles movable (mouse, finger, arrow keys), cables follow | |
| Five languages, preselected from the browser | Have native speakers check the translations |
| Model points from the shapes, key P shows them | |

## Files

- `index.html`: title, footer, loads `neuron.svg` with `<object>`, shows title and
  footer in the language of the drawing
- `neuron.svg`: **single source** for drawing, devices, styles, script and translations
- `base.css`: look of all HTML pages
- `legal/impressum.html`, `legal/privacy.html`: legal notice and privacy policy, in German
- `about/de.html`, `en`, `es`, `fr`, `zh`: background page for upper secondary students
  (biology of signal conduction, how the simulation calculates, simplifications,
  sources), one file per language, linked as "Background" in the footer
- `tutorial/de.html`, `en`, `es`, `fr`, `zh`: learning unit with 19 experiments and 15 tasks
  (solutions fold out), follows topic Q2.3 of the Hessian curriculum, figures as SVG in the
  page; linked as "Tutorial" in the footer, opens in a new tab
- `code_introduction.md`: explains the script for upper secondary students, with changes to
  try out
- `tools/build_model.py`: calculates the group `model` in `neuron.svg` from the drawn
  shapes (Python 3 with numpy and scipy)
- `tools/test_simulation.js`: tests the calculation without a browser
  (`node tools/test_simulation.js`)

There is no build step. The SVG is edited directly; only the group `model` is generated.

## Fixed rules

1. **The script stays in the SVG.** Only then does the page also work on double-click
   (`file://`). A script in `index.html` could not reach the SVG there. Only exception:
   `index.html` receives language, title and link texts via `postMessage`, and asks for them
   once, in case the drawing was ready first. Check the sender with `window.frames[0]`,
   because the `contentWindow` of the `<object>` is `null` in Firefox under `file://`.
2. **Load nothing from other servers, no cookies, no localStorage.** That is what
   `legal/privacy.html` promises. Whoever changes this must adapt the text there.
3. **The SVG must also look right in Inkscape and LibreOffice.** Therefore no CSS
   variables, no `<foreignObject>` and no `href` between gradients in the SVG.
4. **Valid XML:** script inside `<![CDATA[ ... ]]>`, no `--` inside comments.
5. **Readable in a text editor:** 2 spaces per level, no tabs, at most 100 characters per
   line, attributes of long tags one below the other, curve data in columns. Never run an
   automatic formatter over the SVG.
6. **English in the code:** HTML, CSS, JavaScript, SVG markup, IDs, classes, `data-`
   attributes, variables, functions, comments, file names and these notes are English.
   Only user-facing texts (labels, buttons, `aria-label`, description) exist in five
   languages. Exception: legal notice and privacy policy stay German, the legally
   binding version.
7. Do not rename existing IDs without need; the script depends on them.
8. **Five languages:** texts are English in `neuron.svg` and `index.html`; German,
   Spanish, French and Chinese are in `TRANSLATIONS` (key = English text). Every new
   visible text and every new `aria-label` needs an entry there in all four languages.
   Texts with little space get `data-max-width`; the script then sets them smaller.
9. **The background page must match the simulation.** When the model, its
   simplifications or the controls change, update all five files in `about/` together.
   Every fact there needs a source in its source list.
10. **The tutorial must match the simulation.** Its settings, needle places and results were
    measured in the simulation. When the model, the controls or the initial state change,
    repeat the experiments and update all five files in `tutorial/` together. Numbers and
    ids (`experiment-5`, `task-3`) are the same in every language. Facts need a source too.
11. **The script is also for upper secondary students to read:** meaningful names, short
    comments in simple English. `code_introduction.md` must match it: when names or values
    change, update it and measure its numbers and "Try it yourself" again.

## Design, as decided by the user

- Whole page including title and footer in the background color of the drawing, no boxes.
- Synapses sit **on the sides of the branches**, never at the tips of the dendrites.
- Dendrites on the right: slender, forked like those of the main cell, not like roots.
- Inhibitory axon reddish, on the left dendrite **exactly opposite** the synapse of the
  salmon-colored excitatory axon.
- Only one synapse is labeled. "Axons of presynaptic neurons" is at the bottom.
- Medium very light blue, from the inside out `#f9fdff`, `#f2fafe`, `#e4f3fc`.
- Dish seen from above. The row of devices above it is about 2/3 as high as the dish.
- All devices are as high as the control box (540 units).
- Terminals the same on all devices: minus left, plus right. Minus goes to the common
  ground, plus to the needles. In the initial position no cables cross; when the user
  moves needles, they may cross.
- In the initial position no label lies under a needle or a cable.
- Each pulse generator has three needles; two of them are initially in the medium near
  the ground. All needles can be moved freely in the picture; their tilt stays the same.
- The control box is not a device: no fill, only a thin frame. Play, pause, stop at the
  bottom right, followed after a small gap by the snowflake (all needles to the ground) and
  "Reset". A second click on pause lets the clock go on, just like start. Time in the format
  `h:mm:ss ms`. Slow motion up to 10000×, 1000× at the start. Below it the language choice as a
  drop-down list (each language in its own name; more languages may follow), then the
  checkboxes in two columns, without headings: "Labels" (all of them) and "Voltage in
  color" (the same as key F), "Myelin sheath" and "Scrolling picture", then across the
  width "Same time on all oscilloscopes".
- "Reset" asks inside the picture (group `confirm`, not `confirm()`: Chrome blocks that
  under `file://`) and then sets everything back to the start; only the language stays.
- The snowflake puts all needles to their places in the medium near the ground
  (`data-park`): at once if every needle is still in its initial position or already
  there, otherwise only after the same dialog with its own question.
- Generator: bottom left the single pulse (lightning, blue for 200 ms when fired), on the
  right on/off for the pulse train (blue when on, off at the start). While the generator
  is on, the pulse icon at the top lights up (CSS `:has()`).
- The word "Ground" belongs to the labels; the circuit symbol always stays.
- Language preselected from the browser, otherwise English. Legal notice and privacy
  policy stay German; only their link texts and the title are translated.
- At the start, labels, voltage colors and myelin sheath are off: checkboxes `false`,
  the groups in the SVG with `display="none"`. The script switches via this attribute.
  "Same time on all oscilloscopes" and "Scrolling picture" are on at the start, and on all
  four oscilloscopes both pulse buttons are pressed.
- Oscilloscope screens: 12 × 12 divisions, grid a bit stronger. Brighter: the vertical
  center line and the line of 0 mV, which moves with "Center"; at the start 0 mV lies on
  a grid line. "Scrolling picture": new values at the right edge, the picture moves to the
  left; without it the beam runs from left to right and overwrites the last sweep. A change
  of the slow motion clears the screens (picture: it fills from the right; beam: it starts
  on the left); not while the clock stands at zero.
- Long times per division: each column shows the highest and lowest value (peak detection
  from blocks of 1 ms), never an average.
- The myelin sheath takes its labels along when it is hidden. The axon runs
  continuously underneath.
- Tutorial: at the excitatory and the inhibitory synapse first the experiments that measure
  the properties, then the explanation. Poisons come after the summation, but for both courses.

## Meaning of the settings

- **Voltage** on the pulse generator = height of the pulses, −200 to +200 mV in steps of
  5 mV, start 70 mV. 0 = no stimulus, negative = reversed polarity.
- **Gap between pulses** = pause from the end of one pulse to the start of the next.
  0 = no train, single pulses only.
- **Pulse duration** 0 = no pulse at all; "single pulse" is then disabled.
- **Slow motion** 1000 = the experiment time runs a thousand times slower than real time.
- **Div** = one division. Screen: 12 × 12 divisions of 20 units each.
- **Time** of an oscilloscope follows the slow motion: a sweep keeps its real duration
  (within the steps 0.1 ms/Div to 2 s/Div; from 1000 ms on shown in seconds). With "Same
  time on all oscilloscopes" all four take the time the user set last.
- **Center** of an oscilloscope = the voltage on the horizontal center line, −100 to
  +100 mV in steps of 10 mV, start −20 mV: 0 mV then lies one division above the center,
  and an action potential (−80 to +40 mV) fills the middle of the screen.

## Structure of the SVG

Coordinates: x 0 to 2236, y −620 to 976. The dish starts at y = 0, the devices are above
it. Inside a device, coordinates count from its top left corner.

Main groups from back to front: `background`, `dish`, `medium`, `ground`, `neurons`,
`voltage_colors`, `myelin_sheath`, `labels_myelin`, `labels_general`, `devices`,
`control_box`, `needles`, `cables`, `model`, `model_points`, `confirm`. Overview in the
header comment of the file.

**Model of the simulation:** the invisible group `model` holds the center lines of all
neurons, one polyline per branch, calculated from the drawn shapes (skeleton of each shape,
cell body as the largest circle inside `cell`, kinds of the main axon from the masks of the
Schwann cells). Branches that share an end point are connected; ends at the edge of
`model_soma` belong to the single cell body point. After changing a neuron or a Schwann
cell, run `python3 tools/build_model.py`; never edit the group by hand. The key P shows
the points (`model_points`): about 610 points, 16 units apart.

ID patterns (n = device number, k = generator 1 or 2):

- `generator_n_voltage` (control kind `pulse_voltage`), `generator_n_pulse_duration`,
  `generator_n_pulse_gap`, `generator_n_single_pulse`, `generator_n_power`
- `oscilloscope_n_voltage`, `oscilloscope_n_time`, `oscilloscope_n_center` (control kind
  `center_voltage`), `oscilloscope_n_pulse_k`
- `oscilloscope_n_trace` (measured trace), `oscilloscope_n_trace_pulse_k` (pulse trace),
  `oscilloscope_n_zero` (line of 0 mV)
- `needle_generator_n`, `needle_generator_n_b`, `needle_generator_n_c`,
  `needle_oscilloscope_n`; each cable is named `cable_` instead of `needle_`
- `label_...`: one group per label, holding all of its lines
- `toggle_labels` (all labels), `toggle_voltage_colors`, `toggle_myelin_sheath`,
  `toggle_scrolling`, `toggle_same_time`, `park` (the snowflake), `reset`, `confirm` with
  `confirm_yes` and `confirm_no`
- `language_choice` (the field, text `language_current`) and `language_list` (the open
  list, one `.language` per language)

### Script

- Current value of a control: `controlValue('generator_1_pulse_duration')` (stored in
  `data-value`). Steps and units: constant `CONTROLS` (`offAtZero`: 0 shows as "0 (off)";
  `secondsUnit`: from 1000 ms on in seconds).
- `drawFrame(now)` runs on every frame while play is active: `simulate()` calculates up
  to the new time, `drawVoltages()` shows the colors, `drawOscilloscopes()` the screens.
  `clockTime` is the clock in ms, `neurons.time` the time the calculation reached (up to one
  `TIME_STEP` ahead), `slowMotion` the factor.
- Per frame, the real time advances by at most 100 ms (protection for background tabs),
  and the calculation takes at most `COMPUTE_BUDGET` ms; on a slow computer the clock lags.
- `setPlayState('stop')` sets `clockTime` to 0 and calls `restartSimulation()`: cell at rest,
  single pulses forgotten, pulse trains that are on begin again at 0.
- `resetAll()` uses the initial state from the SVG (`initial`). Add new controls there.
- The dialog `confirm` asks the questions in `QUESTIONS` (reset, park) and sets its texts
  when it opens; `parkNeedles()` puts the needles to `needle.park`.
- On/off of the generators is the `aria-pressed` of `generator_n_power`.
- Oscilloscopes: `recordStep()` writes the voltage at each oscilloscope needle and the
  pulses into two rings: every step for the last 240 ms (`stepRecord`), and blocks of 20
  steps (1 ms) with first, lowest, highest and last value for the longest sweep, 24 s
  (`blockRecord`). `drawOscilloscope()` draws from them (columns of 1 ms or more from the
  blocks), so a change of ms/Div while paused redraws at once. `clearScreens()` sets
  `clearedAt`: the screens show nothing from before; `restartSimulation()` sets it back to
  `-Infinity`.
  Each time control remembers its real time per division (`realTimePerDivision`);
  `followSlowMotion()` sets the steps after a change of the slow motion.
- `needles`: all needles with `x`, `y` (tip) and `angle`, always up to date.
  `touchedPoint(needle)` gives the model point it touches, -1 in the medium.
- `buildModel()` returns the points (`x`, `y`, `kind`, `shape`; the cell body also
  `radius`) and the links (`start`, `end`, `diameter`, `kind`). `POINT_DISTANCE` sets the
  spacing.
- `createNeurons(model)` prepares the calculation with `measureFibers()`, `orderPoints()` and
  `connectToOutside()` (membrane per kind: `MEMBRANE`; synapses:
  `findSynapses()`), `calculateStep(neurons)` calculates one `TIME_STEP` (0.05 ms) with the
  currents in `neurons.current`: synapses, gates, voltages; `needleCurrent()` gives the
  current of a needle; `applyMyelin()` switches the kinds in `MEMBRANE_WITH_MYELIN` (called
  by `showLayers()`, which also calls `showVoltageColors()`). The section "Simulation: the
  membrane voltage" uses no DOM: `tools/test_simulation.js` runs it.
- Output texts that the script creates via `translate('English text')`.

## Geometry for the animation

All lines are checked: they run inside the drawn shape. Points as x y.

**Center lines, in the direction of excitation:**

| Path | Line |
|---|---|
| `axon_top` (green) | `M 110 266 C 185 284, 255 228, 335 230 C 395 232, 483 228, 504 293` |
| `axon_middle` (salmon) | `M 110 390 C 185 414, 245 356, 315 352 C 383 348, 485 354, 517 446` |
| `axon_inhibitory` (red) | `M 110 538 C 185 526, 265 574, 385 579 C 443 582, 508 584, 514 525` |
| `axon_bottom` (turquoise), trunk | `M 110 768 C 185 794, 255 742, 335 728` |
| turquoise, branch 1 | `M 335 728 C 385 716, 385 592, 523 607` |
| turquoise, branch 2 | `M 335 728 C 385 720, 455 716, 527 689` |
| turquoise, branch 3 | `M 335 728 C 395 742, 571 858, 584 738` |
| main axon from the axon hillock | `M 763 498 C 885 514, 1005 572, 1165 552 C 1325 532, 1415 472, 1587 492` |
| fork top / bottom | `M 1587 492 C 1617 495, 1631 464, 1651 436` / `M 1587 492 C 1619 498, 1637 518, 1657 548` |
| to terminal 1 / 2 | `M 1651 436 C 1671 402, 1677 348, 1717 308` / `M 1651 436 C 1677 400, 1729 424, 1773 398` |
| to terminal 3 / 4 | `M 1657 548 C 1687 574, 1729 504, 1787 508` / `M 1657 548 C 1679 574, 1727 572, 1765 618` |
| to terminal 5 | `M 1657 548 C 1669 588, 1655 632, 1681 688` |

**Synaptic clefts on the left:** green 493 304, salmon 510 459, inhibitory 510 512,
turquoise 530 621, 538 700 and 569 736.

**Terminals on the right (center):** 1: 1729 296, 2: 1788 390, 3: 1804 509, 4: 1776 632,
5: 1688 704. Terminals 1 and 2 touch `dendrite_top`, 3 to 5 touch `dendrite_bottom`.

**Nodes of Ranvier:** 1072 556, 1240 539, 1405 500.

**Dendrites on the right (polylines from the synapse to the edge):**

- top, from terminal 1: 1685 259, 1811 277, 1917 296, 2031 278, 2129 260
- top, from terminal 2: 1749 356, 1859 362, 1917 296, then on as above
- bottom, from terminal 3: 1761 533, 1871 549, 1975 614, 2057 636, 2129 656
- bottom, from terminal 4: 1735 654, 1873 681, 1975 614, then on
- bottom, from terminal 5: 1647 742, 1779 717, 1873 681, then on

**Needle tips in the initial position:**

| Device | Tip | Place |
|---|---|---|
| Pulse generator 1 | 205 768 | turquoise axon (three synapses) |
| Pulse generator 1, needles b and c | 225 140, 280 160 | medium near the ground |
| Pulse generator 2 | 350 230 | green axon |
| Pulse generator 2, needles b and c | 480 145, 528 160 | medium near the ground |
| Oscilloscope 1 | 550 490 | middle dendrite on the left, between fork and cell body |
| Oscilloscope 2 | 850 517 | axon hillock |
| Oscilloscope 3 | 1405 499 | 3rd node of Ranvier |
| Oscilloscope 4 | 1880 290 | `dendrite_top` of the postsynaptic cell |

**Places near the ground** (`data-park`, the snowflake): generator 1: 150 175, 225 140,
280 160; generator 2: 360 165, 480 145, 528 160; oscilloscopes 1 to 4: 620 165, 980 160,
1330 160, 1760 170. They touch no cell and cover no label.

Moving a needle: `translate(x y)` is the tip, `rotate()` the tilt; the needle is 140
units long. The cable must keep the form `M socket C point 1, point 2, handle end`:
point 1 straight below the socket, point 2 in line with the needle. The script reads the
cable shape from it and keeps it in the same proportion when the needle is moved.

## Simulation, as decided by the user

- Didactic, not precise: Hodgkin-Huxley (1952) as the basis, values chosen so that the
  effects show.
- Fibers are chains of points, the cell body is a single point (same voltage everywhere).
  Dendrites are passive; an EPSP becomes weaker with distance.
- A needle acts if its tip lies in a drawn neuron or at most 3 units from it
  (`TOUCH_DISTANCE`), then on the nearest point of that shape. In the medium a generator has
  no effect and an oscilloscope shows 0 mV.
- Synapses form where an axon ends close to another cell; `axon_inhibitory` inhibits.
- Summation: each axon alone stays below the threshold, any two together reach it
  (spatial); each axon as a pulse train with a short gap fires after about 4 to 5 pulses
  (temporal). The single synapse of each upper axon therefore acts more strongly
  (`SYNAPSE_WEIGHT`); the background page says that synapses differ in strength.
- Inhibition dampens, but does not block (2026-12-18): pulse trains on two axons with the
  inhibitory axon in the same train fire less often, never not at all; a single IPSP may
  let a pair of EPSPs through. IPSP and EPSP stay measurable on the oscilloscopes
  ("Center" −70 mV, 1 to 2 mV/Div).
- The checkbox "Voltage in color" (or key F) colors the cells by voltage, off at the
  start: grey rest, yellow threshold, orange action potential, blue below rest.
- The checkbox "Myelin sheath" will change the conduction (step 4); off at the start.
- Oscilloscopes run freely; 0 mV on the brighter line, which moves with "Center"; the
  pulses as thin strips at the bottom.

## Simulation: values found by trying, keep these effects when changing anything

`node tools/test_simulation.js` checks part of it; the rest was tested by hand.

- Membrane after HH with resting potential −70 mV, rates for 12 °C. `GATE_OFFSET`: the
  channels open higher than in the paper, potassium 5 mV later than sodium; only then do
  EPSPs add up instead of being pulled back. Sodium inactivation (`sodiumReadiness`, h) 8 mV:
  with 4 mV a cell that EPSPs held a little above rest (about −61 mV) stopped firing for
  good, and one IPSP at the start of two pulse trains silenced it. Action potential about
  +39 mV, 1 ms wide; about 150 units/ms. Soma 105, hillock 150 mS/cm² sodium: the action
  potential starts at the axon hillock.
- Needle current scaled with the input conductance of the touched point (pulses of 1 ms),
  so that one setting acts alike everywhere: threshold for 1 ms about 23 to 29 mV.
- Cell body: a cylinder of the drawn diameter, 48 units long. Dendrites: half the drawn
  membrane, 40 times the drawn conductance along them; one EPSP of green: about 16 mV at
  the synapse, 9 mV at the cell body. Fiber ends at the edge of the picture lead to a
  resting cell body outside.
- Synapses: excitatory 900, the upper axons weighted 2.7; inhibitory 3000 at −80 mV
  (Cl⁻, as on the background page; not below `POTASSIUM_REVERSAL`). EPSP at the cell body:
  green 9, salmon 10, turquoise (3 synapses) 11 mV, none fires alone; any two together:
  action potential. Each axon as a pulse train with 5 ms gap: action potential after the
  4th pulse; with 20 ms gap: none. IPSP −1.8 mV; together with green it takes about 3 mV
  off the EPSP. Two axons as pulse trains with the inhibitory axon in the same train:
  5 or 10 ms gap about 20 % fewer action potentials; 20 ms gap no change. These hold with
  and without myelin and within ±10 % of each value, except: green + salmon at 10 ms gap
  fall to none with 9 % less excitation, and with myelin turquoise fires at 20 ms gap
  with 10 % more.
- The turquoise axon follows a second pulse only 5 ms or more after the first
  (refractory period); pulses closer than that are lost.
- Myelin sheath (`MEMBRANE_WITH_MYELIN`): internodes 2 % of the membrane without channels,
  nodes short with dense channels. From the 1st to the 3rd node: about 2.05 ms without,
  0.3 ms with it; from the axon hillock (oscilloscope 2) to the 3rd node (oscilloscope 3):
  3.45 ms without, 0.75 ms with it (measured where the voltage passes 0 mV; from peak to peak
  it is 0.65 ms with it).
- Action potential at the cell body: about +36 mV after a needle pulse there, about
  +28 mV when synapses trigger it (axon +39.5 mV): the EPSPs depolarize the cell body for
  milliseconds before, part of its Na⁺ channels are then inactivated. The background page
  says so.

## Still open: clarify with the user

1. **Color of the salmon axon:** yellow or light blue, so that red clearly means
   inhibition?
2. **Microseconds in the clock?** At 10000× the millisecond only changes every 10 seconds.
3. A single pulse fired while the clock stands starts as soon as the clock runs.
4. **Single pulses by hand:** clicks during a running pulse merge with it, and pulses less
   than 5 ms apart fall into the refractory period. At 1000× slow motion temporal
   summation by hand needs 5 to 10 s between clicks. A hint, or another way?

Obvious learning goals: threshold and all-or-nothing, spatial and temporal summation,
integration of EPSP and IPSP, refractory period, saltatory conduction (travel time
between oscilloscopes 2 and 3, with and without myelin sheath), signal in the
postsynaptic cell. Back numbers with sources; never guess them.

## Checks after every change

```bash
xmllint --noout neuron.svg    # without xmllint: python3 -c "import xml.dom.minidom as m; m.parse('neuron.svg')"
npx html-validate@9 --preset standard index.html legal/*.html about/*.html tutorial/*.html
LC_ALL=C awk 'length($0) > 100 || /\t/ {print FILENAME": "FNR}' neuron.svg
node tools/test_simulation.js
```

The line length counts bytes: a Chinese character counts three times.

Then test in the browser, **by double-click and via a web server**
(`python3 -m http.server`): controls, single pulse (with key F the excitation runs along
the axon), on/off, pulse buttons, oscilloscope traces, play/pause/stop, reset with
confirmation (also Escape), the snowflake (at once, or with the question after moving a
needle), slow motion (the time per division follows, the screens
start anew), "Center" (the line of 0 mV moves), the checkboxes (myelin: oscilloscopes 2
and 3 closer together in time; scrolling picture or beam; voltage in color; same time: all
four follow),
language list (mouse, arrow keys, Escape, a click elsewhere), keys P and F (not with Ctrl),
dragging needles (also with arrow keys), all five languages including title and footer,
keyboard use with Tab and space, print view. No errors may appear in the console.

## Working together

- Answer briefly and precisely in German.
- If information is missing, ask instead of guessing. State uncertainty openly.
- Disagree when an assumption is wrong.
- Facts with source and link, legal matters with section and link.
- The school context is always Hesse (Germany).
