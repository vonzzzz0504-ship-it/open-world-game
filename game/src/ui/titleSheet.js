// The sheet that covers the world before you start, while you rest, and when the moon is moored.
import { ENDING, PREMISE } from '../quest/story.js';
import { clockText } from './chartTable.js';

const CONTROLS = [
  [['W', 'A', 'S', 'D'], 'Walk, sail, steer the kite'],
  [['Q'], 'Haul the moon down (left mouse)'],
  [['E'], 'Let the moon climb (right mouse)'],
  [['Space'], 'Jump, and again to open the kite'],
  [['Shift'], 'Run on foot, dive on the wing'],
  [['F'], 'Light, talk, go aboard'],
  [['C'], 'Whistle for the boat'],
  [['M'], 'Open the chart'],
  [['N'], 'Sound on or off'],
];

const byId = (id) => document.getElementById(id);

export class TitleSheet {
  constructor() {
    this.root = byId('title');
    byId('title-keys').replaceChildren(...CONTROLS.map(([keys, text]) => {
      const row = document.createElement('p');
      const caps = document.createElement('span');
      caps.append(...keys.map((key) => {
        const cap = document.createElement('kbd');
        cap.textContent = key;
        return cap;
      }));
      const words = document.createElement('span');
      words.textContent = text;
      row.append(caps, words);
      return row;
    }));
    this.write(PREMISE);
  }

  write(lines) {
    byId('title-text').replaceChildren(...lines.map((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }));
  }

  loading(share, words) {
    byId('title-bar').style.width = `${Math.round(share * 100)}%`;
    byId('title-step').textContent = words;
  }

  /** Show the sheet with a heading, some lines and buttons: [[label, action, quiet?]]. */
  show({ name, tag, lines, buttons, plain = false }) {
    byId('title-load').hidden = true;
    byId('title-name').textContent = name;
    byId('title-tag').textContent = tag;
    this.write(lines);
    this.root.classList.toggle('plain', plain);
    this.root.hidden = false;
    const made = buttons.map(([label, action, quiet]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.classList.toggle('quiet', Boolean(quiet));
      button.addEventListener('click', action);
      return button;
    });
    byId('title-buttons').replaceChildren(...made);
    made[0].focus({ preventScroll: true });
  }

  hide() {
    this.root.hidden = true;
  }

  front(actions, saved) {
    this.show({ name: 'Moontow', tag: 'Haul the moon. Move the sea.', lines: PREMISE, buttons: saved ? [['Continue', actions.resume], ['New voyage', actions.begin, true]] : [['Begin', actions.begin]] });
  }

  rest(actions) {
    this.show({ name: 'Resting', tag: 'The tide will wait.', lines: ['Your voyage is kept as you go.'], buttons: [['Carry on', actions.carryOn], ['Sound on or off', actions.sound, true], ['Start again', actions.begin, true]], plain: true });
  }

  ending(actions, { played, found, all }) {
    this.show({ name: ENDING.title, tag: `Moored in ${clockText(played)}, with ${found} of ${all} sea-glass`, lines: ENDING.lines, buttons: [['Keep sailing', actions.carryOn]], plain: false });
  }
}
