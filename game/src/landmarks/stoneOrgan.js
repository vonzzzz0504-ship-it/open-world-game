// The Stone Organ: six-sided basalt pipes. The tall ones sing; the short ones make a stair around them.
import * as THREE from '../../vendor/three.module.min.js';
import { noise2, seededRandom } from '../core/noise.js';

const SIZE = 3.05;
const CLIMB = 44;
const CORE = 15.5;
const STAIR = 31;
const EDGE = 82;

/** The height of the pipe at a place in the cluster, or null where none stands. */
function pipeTop(x, z, base, random) {
  const r = Math.hypot(x, z);
  if (r > EDGE) return null;
  if (r < CORE) {
    const chord = noise2(x * 0.16 + 1.5, z * 0.16 - 4);
    return { top: base + 78 - r * 1.1 + chord * 26 + random() * 5, part: 'core' };
  }
  if (r < STAIR) {
    const turned = ((Math.atan2(z, x) + Math.PI * 2.5) % (Math.PI * 2)) / (Math.PI * 2);
    return { top: base + 1.2 + turned * CLIMB, part: 'stair' };
  }
  const ragged = noise2(x * 0.05 + 3, z * 0.05);
  if (r > 52 && random() < (r - 52) / 38) return null;
  const top = base + 9 * ragged - (r - STAIR) * 0.17 + random() * 2.2;
  return { top, part: ragged > 0.42 && r > 38 ? 'spur' : 'skirt' };
}

export function buildStoneOrgan({ place, field, footing, stone }) {
  const random = seededRandom(53);
  const base = field.height(place.x, place.z);
  const pipes = [];
  const stepX = SIZE * Math.sqrt(3);
  const stepZ = SIZE * 1.5;
  for (let row = -20; row <= 20; row += 1) {
    for (let col = -18; col <= 18; col += 1) {
      const x = (col + (row & 1) * 0.5) * stepX;
      const z = row * stepZ;
      const pipe = pipeTop(x, z, base, random);
      if (!pipe) continue;
      if (pipe.part === 'spur') pipe.top += 14 + random() * 12;
      const foot = field.height(place.x + x, place.z + z) - 3;
      if (pipe.top < foot + 2.5) continue;
      pipes.push({ x: place.x + x, z: place.z + z, foot, ...pipe });
    }
  }

  // One six-sided pipe with a pale worn cap, drawn many times.
  const shaft = new THREE.CylinderGeometry(SIZE * 0.985, SIZE * 0.985, 1, 6).toNonIndexed();
  shaft.computeVertexNormals();
  const count = shaft.attributes.position.count;
  const tint = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const cap = shaft.attributes.normal.getY(i) > 0.5;
    const high = shaft.attributes.position.getY(i) > 0;
    const value = cap ? 1.55 : high ? 1.02 : 0.72;
    tint.set([value, value, value * (cap ? 0.98 : 1.04)], i * 3);
  }
  shaft.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  shaft.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count), 1));
  shaft.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(shaft, stone, pipes.length);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const upright = new THREE.Quaternion();
  let lamp = { x: place.x, y: base, z: place.z };
  let best = -1;
  pipes.forEach((pipe, i) => {
    matrix.compose(new THREE.Vector3(pipe.x, pipe.foot, pipe.z), upright, new THREE.Vector3(1, pipe.top - pipe.foot, 1));
    mesh.setMatrixAt(i, matrix);
    const hue = pipe.part === 'core' ? '#857ba6' : pipe.part === 'stair' ? '#a094b4' : '#7d7596';
    color.set(hue).multiplyScalar(0.86 + random() * 0.3);
    if (random() < 0.12) color.lerp(new THREE.Color('#c98a8f'), 0.35);
    mesh.setColorAt(i, color);
    footing.post(pipe.x, pipe.z, SIZE * 0.93, pipe.foot, pipe.top);
    if (pipe.part === 'stair' && pipe.top > best) {
      best = pipe.top;
      lamp = { x: pipe.x, y: pipe.top, z: pipe.z };
    }
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return { mesh, lamp, look: { x: place.x, y: base + 62, z: place.z } };
}
