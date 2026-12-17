#!/usr/bin/env node
/*
 * Tests the calculation of the simulation without a browser:
 *
 *     node tools/test_simulation.js
 *
 * It takes buildModel() and the section "Simulation: the membrane voltage" from the
 * script in neuron.svg, builds the model from the group "model" and checks the
 * behaviour that the background page describes. Exit code 0 if all checks pass.
 * Needs Node.js 18 or newer; nothing to install.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const SVG_FILE = path.join(__dirname, '..', 'neuron.svg');
const ENGINE_START = '      // ----- Simulation: the membrane voltage';
const ENGINE_END = '      // ----- Simulation in the experiment';


// ----- Loading the code from the SVG -----

/** Source of a function of the script in the SVG, with its comment. */
function functionSource(text, name) {
  const start = text.indexOf('      function ' + name + '(');
  if (start < 0) throw new Error('Function not found in the SVG: ' + name);
  const end = text.indexOf('\n      }\n', start);
  return text.slice(start, end + 9);
}

/** The group "model" as small stand-ins for the DOM elements that buildModel() reads. */
function modelElements(text) {
  const start = text.indexOf('<g id="model" display="none">');
  const group = text.slice(start, text.indexOf('\n  </g>', start));
  const circle = group.match(/<circle id="model_soma"[^>]*>/)[0];
  const soma = {
    getAttribute: (name) => circle.match(new RegExp(' ' + name + '="([^"]+)"'))[1],
  };
  const paths = [];
  const groupPattern = /<g id="model_\w+" data-shape="(\w+)">([\s\S]*?)<\/g>/g;
  for (const [, shape, content] of group.matchAll(groupPattern)) {
    const pathPattern = /<path data-kind="(\w+)" data-diameter="([\d.]+)" d="([^"]+)"/g;
    for (const [, kind, diameter, d] of content.matchAll(pathPattern)) {
      paths.push({
        dataset: { kind, diameter },
        parentNode: { dataset: { shape } },
        getAttribute: () => d,
      });
    }
  }
  return { soma, paths };
}

/** Runs buildModel() and the engine from the SVG and returns what the tests need. */
function loadEngine() {
  const text = fs.readFileSync(SVG_FILE, 'utf8');
  const engineStart = text.indexOf(ENGINE_START);
  const engineEnd = text.indexOf(ENGINE_END);
  if (engineStart < 0 || engineEnd < 0) throw new Error('Engine section not found in the SVG');
  const { soma, paths } = modelElements(text);
  const document = { querySelectorAll: () => paths };
  const byId = () => soma;
  const source = [
    'const POINT_DISTANCE = 16;',
    functionSource(text, 'numbersIn'),
    functionSource(text, 'pointsAlong'),
    functionSource(text, 'buildModel'),
    text.slice(engineStart, engineEnd),
    'return { buildModel, createCell, stepCell, restCell, needleCurrent, REST, STEP };',
  ].join('\n');
  return new Function('document', 'byId', source)(document, byId);
}


// ----- Experiments -----

const engine = loadEngine();
const model = engine.buildModel();
const cell = engine.createCell(model);
const { STEP, REST } = engine;
const soma = model.points.findIndex((point) => point.kind === 'soma');

/** The point of a shape nearest to x, y; the cell body counts from its edge. */
function nearest(shape, x, y) {
  let best = -1;
  let bestDistance = Infinity;
  model.points.forEach((point, i) => {
    if (point.shape !== shape) return;
    let distance = Math.hypot(point.x - x, point.y - y);
    if (point.kind === 'soma') distance = Math.max(distance - point.radius, 0);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

/** From rest: a pulse from 0.5 ms on at the targets, then onStep after every step. */
function run({ targets, voltage, duration, total, onStep }) {
  engine.restCell(cell);
  const start = 0.5;
  const steps = Math.round(total / STEP);
  for (let s = 0; s < steps; s++) {
    const t = cell.time;
    const inside = Math.min(t + STEP, start + duration) - Math.max(t, start);
    const share = Math.max(inside, 0) / STEP;
    cell.current.fill(0);
    targets.forEach((point) => {
      cell.current[point] += engine.needleCurrent(cell, point, voltage) * share;
    });
    engine.stepCell(cell);
    if (onStep) onStep();
  }
}

/** Highest voltage at each watched point, and when it first passed 0 mV. */
function watch(watched, options) {
  const peak = new Map();
  const firstAbove = new Map();
  watched.forEach((point) => peak.set(point, -Infinity));
  run({
    ...options,
    onStep: () => {
      watched.forEach((point) => {
        const voltage = cell.voltage[point];
        if (voltage > peak.get(point)) peak.set(point, voltage);
        if (!firstAbove.has(point) && voltage >= 0) firstAbove.set(point, cell.time);
      });
    },
  });
  return { peak, firstAbove };
}

/** Lowest pulse voltage (1 mV exact) for which the probe point fires. */
function threshold(target, duration, probe) {
  const fires = (voltage) => {
    const { peak } = watch([probe], { targets: [target], voltage, duration, total: 15 });
    return peak.get(probe) > 0;
  };
  let low = 0;
  let high = 200;
  if (!fires(high)) return Infinity;
  while (high - low > 1) {
    const middle = (low + high) / 2;
    if (fires(middle)) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return high;
}

/** The chain of points from one end of an unbranched fiber to the other. */
function chainFrom(start) {
  const neighbors = model.points.map(() => []);
  model.links.forEach(({ a, b }) => {
    neighbors[a].push(b);
    neighbors[b].push(a);
  });
  const chain = [start];
  let previous = -1;
  while (true) {
    const onward = neighbors[chain[chain.length - 1]].filter((point) => point !== previous);
    if (onward.length !== 1) return chain;
    previous = chain[chain.length - 1];
    chain.push(onward[0]);
  }
}


// ----- Checks -----

const results = [];

function check(name, value, ok, unit = '') {
  results.push({ name, value: typeof value === 'number' ? value.toFixed(2) : value, unit, ok });
}

// Rest: without a stimulus nothing moves
let drift = 0;
run({
  targets: [], voltage: 0, duration: 0, total: 50,
  onStep: () => {
    for (let i = 0; i < cell.count; i++) {
      drift = Math.max(drift, Math.abs(cell.voltage[i] - REST));
    }
  },
});
check('rest: largest deviation in 50 ms', drift, drift < 1e-6, 'mV');

// Green axon: one pulse of 70 mV and 1 ms at the needle of pulse generator 2
const green = chainFrom(nearest('axon_top', 110, 266));
const greenNeedle = nearest('axon_top', 350, 230);
const greenEnd = green[green.length - 2];
const greenStart = green[1];
const pulse = watch(green, { targets: [greenNeedle], voltage: 70, duration: 1, total: 20 });
check('green axon: peak at the synaptic end', pulse.peak.get(greenEnd),
  pulse.peak.get(greenEnd) > 20 && pulse.peak.get(greenEnd) < 45, 'mV');
check('green axon: action potential also runs to the left end', pulse.peak.get(greenStart),
  pulse.peak.get(greenStart) > 0, 'mV');

let below = Infinity;
run({
  targets: [greenNeedle], voltage: 70, duration: 1, total: 20,
  onStep: () => {
    below = Math.min(below, cell.voltage[greenEnd]);
  },
});
check('green axon: lowest voltage after the action potential', below,
  below < REST - 5 && below > REST - 20, 'mV');

// Speed between two points far apart on the green axon
const a = green[green.indexOf(greenNeedle) + 3];
const b = greenEnd;
let distance = 0;
for (let i = green.indexOf(a); i < green.indexOf(b); i++) {
  const p = model.points[green[i]];
  const q = model.points[green[i + 1]];
  distance += Math.hypot(p.x - q.x, p.y - q.y);
}
const speed = distance / (pulse.firstAbove.get(b) - pulse.firstAbove.get(a));
check('green axon: speed of conduction', speed, speed > 100 && speed < 300, 'units/ms');

// Thresholds for 1 ms: below 70 mV everywhere, but not too low
const node1 = nearest('cell', 1072, 556);
const node2 = nearest('cell', 1240, 539);
const places = [
  ['green axon', greenNeedle, greenEnd],
  ['cell body', soma, node1],
  ['1st node of Ranvier', node1, node2],
];
places.forEach(([name, target, probe]) => {
  const value = threshold(target, 1, probe);
  check('threshold for 1 ms, ' + name, value, value >= 20 && value <= 60, 'mV');
});

// Shorter pulses need a higher voltage
const short = threshold(greenNeedle, 0.5, greenEnd);
const long = threshold(greenNeedle, 2, greenEnd);
check('green axon: threshold 0.5 ms above 2 ms', short.toFixed(1) + ' > ' + long.toFixed(1),
  short > long, 'mV');

// The cell body takes the action potential down the axon to the terminals
const terminal1 = nearest('cell', 1729, 296);
const fromSoma = watch([terminal1], { targets: [soma], voltage: 70, duration: 1, total: 20 });
check('cell body stimulated: action potential at terminal 1',
  fromSoma.peak.get(terminal1), fromSoma.peak.get(terminal1) > 0, 'mV');

// Dendrites are passive: a pulse into a dendrite tip does not fire the cell
const tip = nearest('cell', 745, 191);
const passive = watch([soma, tip], { targets: [tip], voltage: 70, duration: 1, total: 20 });
check('dendrite tip stimulated: cell body stays below threshold', passive.peak.get(soma),
  passive.peak.get(soma) < -60, 'mV');

// Speed of the calculation (only reported)
const steps = 20000;
const started = process.hrtime.bigint();
for (let s = 0; s < steps; s++) engine.stepCell(cell);
const perStep = Number(process.hrtime.bigint() - started) / steps / 1000;
check('calculation: time per step (1x needs ' + (1000 / 60 / STEP).toFixed(0)
  + ' steps per frame)', perStep, true, 'µs');


// ----- Report -----

const width = Math.max(...results.map((result) => result.name.length));
results.forEach(({ name, value, unit, ok }) => {
  console.log((ok ? 'ok    ' : 'FAIL  ') + name.padEnd(width) + '  ' + value + ' ' + unit);
});
const failed = results.filter((result) => !result.ok).length;
console.log(failed === 0 ? 'All checks passed.' : failed + ' check(s) failed.');
process.exitCode = failed === 0 ? 0 : 1;
