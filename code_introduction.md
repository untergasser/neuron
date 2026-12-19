# How the code works

An introduction for upper secondary students: how does a program calculate a neuron? It helps
if you have written a small program before, in any language, and know what an action potential
is. You do not have to read everything. After sections 1 to 3 you know the plan of the
program, after section 4 its heart. In section 8 you can change the neuron yourself.

The biology is explained on the [background page](about/en.html) and in the
[tutorial](tutorial/en.html).

## 1. Where is the code?

In one file, `neuron.svg`. First comes the drawing, and at the end, between `<script>` and
`</script>`, the program. It is written in JavaScript. Open the file in a text editor and
search for `<script>`.

Lines like `// ----- Simulation: ... -----` divide the program into sections:

| Section | What it does |
|---|---|
| Device controls, Oscilloscopes, Control box, Operation, Needles, Reset | make buttons, checkboxes and needles work |
| Model | turns the drawing into points |
| Simulation: the membrane voltage | calculates the voltage: the heart of the program |
| Simulation in the experiment | connects calculation and drawing: pulses, oscilloscopes, colors |
| Languages | the texts in German, Spanish, French and Chinese |

To find a function, search for its name, for example `function calculateStep`.

## 2. The plan: a loop

A film consists of many pictures per second, and so does the simulation. While the clock runs,
the browser calls the function `drawFrame` for every picture, usually 60 times per second.
From there, everything else is called:

```
drawFrame                    for every picture (frame)
├── simulate                 calculate until the new time is reached
│   └── for every step of 0.05 ms:
│       ├── needleCurrent    currents from the pulse generators
│       ├── calculateStep    new voltage of all points, see section 4
│       └── recordStep       note the values for the oscilloscopes
├── showTime                 show the clock
├── drawVoltages             color the neurons
└── drawOscilloscopes        draw the screens
```

The slow motion decides how much experiment time passes from picture to picture. One picture
lasts 16.7 ms. At 1000× that is only 0.0167 ms in the experiment, so a new step of 0.05 ms is
needed for every third picture. At 1× it is 333 steps for each picture.

## 3. From the drawing to numbers

A program cannot calculate with a picture. So each fiber is divided into points, and the cell
body is one single point. Together there are about 610. **Press the key P in the simulation to
see them.**

Every point has a number, its index, counted from 0. The values are stored in lists, and the
index says where in the list:

```js
neurons.voltage[5]           // voltage of point 5 in mV
neurons.sodiumActivation[5]  // state of its sodium channels, see section 4
```

Neighboring points are joined by links. If their voltages differ, charge flows through the
link from one to the other. In this way a signal travels along the fiber.

Every point is of a certain kind: `dendrite`, `soma` (cell body), `hillock` (axon hillock),
`axon`, `myelinated` (below the myelin sheath) or `node` (node of Ranvier). The kind decides
what its membrane is like. Two lines from the constant `MEMBRANE`:

```js
hillock: { sodium: 150, potassium: 36, leak: 0.1, area: 1, alongFiber: 1 },
dendrite: { sodium: 0, potassium: 0, leak: 0.05, area: 0.5, alongFiber: 40 },   // passive
```

The axon hillock has more sodium channels than the cell body (105), therefore the action
potential begins there. Dendrites have none: they only pass a voltage on, and it becomes
weaker on the way.

## 4. One step of the calculation

`calculateStep` moves all points on by 0.05 ms:

```js
function calculateStep(neurons) {
  updateSynapses(neurons);
  updateGates(neurons);
  updateVoltages(neurons);
  neurons.stepCount += 1;
  neurons.time = neurons.stepCount * TIME_STEP;
}
```

### The idea

The membrane stores charge, like a capacitor in physics. When positive charge flows into the
cell, the voltage rises; when it flows out, the voltage falls. For 1 cm² of membrane:

```
change of the voltage = current * TIME_STEP / CAPACITY
```

For example, 100 µA for 0.05 ms raise the voltage by 100 * 0.05 / 1 = 5 mV.

The current through open channels depends on two things:

```
current = conductance * (reversal potential - voltage)
```

The conductance says how many channels are open. The reversal potential is the voltage towards
which they pull: 45 mV for sodium, −82 mV for potassium. At rest the voltage is −70 mV. There
sodium pulls upwards with 45 − (−70) = 115 mV, potassium downwards with only 12 mV. So the
voltage shoots up when sodium channels open.

### Part 1: `updateSynapses`

When the voltage in the terminal of an axon passes 0 mV, an action potential has arrived.
After `SYNAPSE_DELAY` (0.5 ms) channels open in the other cell. They open quickly and close
slowly. `SYNAPSE_KINDS` says towards which voltage they pull: 0 mV at the excitatory synapses,
−80 mV at the inhibitory one.

### Part 2: `updateGates`

The sodium and potassium channels have gates that react to the voltage. For every point, three
numbers between 0 and 1 say which share of the gates is open:

| In the code | In the paper | When the voltage rises |
|---|---|---|
| `sodiumActivation` | m | opens quickly, sodium flows in |
| `sodiumReadiness` | h | closes slowly, the sodium channels become inactivated |
| `potassiumActivation` | n | opens slowly, potassium flows out |

A sodium channel has three activation gates and one inactivation gate, and ions pass only if
all four are open. If half of the activation gates are open, all three are open in only
0.5 · 0.5 · 0.5 = 12.5 % of the channels. This is why `openSodium` multiplies by the
activation three times.

An action potential in the green axon, as the program calculates it:

| | Voltage | `sodiumActivation` | `sodiumReadiness` | `potassiumActivation` | Open sodium channels | Open potassium channels |
|---|---|---|---|---|---|---|
| at rest | −70 mV | 0.02 | 0.91 | 0.14 | 0 % | 0 % |
| rise | 0 mV | 0.42 | 0.76 | 0.21 | 6 % | 0 % |
| peak | 39 mV | 0.98 | 0.43 | 0.47 | 41 % | 5 % |
| fall | −21 mV | 0.93 | 0.10 | 0.75 | 8 % | 32 % |
| lowest value | −81 mV | 0.00 | 0.48 | 0.47 | 0 % | 5 % |

No line of the program says "now make an action potential". It follows from the three gates.
The refractory period does too: at the lowest value only half of the sodium channels are ready
again.

### Part 3: `updateVoltages`

Now all conductances are known. One difficulty is left: the new voltage of a point depends on
the new voltages of its neighbors, and theirs depend on it. So there is one equation for every
point: about 610 equations with 610 unknowns.

With two points it is an exercise for a math lesson:

```
3a - 2b = 4
3b - 2a = 1
```

The second equation gives b = (1 + 2a) / 3. Put this into the first one, and only a is left:
a = 2.8. Then b = 2.2. `solveEquations` does the same. It starts at the ends of the fibers and
puts the equation of each point into that of the next one, until only one unknown is left in
each neuron. Then it goes back and finds one voltage after the other.

## 5. The myelin sheath

The checkbox "Myelin sheath" calls `applyMyelin`. It only gives two kinds of points another
membrane, `MEMBRANE_WITH_MYELIN`. Below the sheath there are no sodium and potassium channels,
and the membrane counts only 2 % of its area, so it stores hardly any charge. At the nodes of
Ranvier the channels are ten times as dense. From oscilloscope 2 to 3 the action potential now
needs 0.65 ms instead of 3.45 ms, measured from peak to peak. Again, no line of the program says
that it should jump.

## 6. From the click to the curve

What happens when you press the lightning of pulse generator 2?

1. `fireSinglePulse` calls `startSinglePulse`, and this only notes the time of the click.
2. For every step, `simulate` asks `pulseShare`: does the generator send a pulse now?
3. If it does, `needleCurrent` gives the current. It goes to the point that the needle touches.
4. `calculateStep` calculates the voltages. The action potential begins and runs along the axon.
5. `recordStep` notes the voltage at the needles of the oscilloscopes in a list.
6. `drawOscilloscope` turns each noted voltage into a height on the screen and joins them to a
   curve.

The list in step 5 works like a ring. It has a fixed length; when it is full, the program goes
on at its beginning and overwrites the oldest values. The place in the list is the remainder
of a division, in JavaScript `%`: with a length of 10, step 23 is at place 23 % 10 = 3.

## 7. JavaScript in this program

| Example | Meaning |
|---|---|
| `const a = 5;` | a name for a value; with `let` the value can change later |
| `function add(a, b) { return a + b; }` | a function; `return` gives the result back |
| `(a) => a * 2` | short way to write a function |
| `list.forEach((point) => { ... })` | does something with every element of a list |
| `list.map(...)`, `list.filter(...)` | a new list: of the results, or only of the matching elements |
| `{ x: 3, y: 4 }` | an object, values with names: `place.x` is 3 |
| `const { x, y } = place;` | takes `x` and `y` out of the object `place` |
| `a ? b : c` | `b` if `a` is true, otherwise `c` |
| `===`, `!==`, `&&`, `\|\|`, `!` | equal, not equal, and, or, not |
| `sum += 3;` | short for `sum = sum + 3;` |
| `new Float64Array(10)` | a list of 10 numbers, all 0 at first |
| `new Map()` | pairs of key and value, like a dictionary |

## 8. Try it yourself

Work with a copy of the whole folder. Search for the text in `neuron.svg`, change the number,
save the file and reload `index.html` in the browser. Think first: what will happen? The
simulation starts with the needles in their initial positions.

| Search for | Change to | What to do | What happens |
|---|---|---|---|
| `SYNAPSE_DELAY = 0.5` | `3` | Oscilloscope 1 into the green terminal, oscilloscope 2 into the yellow dendrite below it, single pulse at generator 2 | The EPSP begins about 3.2 ms after the action potential instead of 0.7 ms. |
| `decay: 12` | `30` | Switch on pulse generator 2 | The EPSPs last longer and add up. Now the yellow cell fires, before it never did. |
| `FIBER_CONDUCTANCE = 625` | `2500` | Needle of generator 1 into the cell body, single pulse | From oscilloscope 2 to 3 it takes 1.7 ms instead of 3.45 ms: four times the conductance, twice the speed. |
| `axon: { sodium: 120` | `0` | Single pulse at generator 2 | No action potential in the green axon, and no EPSP in the yellow cell. |
| `12 - 6.3` | `6.3 - 6.3` | Oscilloscope 1 into the green axon, single pulse at generator 2 | At 6.3 °C the gates are slower. The voltage stays above 0 mV about twice as long. |
| `alongFiber: 40` | `5` | Single pulses at both generators | The EPSPs become too weak on the way to the cell body. The yellow cell no longer fires. |
| `axon_top: 2.7` | `5` | Single pulse at generator 2 | The stronger synapse makes the yellow cell fire on its own. Synapses can also change when we learn, see section 18 of the tutorial. |

If nothing works any more, press F12 in the browser: the console shows the line with the
error. Often a comma or a bracket is missing.

Whoever has Node.js can run `node tools/test_simulation.js`. It checks in a few seconds if the
neuron still behaves as the background page describes. After some of the changes above, checks
fail. That is correct: the neuron is a different one now.

## 9. Words in the code

| In the code | Meaning | In German |
|---|---|---|
| soma | cell body | Zellkörper |
| hillock | beginning of the axon at the cell body | Axonhügel |
| terminal | end of an axon, forms a synapse | Endknöpfchen |
| node | gap in the myelin sheath, node of Ranvier | Ranvier’scher Schnürring |
| resting potential | voltage without a stimulus | Ruhepotenzial |
| gate | part of a channel that opens and closes | Tor eines Ionenkanals |
| conductance | how easily a current passes | Leitfähigkeit |
| reversal potential | voltage towards which open channels pull | Gleichgewichtspotenzial |
| leak | channels that are always open | Leckkanäle |
| pulse, train | one stimulus, a series of stimuli | Impuls, Impulsfolge |
| trace | curve on the screen | Kurve |
| sweep | time that fits on the screen | Durchlauf des Strahls |

## 10. Where the ideas come from

- A. L. Hodgkin, A. F. Huxley (1952): A quantitative description of membrane current and its
  application to conduction and excitation in nerve. The Journal of Physiology 117, 500–544.
  [doi:10.1113/jphysiol.1952.sp004764](https://doi.org/10.1113/jphysiol.1952.sp004764). "The
  paper" in the code and in this text. The formulas in `GATES` come from it.
- What the simulation leaves out or simplifies is listed on the
  [background page](about/en.html).
