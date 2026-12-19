Neuron
------

...running with pure SVG + JavaScript in your browser - no need to install anything.

Try it out:
-----------

[The simulation at https://untergasser.github.io/neuron/](https://untergasser.github.io/neuron/)

Download Program and Source Code
--------------------------------

[Source code is available at https://github.com/untergasser/neuron](https://github.com/untergasser/neuron)

`git clone https://github.com/untergasser/neuron.git`

Open `index.html` with a double click, it also works offline.

Files
-----

- `index.html` - page with title and footer, loads the SVG
- `neuron.svg` - drawing, devices, control box, script and translations
- [`code_introduction.md`](code_introduction.md) - explains the script for upper secondary
  students, with changes to try out
- `base.css` - style of all pages
- `about/` - background page: biology, how the simulation calculates, simplifications and
  sources, in five languages
- `tutorial/` - learning unit for upper secondary students with 19 experiments and 15 tasks,
  in five languages
- `legal/` - legal notice (Impressum) and privacy policy, in German
- `tools/` - for developers: `build_model.py` recalculates the model after a change of the
  drawing (Python with numpy and scipy), `test_simulation.js` tests the calculation (Node.js)
- `CLAUDE.md` - project notes for Claude Code

License
-------

GNU General Public License, version 3, see `LICENSE`.
