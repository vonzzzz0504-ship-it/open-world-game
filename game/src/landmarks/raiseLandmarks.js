// Raises every landmark on its island and hands back what the rest of the game asks of them.
import * as THREE from '../../vendor/three.module.min.js';
import { printMaterial } from '../render/printMaterial.js';
import { placeById } from '../world/atlas.js';
import { buildCandlewick } from './candlewick.js';
import { buildLanternwood } from './lanternwood.js';
import { buildLowVesper } from './lowVesper.js';
import { buildMooring } from './mooring.js';
import { buildNeedlesEye } from './needlesEye.js';
import { buildRibs } from './ribs.js';
import { buildStoneOrgan } from './stoneOrgan.js';
import { buildVillage } from './village.js';
import { buildWayside } from './wayside.js';

const BUILDERS = {
  candle: buildCandlewick,
  ribs: buildRibs,
  vesper: buildLowVesper,
  eye: buildNeedlesEye,
  organ: buildStoneOrgan,
  lantern: buildLanternwood,
  hand: buildMooring,
  home: buildVillage,
};

export function raiseLandmarks(field, footing) {
  const materials = {
    stone: printMaterial({ stain: true, glow: true }),
    rock: printMaterial({ stain: true, land: true, glow: true }),
    bronze: printMaterial({ glow: true, both: true }),
    foliage: printMaterial({ glow: true, wear: false }),
    cloth: printMaterial({ glow: true, wear: false, both: true, sway: 0.004 }),
  };
  const group = new THREE.Group();
  const built = {};
  for (const [id, build] of Object.entries(BUILDERS)) {
    built[id] = build({ place: placeById(id), field, footing, ...materials });
    group.add(built[id].mesh);
  }
  const wayside = buildWayside({ field, footing, ...materials });
  group.add(wayside.mesh);
  group.traverse((node) => {
    node.matrixAutoUpdate = node.material === materials.cloth;
    node.updateMatrix();
  });
  return { group, built, materials, update: (dt, wind) => wayside.update(dt, wind) };
}
