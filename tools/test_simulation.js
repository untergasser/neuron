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
    'return { buildModel, createNeurons, calculateStep, putToRest, needleCurrent, applyMyelin,',
    '  RESTING_POTENTIAL, TIME_STEP };',
  ].join('\n');
  return new Function('document', 'byId', source)(document, byId);
}


// ----- Experiments -----

const engine = loadEngine();
const model = engine.buildModel();
const neurons = engine.createNeurons(model);
const { TIME_STEP, RESTING_POTENTIAL } = engine;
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

/** From rest: the pulses ({ point, start, voltage, duration }), onStep after every step. */
function runPulses(pulses, total, onStep) {
  engine.putToRest(neurons);
  const steps = Math.round(total / TIME_STEP);
  for (let s = 0; s < steps; s++) {
    const t = neurons.time;
    neurons.current.fill(0);
    pulses.forEach(({ point, start, voltage, duration }) => {
      const inside = Math.min(t + TIME_STEP, start + duration) - Math.max(t, start);
      const share = Math.max(inside, 0) / TIME_STEP;
      neurons.current[point] += engine.needleCurrent(neurons, point, voltage) * share;
    });
    engine.calculateStep(neurons);
    if (onStep) onStep();
  }
}

/** From rest: one pulse from 0.5 ms on at all targets. */
function run({ targets, voltage, duration, total, onStep }) {
  const pulses = targets.map((point) => ({ point, start: 0.5, voltage, duration }));
  runPulses(pulses, total, onStep);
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
        const voltage = neurons.voltage[point];
        if (voltage > peak.get(point)) peak.set(point, voltage);
        if (!firstAbove.has(point) && voltage >= 0) firstAbove.set(point, neurons.time);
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
  model.links.forEach(({ start: first, end: second }) => {
    neighbors[first].push(second);
    neighbors[second].push(first);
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
    for (let i = 0; i < neurons.count; i++) {
      drift = Math.max(drift, Math.abs(neurons.voltage[i] - RESTING_POTENTIAL));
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
    below = Math.min(below, neurons.voltage[greenEnd]);
  },
});
check('green axon: lowest voltage after the action potential', below,
  below < RESTING_POTENTIAL - 5 && below > RESTING_POTENTIAL - 20, 'mV');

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


// ----- Synapses: the experiments with the needles in their initial position -----

const needles = {
  turquoise: nearest('axon_bottom', 205, 768),          // pulse generator 1
  green: greenNeedle,                                   // pulse generator 2
  salmon: nearest('axon_middle', 300, 352),
  inhibitory: nearest('axon_inhibitory', 300, 575),
};
const hillock = nearest('cell', 795, 505);            // its first point beside the body
const START_LEVEL = -20;        // mV: an action potential has started when it passes this
const oscilloscope4 = nearest('dendrite_top', 1880, 290);
const greenSynapse = neurons.synapses.find((synapse) => {
  return model.points[synapse.from].shape === 'axon_top';
});

/** Pulses of 70 mV and 1 ms at these needles, each at the given start times. */
function synaptic(starts, total = 40) {
  const pulses = [];
  Object.entries(starts).forEach(([name, times]) => {
    times.forEach((start) => {
      pulses.push({ point: needles[name], start, voltage: 70, duration: 1 });
    });
  });
  const result = {
    somaHigh: -Infinity, somaLow: Infinity, localHigh: -Infinity, postHigh: -Infinity,
    fired: false, hillockFirst: null, somaFirst: null,
  };
  let hillockBefore = RESTING_POTENTIAL;
  let somaBefore = RESTING_POTENTIAL;
  // Time at which the voltage passed START_LEVEL, between the last two steps
  const passed = (before, now) => {
    if (before >= START_LEVEL || now < START_LEVEL) return null;
    return neurons.time - TIME_STEP + (START_LEVEL - before) / (now - before) * TIME_STEP;
  };
  runPulses(pulses, total, () => {
    const voltage = neurons.voltage[soma];
    result.somaHigh = Math.max(result.somaHigh, voltage);
    result.somaLow = Math.min(result.somaLow, voltage);
    result.localHigh = Math.max(result.localHigh, neurons.voltage[greenSynapse.to]);
    result.postHigh = Math.max(result.postHigh, neurons.voltage[oscilloscope4]);
    if (neurons.voltage[terminal1] >= 0) result.fired = true;
    if (result.hillockFirst === null) {
      result.hillockFirst = passed(hillockBefore, neurons.voltage[hillock]);
    }
    if (result.somaFirst === null) result.somaFirst = passed(somaBefore, voltage);
    hillockBefore = neurons.voltage[hillock];
    somaBefore = voltage;
  });
  return result;
}

/** Start times of a pulse train with this gap, during total ms. */
function train(gap, total = 40) {
  const times = [];
  for (let start = 0.5; start < total; start += 1 + gap) times.push(start);
  return times;
}

/** Number of action potentials at terminal 1 for pulses of 70 mV and 1 ms at these
    needles, each at the given start times. */
function spikes(starts, total) {
  const pulses = [];
  Object.entries(starts).forEach(([name, times]) => {
    times.forEach((start) => {
      pulses.push({ point: needles[name], start, voltage: 70, duration: 1 });
    });
  });
  let count = 0;
  let before = RESTING_POTENTIAL;
  runPulses(pulses, total, () => {
    const voltage = neurons.voltage[terminal1];
    if (before < 0 && voltage >= 0) count += 1;
    before = voltage;
  });
  return count;
}

const kinds = neurons.synapses.map((synapse) => synapse.kind);
const inhibitory = kinds.filter((kind) => kind === 'inhibitory').length;
check('synapses found (excitatory + inhibitory)', (kinds.length - inhibitory) + ' + '
  + inhibitory, kinds.length === 11 && inhibitory === 1);

/** How far a voltage lies above the resting potential; negative: below it. */
const aboveRest = (voltage) => voltage - RESTING_POTENTIAL;

/** The experiments with the synapses; prefix goes before the name of each check. */
function synapseExperiments(prefix) {
  const oneSynapse = synaptic({ green: [0.5] });
  check(prefix + 'generator 2 (green, 1 synapse): EPSP at the cell body',
    aboveRest(oneSynapse.somaHigh),
    !oneSynapse.fired && aboveRest(oneSynapse.somaHigh) >= 6
      && aboveRest(oneSynapse.somaHigh) <= 12,
    'mV');
  check(prefix + 'the same EPSP at the synapse: at least 1.5 times stronger',
    aboveRest(oneSynapse.localHigh),
    aboveRest(oneSynapse.localHigh) >= 1.5 * (aboveRest(oneSynapse.somaHigh)), 'mV');

  const salmon = synaptic({ salmon: [0.5] });
  check(prefix + 'salmon axon (1 synapse): below threshold',
    aboveRest(salmon.somaHigh), !salmon.fired && aboveRest(salmon.somaHigh) >= 6, 'mV');
  const turquoise = synaptic({ turquoise: [0.5] });
  check(prefix + 'generator 1 (turquoise, 3 synapses): below threshold',
    aboveRest(turquoise.somaHigh), !turquoise.fired && aboveRest(turquoise.somaHigh) >= 10, 'mV');

  // Spatial summation: any two of the three axons reach the threshold together
  [['turquoise', 'salmon'], ['green', 'salmon']].forEach(([a, b]) => {
    const pair = synaptic({ [a]: [0.5], [b]: [0.5] });
    check(prefix + a + ' and ' + b + ' together: action potential',
      pair.fired ? 'yes' : 'no', pair.fired);
  });

  const both = synaptic({ turquoise: [0.5], green: [0.5] });
  check(prefix + 'generators 1 and 2 together: action potential at terminal 1',
    both.fired ? 'yes' : 'no', both.fired);
  const shownTime = (time) => (time === null ? '-' : time.toFixed(2));
  check(prefix + 'it starts at the axon hillock (ms: hillock, cell body)',
    shownTime(both.hillockFirst) + ', ' + shownTime(both.somaFirst),
    both.hillockFirst !== null
      && (both.somaFirst === null || both.hillockFirst < both.somaFirst));
  check(prefix + 'the postsynaptic dendrite at oscilloscope 4: EPSP', aboveRest(both.postHigh),
    aboveRest(both.postHigh) >= 5 && aboveRest(both.postHigh) <= 40, 'mV');

  // Temporal summation on every axon: a train with 5 ms gap fires within 40 ms (seven
  // pulses), one with 20 ms gap does not
  ['turquoise', 'green', 'salmon'].forEach((name) => {
    const fastTrain = synaptic({ [name]: train(5) });
    const slowTrain = synaptic({ [name]: train(20) });
    check(prefix + name + ' axon, pulse train with 5 / 20 ms gap: AP',
      (fastTrain.fired ? 'yes' : 'no') + ' / ' + (slowTrain.fired ? 'yes' : 'no'),
      fastTrain.fired && !slowTrain.fired);
  });

  // Inhibition: an IPSP makes an EPSP smaller
  const ipsp = synaptic({ inhibitory: [0.5] });
  check(prefix + 'inhibitory synapse alone: IPSP at the cell body', aboveRest(ipsp.somaLow),
    aboveRest(ipsp.somaLow) <= -1.5, 'mV');
  const lessened = synaptic({ green: [0.5], inhibitory: [0.5] });
  check(prefix + 'green with the inhibitory axon: EPSP at least 1 mV smaller',
    aboveRest(lessened.somaHigh), lessened.somaHigh < oneSynapse.somaHigh - 1, 'mV');

  // Pulse trains on two axons, the inhibitory axon in the same train: fewer action
  // potentials, but at least a third of them
  [['turquoise', 'green'], ['green', 'salmon']].forEach(([a, b]) => {
    [5, 10].forEach((gap) => {
      const times = train(gap, 300);
      const plain = spikes({ [a]: times, [b]: times }, 300);
      const inhibited = spikes({ [a]: times, [b]: times, inhibitory: times }, 300);
      check(prefix + a + ' + ' + b + ', ' + gap + ' ms gap, 300 ms: APs, inhibited',
        plain + ' -> ' + inhibited, inhibited < plain && inhibited >= plain / 3);
    });
  });

  // One IPSP at the start does not silence the cell while the EPSPs go on
  const trainTimes = train(10, 300);
  const undisturbed = spikes({ turquoise: trainTimes, green: trainTimes }, 300);
  const disturbed = spikes({ turquoise: trainTimes, green: trainTimes, inhibitory: [0.5] }, 300);
  check(prefix + 'turquoise + green, 10 ms gap, one IPSP first: fires on',
    undisturbed + ' -> ' + disturbed, disturbed >= undisturbed / 2);
}

synapseExperiments('');


// ----- Myelin sheath: faster conduction, and the synapse experiments still hold -----

const node3 = nearest('cell', 1405, 500);

/** Time from the 1st to the 3rd node of Ranvier after a pulse into the cell body. */
function nodeToNode() {
  const { firstAbove } = watch([node1, node3], {
    targets: [soma], voltage: 70, duration: 1, total: 20,
  });
  return firstAbove.get(node3) - firstAbove.get(node1);
}

const withoutSheath = nodeToNode();
engine.applyMyelin(neurons, true);
const withSheath = nodeToNode();
check('myelin: node 1 to 3 at least 4x faster (ms: without, with)',
  withoutSheath.toFixed(2) + ', ' + withSheath.toFixed(2), withoutSheath >= 4 * withSheath);
synapseExperiments('myelin: ');
engine.applyMyelin(neurons, false);

// Speed of the calculation (only reported)
const steps = 20000;
const started = process.hrtime.bigint();
for (let s = 0; s < steps; s++) engine.calculateStep(neurons);
const perStep = Number(process.hrtime.bigint() - started) / steps / 1000;
check('calculation: time per step (1x needs ' + (1000 / 60 / TIME_STEP).toFixed(0)
  + ' steps per frame)', perStep, true, 'µs');


// ----- Report -----

const width = Math.max(...results.map((result) => result.name.length));
results.forEach(({ name, value, unit, ok }) => {
  console.log((ok ? 'ok    ' : 'FAIL  ') + name.padEnd(width) + '  ' + value + ' ' + unit);
});
const failed = results.filter((result) => !result.ok).length;
console.log(failed === 0 ? 'All checks passed.' : failed + ' check(s) failed.');
process.exitCode = failed === 0 ? 0 : 1;
