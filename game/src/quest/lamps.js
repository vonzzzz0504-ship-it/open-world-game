// The six mooring lamps: bronze stands with a glass globe. Lit, each throws a line to the moon.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshKit, smoothPath } from '../core/meshKit.js';
import { ease } from '../core/noise.js';
import { air } from '../render/air.js';
import { MoonRope } from '../tide/moonRope.js';
import { PLACES } from '../world/atlas.js';

const GLOBE = 1.95;

function buildStand(material, floats) {
  const kit = new MeshKit(31);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    kit.tube(smoothPath([[c * 0.95, 0, s * 0.95], [c * 0.42, 0.55, s * 0.42], [c * 0.3, 1.05, s * 0.3], [c * 0.62, 1.55, s * 0.62]], 10), [0.09, 0.075, 0.07, 0.065, 0.06, 0.06, 0.055, 0.05, 0.05, 0.045, 0.04], 6, { color: ['#8a5a3c', '#e2b063'], smooth: true });
  }
  kit.add(new THREE.TorusGeometry(0.66, 0.06, 6, 22).rotateX(Math.PI / 2), { at: [0, 1.56, 0], color: '#e2b063' });
  kit.add(new THREE.TorusGeometry(0.4, 0.05, 6, 18).rotateX(Math.PI / 2), { at: [0, 0.6, 0], color: '#b98148' });
  kit.column(0.1, 0.42, 0.4, 10, { at: [0, 1.06, 0], color: '#b98148' });
  kit.add(new THREE.TorusGeometry(0.22, 0.045, 6, 14), { at: [0, GLOBE + 0.86, 0], color: '#e2b063' });
  if (floats) kit.add(new THREE.TorusGeometry(1.15, 0.3, 8, 18).rotateX(Math.PI / 2), { at: [0, 0.02, 0], color: '#a5563f' });
  return kit.mesh(material);
}

export class Lamps {
  constructor(built, footing, material) {
    this.footing = footing;
    this.group = new THREE.Group();
    const ball = new THREE.IcosahedronGeometry(0.58, 3);
    const shaft = new THREE.CylinderGeometry(0.5, 1.3, 90, 14, 1, true).translate(0, 45, 0);
    this.list = PLACES.filter((place) => place.lamp).map((place) => {
      const { x, y, z, floats = false } = built[place.id].lamp;
      const root = new THREE.Group();
      root.position.set(x, y, z);
      const globe = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#5a6a86' }));
      globe.position.y = GLOBE;
      const beam = new THREE.Mesh(shaft, new THREE.ShaderMaterial({
        vertexShader: 'varying float vUp; void main() { vUp = position.y / 90.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uTint; uniform float uBright; varying float vUp; void main() { gl_FragColor = vec4(uTint, pow(1.0 - vUp, 2.2) * uBright); }',
        uniforms: { uTint: { value: new THREE.Color('#ffd58a') }, uBright: { value: 0 } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }));
      beam.position.y = GLOBE;
      beam.renderOrder = 5;
      root.add(buildStand(material, floats), globe, beam);
      const rope = new MoonRope('#ffdf9a', 0.09);
      this.group.add(root, rope.mesh);
      return { id: place.id, place, x, y, z, foot: y, floats, root, globe, beam, rope, lit: false, warmth: 0 };
    });
  }

  get litCount() {
    return this.list.filter((lamp) => lamp.lit).length;
  }

  find(id) {
    return this.list.find((lamp) => lamp.id === id);
  }

  /** The lamp within arm's reach of a point, if any. */
  within(at, reach = 3.6) {
    return this.list.find((lamp) => Math.hypot(lamp.x - at.x, lamp.z - at.z) < reach && Math.abs(lamp.y - at.y) < 4) ?? null;
  }

  light(lamp) {
    lamp.lit = true;
  }

  update(dt, sea, clock, eye) {
    const dark = new THREE.Color('#5a6a86');
    const warm = new THREE.Color(2.6, 1.75, 0.82);
    for (const lamp of this.list) {
      if (lamp.floats) {
        const rest = this.footing.field.height(lamp.x, lamp.z);
        lamp.y = Math.max(rest, sea - 0.25) + (sea - 0.25 > rest ? Math.sin(clock * 1.4) * 0.09 : 0);
        lamp.root.position.y = lamp.y;
        lamp.root.rotation.set(Math.sin(clock * 1.1) * 0.05, clock * 0.05, Math.cos(clock * 0.9) * 0.05);
      }
      lamp.warmth = ease(lamp.warmth, lamp.lit ? 1 : 0, 1.6, dt);
      const pulse = lamp.lit ? 1 + Math.sin(clock * 2.1 + lamp.x) * 0.08 : 0.9 + Math.sin(clock * 1.3 + lamp.x) * 0.12;
      lamp.globe.material.color.copy(dark).multiply(air.uHorizon.value).lerp(warm, lamp.warmth).multiplyScalar(pulse);
      // An unlit lamp still shows a thin cold beam, so it can be found from across the water.
      lamp.beam.material.uniforms.uBright.value = lamp.lit ? 0.42 * lamp.warmth : 0.13;
      lamp.beam.material.uniforms.uTint.value.set(lamp.lit ? '#ffd58a' : '#bfe6ff');
      const near = Math.hypot(lamp.x - eye.x, lamp.z - eye.z);
      lamp.beam.scale.set(1 + near * 0.0022, 1, 1 + near * 0.0022);
      lamp.root.updateMatrixWorld();
      lamp.rope.update({ x: lamp.x, y: lamp.y + GLOBE + 0.95, z: lamp.z }, eye, 0.82, lamp.warmth * 0.85);
    }
  }
}
