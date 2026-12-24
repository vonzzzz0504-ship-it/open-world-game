// The whole world as one thing: grown in slices behind the title, then kept fresh around the camera.
import { raiseLandmarks } from '../landmarks/raiseLandmarks.js';
import { Plumes } from '../effects/plumes.js';
import { Spray } from '../effects/spray.js';
import { ChartImage } from '../ui/chartImage.js';
import { Flora } from './flora.js';
import { Footing } from './footing.js';
import { Heightfield } from './heightfield.js';
import { Ocean } from './ocean.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Wildlife } from './wildlife.js';

const breathe = () => new Promise((resolve) => { setTimeout(resolve, 0); });

export class World {
  constructor(stage) {
    this.stage = stage;
    this.scene = stage.scene;
  }

  /** Grow everything; `report(share, words)` hears how far along it is. */
  async grow(report) {
    const field = new Heightfield();
    this.field = field;
    for (let row = 0; row < field.side; row += 48) {
      field.growRows(row, Math.min(field.side, row + 48));
      report(0.02 + (row / field.side) * 0.5, 'Raising the islands');
      await breathe();
    }
    this.footing = new Footing(field);
    this.landmarks = raiseLandmarks(field, this.footing);
    report(0.62, 'Setting the great stones');
    await breathe();
    this.chart = new ChartImage(field);
    for (let row = 0; row < this.chart.side; row += 64) {
      this.chart.survey(row, row + 64);
      report(0.62 + (row / this.chart.side) * 0.18, 'Drawing the chart');
      await breathe();
    }
    this.terrain = new Terrain(field);
    this.ocean = new Ocean(field);
    this.sky = new Sky();
    this.flora = new Flora(field, this.footing);
    this.wildlife = new Wildlife(field);
    this.spray = new Spray();
    this.plumes = new Plumes(field, this.footing, this.landmarks.materials.stone);
    this.scene.add(this.terrain.group, this.ocean.mesh, this.sky.mesh, this.landmarks.group, this.flora.group, this.wildlife.group, this.spray.mesh, this.plumes.group);
    report(0.86, 'Planting the headlands');
    await breathe();
  }

  /** Put full detail around a point at once: at the start and after a jump across the map. */
  gather(eye) {
    this.terrain.update(eye, 1e9);
    this.flora.update(eye, true);
    this.ocean.update(eye);
  }

  update(dt, { eye, sea, clock, boat }) {
    this.terrain.update(eye, 2);
    this.flora.update(eye);
    this.ocean.update(eye);
    this.landmarks.update(dt, 0.8 + 0.3 * Math.sin(clock * 0.13));
    this.wildlife.update(dt, sea, boat);
    this.plumes.update(dt, sea, eye, this.spray);
    this.spray.update(dt, this.stage.camera, this.stage.renderer.domElement.height);
    this.chart.update(sea);
  }
}
