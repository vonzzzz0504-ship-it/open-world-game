// The 3D studio. Each picture averages many renders: every render moves the key light a little, lights the scene from
// one new point of the sky and shifts the lens, so the average has soft shadows, contact shade and focus. The method is ../studio.js's.
import * as THREE from 'three';

export const W = 1080, H = 1920;
export const INK = '#25214A';
export const FRAME = { cx: 540, cy: 720, hw: 540, hh: 590 };
const SAMPLES = Number(new URLSearchParams(location.search).get('samples') ?? 96);
const KEY = new THREE.Vector3(-0.5, 0.95, 0.62).normalize();

function patch(name, from, to) {
  if (!THREE.ShaderChunk[name].includes(from)) throw new Error(`three.js changed ${name}`);
  THREE.ShaderChunk[name] = THREE.ShaderChunk[name].replace(from, to);
}
// The sky lamp (second directional light) only fills: its moving highlight would leave dots.
patch('lights_physical_pars_fragment', 'void RE_Direct_Physical', 'float shine = 1.0;\nvoid RE_Direct_Physical');
patch('lights_physical_pars_fragment', 'clearcoatSpecularDirect += ccIrradiance', 'clearcoatSpecularDirect += shine * ccIrradiance');
patch('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * BRDF_GGX', 'reflectedLight.directSpecular += shine * irradiance * BRDF_GGX');
patch('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tshine = UNROLLED_LOOP_INDEX == 1 ? 0.0 : 1.0;');
// The softboxes only reflect: the sky lamp already gives their diffuse light, with shadows.
patch('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', '');

/** Toy plastic by default. `wet`: blood and other liquids. `metal`: steel. `clear`: glass.
 * `film`: thin bag plastic. `bands`: [[top, colour], ...], colours stacked by the height of the model. */
export function paint(color, { wet, metal, clear, film, map, bands } = {}) {
  const look = { color, map: map ?? null, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.28 };
  if (wet) Object.assign(look, { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, emissive: color, emissiveIntensity: 0.1 });
  if (metal) Object.assign(look, { metalness: 0.85, roughness: 0.3, clearcoat: 0 });
  if (clear) Object.assign(look, { transmission: 1, roughness: 0, thickness: 0.25, ior: 1.35, clearcoat: 1, clearcoatRoughness: 0.03 });
  if (film) Object.assign(look, { transparent: true, opacity: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const material = new THREE.MeshPhysicalMaterial(look);
  if (bands) {
    const pick = bands.map(([top, hex]) => `vUp < ${top.toFixed(4)} ? vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4))}) : `).join('');
    material.emissiveIntensity = 0;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <color_fragment>', `diffuseColor.rgb = ${pick}vec3(1.0);`);
    };
    material.customProgramCacheKey = () => pick;
  }
  return material;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent?.add(m);
  return m;
}

function halton(i, base) {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}

function fullScreen(fragmentShader, uniforms, look = {}) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader, uniforms, depthTest: false, depthWrite: false, ...look,
  }));
  quad.frustumCulled = false;
  return new THREE.Scene().add(quad);
}

/** What shiny things reflect: a grey room with one large softbox overhead and two strips. */
function softboxes(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.32, 0.33, 0.37);
  for (const [w, h, power, at] of [[9, 6, 7, [-5, 9, 5]], [2, 10, 4, [10, 4, 3]], [2.4, 9, 2.2, [-10, 3, -2]]]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    lamp.position.set(...at);
    lamp.lookAt(0, 0, 0);
    room.add(lamp);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture;
}

export class Studio {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
    r.setSize(W, H, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;
    r.autoClear = false;
    this.scene = new THREE.Scene();
    this.scene.environment = softboxes(r);
    this.scene.environmentIntensity = 0.9;
    this.cam = new THREE.PerspectiveCamera(30, W / H, 5, 600);
    this.lamps = [[2.5, 4096], [2.9, 2048]].map(([power, size]) => {
      const lamp = new THREE.DirectionalLight(0xffffff, power);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(size, size);
      lamp.shadow.normalBias = 0.05;
      this.scene.add(lamp, lamp.target);
      return lamp;
    });
    this.lamps[0].color.set('#FFF8EE');
    this.bounce = new THREE.HemisphereLight(0x000000, 0xffffff, 0.55);
    this.scene.add(this.bounce);
    this.frame = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
    this.sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.add = fullScreen('uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(8.0)), 1.0); }', { map: { value: this.frame.texture } },
      { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.develop = fullScreen(`uniform sampler2D map; varying vec2 vUv;
      // Khronos PBR Neutral: keeps the paint colours as they are and only rolls off the highlights.
      vec3 neutral(vec3 c) {
        float x = min(c.r, min(c.g, c.b));
        c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
        float peak = max(c.r, max(c.g, c.b));
        if (peak < 0.76) return c;
        float top = 1.0 - 0.0576 / (peak + 0.24 - 0.76);
        c *= top / peak;
        return mix(vec3(top), c, 1.0 / (0.15 * (peak - top) + 1.0));
      }
      void main() {
        vec2 v = vUv - 0.5;
        vec3 c = neutral(texture2D(map, vUv).rgb / ${SAMPLES.toFixed(1)} * (1.26 - 0.3 * dot(v, v)));
        gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
      }`, { map: { value: this.sum.texture } });
  }

  /** `at`: the point in focus; `reach`: half the width of the lit area; `sky`: the backdrop's colour. */
  render(at, reach, sky) {
    const { r, scene, cam, lamps } = this;
    const flat = new THREE.Camera(), from = new THREE.Vector3();
    scene.background = new THREE.Color(sky);
    const far = cam.position.distanceTo(at);
    scene.fog = new THREE.Fog(sky, far + 12, far + 75);
    this.bounce.groundColor.set(sky);
    for (const lamp of lamps) {
      lamp.target.position.copy(at);
      Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 });
      lamp.shadow.camera.updateProjectionMatrix();
    }
    const home = cam.position.clone(), lens = cam.projectionMatrix.clone(), unlens = cam.projectionMatrixInverse.clone();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const side = new THREE.Vector3().crossVectors(KEY, new THREE.Vector3(0, 1, 0)).normalize(), over = new THREE.Vector3().crossVectors(side, KEY);
    r.setRenderTarget(this.sum);
    r.setClearColor(0x000000, 0);
    r.clear();
    for (let i = 1; i <= SAMPLES; i += 1) {
      const turn = halton(i, 5) * Math.PI * 2, off = Math.sqrt(halton(i, 7)) * 0.13;
      from.copy(KEY).addScaledVector(side, Math.cos(turn) * off).addScaledVector(over, Math.sin(turn) * off).normalize();
      lamps[0].position.copy(at).addScaledVector(from, reach * 3);
      const y = halton(i, 2) * 0.95 + 0.05, about = halton(i, 3) * Math.PI * 2, flatness = Math.sqrt(1 - y * y);
      lamps[1].position.copy(at).addScaledVector(from.set(Math.cos(about) * flatness, y, Math.sin(about) * flatness), reach * 3);
      const lensTurn = halton(i, 11) * Math.PI * 2, lensOff = Math.sqrt(halton(i, 13)) * 0.42;
      const dx = Math.cos(lensTurn) * lensOff, dy = Math.sin(lensTurn) * lensOff;
      cam.position.copy(home).addScaledVector(right, dx).addScaledVector(up, dy);
      cam.projectionMatrix.copy(lens);
      const m = cam.projectionMatrix.elements;
      m[8] += (-m[0] * dx) / far + ((halton(i, 17) - 0.5) * 2) / W;
      m[9] += (-m[5] * dy) / far + ((halton(i, 19) - 0.5) * 2) / H;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      r.setRenderTarget(this.frame);
      r.clear();
      r.render(scene, cam);
      r.setRenderTarget(this.sum);
      r.render(this.add, flat);
    }
    cam.position.copy(home);
    cam.projectionMatrix.copy(lens);
    cam.projectionMatrixInverse.copy(unlens);
    cam.updateMatrixWorld();
    r.setRenderTarget(null);
    r.render(this.develop, flat);
  }
}
