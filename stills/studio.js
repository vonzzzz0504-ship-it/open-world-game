// Renders one still by averaging many cheap frames. Each frame moves the sun a hair, lights the scene from
// one new point of the sky and shifts the lens, so the average has soft shadows, sky occlusion and focus.
import * as THREE from '../game/vendor/three.module.min.js';

const query = new URLSearchParams(location.search);
const W = innerWidth;
const H = innerHeight;
const SAMPLES = Number(query.get('samples') ?? 160);

const SKY = /* glsl */ `
  uniform vec3 skyZenith, skyHorizon, skyGlow, skySun;
  uniform float hazeDensity, hazeHeight;
  vec3 skyColor(vec3 d) {
    float s = max(dot(d, skySun), 0.0);
    vec3 c = mix(skyHorizon, skyZenith, pow(smoothstep(-0.02, 0.85, d.y), 0.62));
    return c + skyGlow * (0.35 * pow(s, 4.0) + 0.6 * pow(s, 40.0));
  }`;
const skyUniforms = {
  skyZenith: { value: new THREE.Color() }, skyHorizon: { value: new THREE.Color() }, skyGlow: { value: new THREE.Color() },
  skySun: { value: new THREE.Vector3() }, hazeDensity: { value: 0 }, hazeHeight: { value: 1 },
};

/** Swaps text in a three.js shader chunk, and stops when three.js no longer has that text. */
function patch(name, from, to) {
  if (!THREE.ShaderChunk[name].includes(from)) throw new Error(`three.js changed ${name}`);
  THREE.ShaderChunk[name] = THREE.ShaderChunk[name].replace(from, to);
}
// The sky lamp (second directional light) only fills diffuse light: its moving highlight would leave dots.
patch('lights_physical_pars_fragment', 'void RE_Direct_Physical', 'float shine = 1.0;\nvoid RE_Direct_Physical');
patch('lights_physical_pars_fragment', 'clearcoatSpecularDirect += ccIrradiance', 'clearcoatSpecularDirect += shine * ccIrradiance');
patch('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * BRDF_GGX_Multiscatter', 'reflectedLight.directSpecular += shine * irradiance * BRDF_GGX_Multiscatter');
patch('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tshine = UNROLLED_LOOP_INDEX == 1 ? 0.0 : 1.0;');
// The environment map only reflects: the sky lamp already gives its diffuse light, with shadows.
patch('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', '');
// Haze takes the colour of the sky behind it and thins out with height.
THREE.ShaderChunk.fog_pars_vertex = 'varying vec3 vHaze;';
THREE.ShaderChunk.fog_vertex = 'vHaze = mvPosition.xyz;';
THREE.ShaderChunk.fog_pars_fragment = `varying vec3 vHaze;${SKY}`;
THREE.ShaderChunk.fog_fragment = /* glsl */ `
  vec3 hazeRay = (vec4(vHaze, 0.0) * viewMatrix).xyz;
  float hazeFar = length(hazeRay);
  vec3 hazeDir = hazeRay / hazeFar;
  float hazeY = max(cameraPosition.y + hazeRay.y * 0.7, 0.0);
  float hazeAmount = 1.0 - exp(-max(hazeFar - 12.0, 0.0) * hazeDensity * (0.35 + exp(-hazeY / hazeHeight)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, skyColor(normalize(vec3(hazeDir.x, max(hazeDir.y, 0.03), hazeDir.z))), hazeAmount);`;

/** Lets a material use the shared haze. Every material in a still goes through here. */
export function hazed(material, extra) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms);
    extra?.(shader);
  };
  material.customProgramCacheKey = () => String(extra);
  return material;
}

function halton(i, base) {
  let f = 1;
  let r = 0;
  for (; i > 0; i = Math.floor(i / base)) {
    f /= base;
    r += f * (i % base);
  }
  return r;
}

function fullScreen(fragmentShader, uniforms, blending = THREE.NoBlending) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, transparent: blending !== THREE.NoBlending,
  }));
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  return scene;
}

async function shoot(still) {
  const { scene, camera, sun, sky, haze, focus, lens, reach, center, bounce, exposure, bloom, vivid } = still;
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  document.body.append(renderer.domElement);

  const toSun = new THREE.Vector3(...sun.from).normalize();
  const zenith = new THREE.Color(sky.zenith).multiplyScalar(sky.power);
  const horizon = new THREE.Color(sky.horizon).multiplyScalar(sky.power);
  skyUniforms.skyZenith.value.copy(zenith);
  skyUniforms.skyHorizon.value.copy(horizon);
  skyUniforms.skyGlow.value.set(sky.glow).multiplyScalar(sky.glowPower);
  skyUniforms.skySun.value.copy(toSun);
  skyUniforms.hazeDensity.value = haze.density;
  skyUniforms.hazeHeight.value = haze.height;

  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir;${SKY} void main() { gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0); }`,
  }));
  const domeScene = new THREE.Scene();
  domeScene.add(dome);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(domeScene, 0, 1, 2000).texture;
  scene.add(dome);
  scene.add(new THREE.HemisphereLight(0x000000, bounce.color, bounce.power));

  const lamps = [sun.power, 2 * Math.PI].map((power) => {
    const lamp = new THREE.DirectionalLight(0xffffff, power);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(4096, 4096);
    lamp.shadow.normalBias = 0.06;
    Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 4 });
    lamp.target.position.set(...center);
    scene.add(lamp, lamp.target);
    return lamp;
  });
  lamps[0].color.set(sun.color);

  const frame = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const bright = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const flat = new THREE.Camera();
  const add = fullScreen('uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(24.0)), 1.0); }', { map: { value: frame.texture } }, THREE.CustomBlending);
  Object.assign(add.children[0].material, { blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const home = camera.position.clone();
  const lensProjection = camera.projectionMatrix.clone();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const from = new THREE.Vector3();
  const side = new THREE.Vector3().crossVectors(toSun, new THREE.Vector3(0, 1, 0)).normalize();
  const over = new THREE.Vector3().crossVectors(side, toSun);

  renderer.autoClear = false;
  renderer.setRenderTarget(sum);
  renderer.clear();
  for (let i = 1; i <= SAMPLES; i += 1) {
    const sunTurn = halton(i, 5) * Math.PI * 2;
    const sunOff = Math.sqrt(halton(i, 7)) * sun.softness;
    from.copy(toSun).addScaledVector(side, Math.cos(sunTurn) * sunOff).addScaledVector(over, Math.sin(sunTurn) * sunOff);
    lamps[0].position.copy(lamps[0].target.position).addScaledVector(from.normalize(), reach * 2);

    const y = halton(i, 2) * 0.97 + 0.03;
    const turn = halton(i, 3) * Math.PI * 2;
    from.set(Math.cos(turn) * Math.sqrt(1 - y * y), y, Math.sin(turn) * Math.sqrt(1 - y * y));
    lamps[1].position.copy(lamps[1].target.position).addScaledVector(from, reach * 2);
    const s = Math.max(from.dot(toSun), 0);
    lamps[1].color.copy(horizon).lerp(zenith, THREE.MathUtils.smoothstep(y, -0.02, 0.85) ** 0.62);
    const glow = skyUniforms.skyGlow.value;
    const near = 0.35 * s ** 4;
    lamps[1].color.r += glow.r * near;
    lamps[1].color.g += glow.g * near;
    lamps[1].color.b += glow.b * near;

    const lensTurn = halton(i, 11) * Math.PI * 2;
    const lensOff = Math.sqrt(halton(i, 13)) * lens;
    const dx = Math.cos(lensTurn) * lensOff;
    const dy = Math.sin(lensTurn) * lensOff;
    camera.position.copy(home).addScaledVector(right, dx).addScaledVector(up, dy);
    camera.projectionMatrix.copy(lensProjection);
    const m = camera.projectionMatrix.elements;
    m[8] += (-m[0] * dx) / focus + ((halton(i, 17) - 0.5) * 2) / W;
    m[9] += (-m[5] * dy) / focus + ((halton(i, 19) - 0.5) * 2) / H;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // The dome is around the lens, not the world.
    dome.position.copy(camera.position);

    renderer.setRenderTarget(frame);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(sum);
    renderer.render(add, flat);
    if (i % 8 === 0) await new Promise((done) => { setTimeout(done); });
  }

  const gain = { value: exposure / SAMPLES };
  renderer.setRenderTarget(bright);
  renderer.render(fullScreen(`uniform sampler2D map; uniform float gain; varying vec2 vUv;
    void main() { vec3 c = min(texture2D(map, vUv).rgb * gain, vec3(8.0)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.8, 1.8, l), 1.0); }`, { map: { value: sum.texture }, gain }), flat);
  renderer.setRenderTarget(null);
  renderer.render(fullScreen(`uniform sampler2D map, bright; uniform float gain, bloom, vivid; varying vec2 vUv;
    vec3 glow(float lod) {
      vec2 px = exp2(lod) / vec2(textureSize(bright, 0));
      vec3 c = vec3(0.0); float n = 0.0;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { float w = exp(-0.4 * float(x * x + y * y)); c += w * textureLod(bright, vUv + vec2(x, y) * px, lod).rgb; n += w; }
      return c / n;
    }
    // ACES filmic curve, the fit by Krzysztof Narkowicz.
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() {
      vec3 c = texture2D(map, vUv).rgb * gain;
      c += bloom * (glow(1.0) * 0.4 + glow(3.0) * 0.35 + glow(5.0) * 0.25);
      vec2 v = vUv - 0.5;
      c = film(c * (1.0 - 0.45 * dot(v, v)));
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, vivid);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(c + grain / 255.0, 1.0);
    }`, { map: { value: sum.texture }, bright: { value: bright.texture }, gain, bloom: { value: bloom }, vivid: { value: vivid } }), flat);
  renderer.getContext().finish();
}

// Not awaited at the top level: the still imports this file, and the two would wait for each other.
async function main() {
  const { build } = await import(`./${query.get('still')}.js`);
  const still = build();
  await (still.shoot ?? shoot)(still);
  window.stillReady = true;
}
main();
