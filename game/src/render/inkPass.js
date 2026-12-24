// The last pull of the print: indigo key lines where depth breaks, a glow around lamps and moon,
// a gentle press of contrast, and the tooth of the paper.
import * as THREE from '../../vendor/three.module.min.js';
import { INK } from '../config.js';
import { air } from './air.js';

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BRIGHT_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.0);
  c += min(texture2D(uImage, vUv + uTexel * vec2(-1.0, -1.0)).rgb, 4.0);
  c += min(texture2D(uImage, vUv + uTexel * vec2(1.0, -1.0)).rgb, 4.0);
  c += min(texture2D(uImage, vUv + uTexel * vec2(-1.0, 1.0)).rgb, 4.0);
  c += min(texture2D(uImage, vUv + uTexel * vec2(1.0, 1.0)).rgb, 4.0);
  c *= 0.25;
  float bright = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.92, 1.5, bright), 1.0);
}
`;

const BLUR_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(uImage, vUv).rgb * 0.227;
  c += (texture2D(uImage, vUv + uStep * 1.385).rgb + texture2D(uImage, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(uImage, vUv + uStep * 3.231).rgb + texture2D(uImage, vUv - uStep * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}
`;

const PRINT_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uImage, uDepth, uGlowNear, uGlowWide, uNoise;
uniform vec2 uTexel, uSize;
uniform vec3 uInk;
uniform float uNear, uFar, uTide, uLines;

float metres(vec2 uv) {
  float z = texture2D(uDepth, uv).r * 2.0 - 1.0;
  return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}

void main() {
  vec4 image = texture2D(uImage, vUv);
  vec3 color = image.rgb;

  float d = metres(vUv);
  vec2 o = uTexel * uLines;
  float l = metres(vUv - vec2(o.x, 0.0));
  float r = metres(vUv + vec2(o.x, 0.0));
  float b = metres(vUv - vec2(0.0, o.y));
  float t = metres(vUv + vec2(0.0, o.y));
  float bend = max(abs(l + r - 2.0 * d), abs(b + t - 2.0 * d));
  float nearest = min(d, min(min(l, r), min(b, t)));
  float edge = smoothstep(0.045, 0.13, bend / nearest);
  float hold = mix(0.78, 0.2, smoothstep(15.0, 900.0, nearest)) * step(nearest, uFar * 0.55);
  // Grass is printed with alpha 0: a key line around every blade would only be noise.
  float inked = min(image.a, min(min(texture2D(uImage, vUv - vec2(o.x, 0.0)).a, texture2D(uImage, vUv + vec2(o.x, 0.0)).a), min(texture2D(uImage, vUv - vec2(0.0, o.y)).a, texture2D(uImage, vUv + vec2(0.0, o.y)).a)));
  color = mix(color, uInk * mix(1.0, 1.6, uTide), edge * hold * smoothstep(0.35, 0.95, inked));

  color += texture2D(uGlowNear, vUv).rgb * 0.42 + texture2D(uGlowWide, vUv).rgb * 0.4;

  // Press the lights so they roll off instead of clipping, then lift the middle.
  float peak = max(color.r, max(color.g, color.b));
  float pressed = peak < 0.72 ? peak : 0.72 + 0.28 * (1.0 - exp(-(peak - 0.72) / 0.34));
  color *= pressed / max(peak, 0.0001);
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.16);
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = max(mix(vec3(grey), color, 1.12), 0.0);

  vec2 centred = vUv - 0.5;
  color *= 1.0 - dot(centred, centred) * 0.34;
  color = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));

  float tooth = texture2D(uNoise, gl_FragCoord.xy / 256.0).a - 0.5;
  float fibre = texture2D(uNoise, gl_FragCoord.xy / vec2(900.0, 210.0)).b - 0.5;
  color += (tooth * 0.02 + fibre * 0.009);
  gl_FragColor = vec4(color, 1.0);
}
`;

function pass(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}

export class InkPass {
  constructor(renderer, camera) {
    this.renderer = renderer;
    this.camera = camera;
    this.scene = new THREE.Scene();
    this.lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const target = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.near = [target(), target()];
    this.wide = [target(), target()];
    this.frame = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.frame.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.bright = pass(BRIGHT_FRAGMENT, { uImage: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.blur = pass(BLUR_FRAGMENT, { uImage: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.print = pass(PRINT_FRAGMENT, {
      uImage: { value: this.frame.texture },
      uDepth: { value: this.frame.depthTexture },
      uGlowNear: { value: this.near[0].texture },
      uGlowWide: { value: this.wide[0].texture },
      uNoise: air.uNoise,
      uTide: air.uTide,
      uTexel: { value: new THREE.Vector2() },
      uSize: { value: new THREE.Vector2() },
      uInk: { value: new THREE.Color(INK) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uLines: { value: 1 },
    });
  }

  setSize(width, height) {
    this.frame.setSize(width, height);
    this.print.uniforms.uTexel.value.set(1 / width, 1 / height);
    this.print.uniforms.uSize.value.set(width, height);
    this.print.uniforms.uLines.value = Math.max(1, height / 900);
    this.near.forEach((t) => t.setSize(Math.ceil(width / 4), Math.ceil(height / 4)));
    this.wide.forEach((t) => t.setSize(Math.ceil(width / 12), Math.ceil(height / 12)));
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.lens);
  }

  soften(targets, source, rounds) {
    const { width, height } = targets[0];
    const { uImage, uStep } = this.blur.uniforms;
    let from = source;
    for (let i = 0; i < rounds; i += 1) {
      uImage.value = from.texture;
      uStep.value.set(1 / width, 0);
      this.draw(this.blur, targets[1]);
      uImage.value = targets[1].texture;
      uStep.value.set(0, 1 / height);
      this.draw(this.blur, targets[0]);
      from = targets[0];
    }
  }

  render(world) {
    const { renderer } = this;
    renderer.setRenderTarget(this.frame);
    renderer.render(world, this.camera);
    this.bright.uniforms.uImage.value = this.frame.texture;
    this.bright.uniforms.uTexel.value.copy(this.print.uniforms.uTexel.value);
    this.draw(this.bright, this.near[0]);
    this.soften(this.near, this.near[0], 1);
    this.soften(this.wide, this.near[0], 3);
    this.draw(this.print, null);
  }
}
