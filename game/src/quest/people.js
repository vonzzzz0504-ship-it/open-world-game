// The people of the islands: they stand where they are useful, turn to look at you, and talk.
import * as THREE from '../../vendor/three.module.min.js';
import { turnTo } from '../core/noise.js';
import { Figure } from '../player/figure.js';
import { PEOPLE } from './story.js';

const SHOWN = 230;

export class People {
  constructor(footing, material) {
    this.group = new THREE.Group();
    this.list = PEOPLE.map((person) => {
      const [x, z] = person.at;
      const y = footing.floor(x, z, footing.field.height(x, z) + 2);
      const figure = new Figure(material, person.wears);
      figure.root.position.set(x, y, z);
      const home = Math.atan2(person.faces[0] - x, z - person.faces[1]);
      figure.root.rotation.y = -home;
      figure.root.scale.setScalar(1.04);
      this.group.add(figure.root);
      footing.post(x, z, 0.4, y - 1, y + 1.7);
      return { ...person, x, y, z, figure, home, heading: home, next: 0, met: false };
    });
  }

  within(at, reach = 3.4) {
    return this.list.find((p) => Math.hypot(p.x - at.x, p.z - at.z) < reach && Math.abs(p.y - at.y) < 3) ?? null;
  }

  /** The next thing this person has to say. */
  speak(person) {
    const line = person.says[person.next % person.says.length];
    person.next += 1;
    person.met = true;
    return { name: person.name, line, more: person.next % person.says.length !== 0 };
  }

  update(dt, at, clock) {
    for (const person of this.list) {
      const far = Math.hypot(person.x - at.x, person.z - at.z);
      person.figure.root.visible = far < SHOWN;
      if (far > SHOWN) continue;
      const want = far < 9 ? Math.atan2(at.x - person.x, person.z - at.z) : person.home;
      person.heading += turnTo(person.heading, want) * (1 - Math.exp(-4 * dt));
      person.figure.root.rotation.y = -person.heading;
      person.figure.pose(dt, { mode: 'foot', speed: 0, clock: clock + person.x });
    }
  }
}
