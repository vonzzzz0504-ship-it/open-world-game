// The renderer and everything that is always in the scene: lights, shadows, the print pass, and a
// watch on the frame time that lowers the resolution before the game ever feels heavy.
import * as THREE from '../../vendor/three.module.min.js';
import { CAMERA } from '../config.js';
import { air, fill, makeNoiseTexture } from './air.js';
import { InkPass } from './inkPass.js';

const SHADOW_REACH = 95;

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA.foot.fov, 1, CAMERA.near, CAMERA.far);
    air.uNoise.value = makeNoiseTexture();

    this.moonlight = new THREE.DirectionalLight(0xffffff, 3);
    this.moonlight.castShadow = true;
    const shadow = this.moonlight.shadow;
    shadow.mapSize.set(2048, 2048);
    shadow.camera.left = -SHADOW_REACH;
    shadow.camera.right = SHADOW_REACH;
    shadow.camera.top = SHADOW_REACH;
    shadow.camera.bottom = -SHADOW_REACH;
    shadow.camera.near = 10;
    shadow.camera.far = 900;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.35;
    this.skylight = new THREE.HemisphereLight(0xffffff, 0xffffff, 2);
    this.scene.add(this.moonlight, this.moonlight.target, this.skylight);

    this.ink = new InkPass(this.renderer, this.camera);
    this.quality = 1;
    this.slow = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.ink.setSize(Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio));
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  /** Lower the resolution a notch after two seconds of slow frames. */
  watch(dt) {
    this.slow = dt > 1 / 38 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2 && this.quality > 0.5) {
      this.quality -= 0.14;
      this.slow = 0;
      this.resize();
    }
  }

  /** Aim the moonlight at `focus` and colour every light for the hour. */
  light(focus) {
    const dir = air.uMoonDir.value;
    // A printer's cheat: the key light stands east of the moon and a little higher, so faces turned
    // toward a traveller heading for the moon still catch it and shadows never run to the horizon.
    const lift = 0.5 + dir.y * 0.55;
    const texel = (SHADOW_REACH * 2) / 2048;
    const x = Math.round(focus.x / texel) * texel;
    const z = Math.round(focus.z / texel) * texel;
    this.moonlight.target.position.set(x, focus.y, z);
    this.moonlight.position.set(x + 255, focus.y + lift * 330, z + 62);
    this.moonlight.color.copy(fill.key);
    this.moonlight.intensity = 3.25;
    this.skylight.color.copy(fill.sky);
    this.skylight.groundColor.copy(fill.ground);
    this.skylight.intensity = 2.15;
  }

  render() {
    air.uEye.value.copy(this.camera.position);
    this.ink.render(this.scene);
  }
}
