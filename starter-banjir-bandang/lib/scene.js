// Adegan banjir bandang. Sumbu Z ke atas, air mengalir ke arah -Y (menuju kamera).
// Semua yang bergerak adalah fungsi murni dari t: aman untuk render frame acak/paralel.
import * as THREE from "./three.module.js";
import { GTAOPass } from "./ao/GTAOPass.js"; // three 0.187: pass ini dihapus di 0.188
import { FullScreenQuad } from "./ao/Pass.js";
import { Q } from "./config.js";

// ---------- angka acak & noise (berbiji tetap)
const rngOf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = rngOf(7), U = (a, b) => a + (b - a) * R(), PI = Math.PI;
const TB = new Float32Array(512 * 512); { const r = rngOf(3); for (let i = 0; i < TB.length; i++) TB[i] = r(); }
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const a = (xi & 511) * 512, b = ((xi + 1) & 511) * 512, c = yi & 511, d = (yi + 1) & 511; return (TB[a + c] * (1 - fx) + TB[b + c] * fx) * (1 - fy) + (TB[a + d] * (1 - fx) + TB[b + d] * fx) * fy; };
const fbm = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vn(x * f + 17 * i, y * f + 31 * i); a *= 0.5; f *= 2; } return s - 0.5; };
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ---------- bentuk lahan
const RW = 5.2, xc = (y) => 7 * Math.sin(y / 19) * ss(y / 26);
function ground(x, y) {
  const d = Math.abs(x - xc(y)), s = xc(y) - x;
  let z = 0.02 * y + 0.5 * fbm(x * 0.15, y * 0.15) * ss((d - RW) / 3) - 4.2 * ss((RW - d + 0.6 * fbm(x * 0.5, y * 0.5)) / 2.6);
  z -= 0.95 * ss((s - RW + 1.5) / 2) * ss((10.5 - s) / 3) * ss((y - 2.5) / 4) * ss((27 - y) / 6);
  return z + ss((d - 17) / 38) * (5 + 0.16 * y) * (1 + 0.9 * fbm(x * 0.05, y * 0.05)) + ss((y - 62) / 95) * ss((d - 4) / 55) * 62 * (0.75 + 1.3 * fbm(x * 0.018 + 5, y * 0.018)) + ss((d - 14) / 20) * 1.6 * fbm(x * 0.2, y * 0.2);
}

// ---------- waktu kejadian
const tiba = (y) => 1.3 + (70 - y) / 29;                       // detik saat muka banjir sampai di y
const naik = (y, t) => ss((t - tiba(y)) / 0.8);
export const tinggiKampung = (t) => naik(16, t);
const muka = (y, t) => 0.02 * y + mix(-3.1, -0.3, naik(y, t)) + 0.95 * Math.exp(-(((t - tiba(y) - 0.42) / (t - tiba(y) < 0.42 ? 0.16 : 0.34)) ** 2));
const PUTUS = 4.35, V = 5.5; // V = kecepatan aliran visual

// ---------- pembantu mesh
const mats = {};
function noiseTex(size, scale, oct) {
  const c = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const u = i / size, v = j / size, w = (a, b) => fbm(a * scale, b * scale, oct), k = mix(mix(w(u, v), w(u - 1, v), u), mix(w(u, v - 1), w(u - 1, v - 1), u), v), g = clamp(k + 0.5) * 255, p = (j * size + i) * 4; c[p] = c[p + 1] = c[p + 2] = g; c[p + 3] = 255; }
  const t = new THREE.DataTexture(c, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function geo(pos, idx, col, uv, nor) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos instanceof Float32Array ? pos : new Float32Array(pos), 3)); g.setIndex(idx);
  if (col) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3)); if (uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  if (nor) g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3)); else g.computeVertexNormals(); return g;
}
// gabung titik kembar supaya normal batu halus
function satukan(g) { const p = g.attributes.position, m = new Map(), v = [], ix = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((a) => Math.round(a * 1e4)).join(); if (!m.has(k)) { m.set(k, v.length / 3); v.push(p.getX(i), p.getY(i), p.getZ(i)); } ix.push(m.get(k)); } return geo(v, ix, null, v.flatMap((_, i) => (i % 3 ? [] : [v[i] * 0.5 + v[i + 2] * 0.3, v[i + 1] * 0.5 + v[i + 2] * 0.3]))); }
const gridIdx = (nx, ny, balik) => { const a = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const p = j * nx + i, q = p + 1, r = p + nx, s = r + 1; balik ? a.push(p, r, q, q, r, s) : a.push(p, q, r, q, s, r); } return a; };
function tube(pts, rad, n = 9) {
  const P = pts.map((p) => new THREE.Vector3(...p)), v = [], uv = [], up = new THREE.Vector3(0.31, 0.17, 0.93).normalize();
  P.forEach((p, i) => { const t = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize(), u = t.clone().cross(Math.abs(t.dot(up)) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize(), w = t.clone().cross(u), r = Array.isArray(rad) ? rad[i] : rad; for (let k = 0; k <= n; k++) { const a = (k / n) * 2 * PI; v.push(p.x + r * (Math.cos(a) * u.x + Math.sin(a) * w.x), p.y + r * (Math.cos(a) * u.y + Math.sin(a) * w.y), p.z + r * (Math.cos(a) * u.z + Math.sin(a) * w.z)); uv.push(k / n, i * 0.5); } });
  return geo(v, gridIdx(n + 1, P.length), null, uv);
}
// kartu ranting: banyak daun kecil per kartu. Mip dibuat sendiri supaya tutupan alfa tetap saat jauh.
function teksturDaun() {
  const n = 256, r = rngOf(21), A = new Float32Array(n * n), K = new Float32Array(n * n).fill(0.8), D = [];
  for (let i = 0; i < 34; i++) { const s = i < 22 ? (i % 2 ? 1 : -1) : r() < 0.5 ? -1 : 1, y = i < 22 ? -0.86 + (i / 21) * 1.5 : -0.7 + 1.3 * r(), a = PI / 2 - s * (0.55 + 0.75 * r()), l = (0.4 + 0.2 * r()) * (1 - 0.3 * Math.abs(y)); D.push([0.1 * s * r(), y, a, l, 0.3 + 0.08 * r(), 0.62 + 0.55 * r()]); }
  for (const [x0, y0, a, l, w, k] of D) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 2 - 1 - x0, y = ((j + 0.5) / n) * 2 - 1 - y0, u = (x * Math.cos(a) + y * Math.sin(a)) / l, v = (-x * Math.sin(a) + y * Math.cos(a)) / l; if (u < 0 || u > 1) continue; const e = w * Math.sin(PI * u ** 0.75) * 0.62 - Math.abs(v); if (e > -0.01) { const p = j * n + i; A[p] = Math.max(A[p], clamp(e * l * n * 0.5 + 0.5)); if (e > 0) K[p] = k * (Math.abs(v) < 0.02 ? 1.3 : 0.86 + 0.22 * u) * (v > 0 ? 1.06 : 0.92); } }
  const tutup = (a, k) => { let c = 0; for (const v of a) if (v * k > 0.5) c++; return c / a.length; }, T = tutup(A, 1), mip = []; let a = A, k = K, m = n;
  for (;;) { let lo = 0.2, hi = 12; for (let i = 0; i < 18; i++) { const q = (lo + hi) / 2; tutup(a, q) < T ? (lo = q) : (hi = q); } const f = m === n ? 1 : hi, d = new Uint8Array(m * m * 4); for (let i = 0; i < m * m; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(k[i] * 0.82) * 255; d[i * 4 + 3] = clamp(a[i] * f) * 255; } mip.push({ data: d, width: m, height: m }); if (m === 1) break; const h = m / 2, a2 = new Float32Array(h * h), k2 = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const q = [2 * y * m + 2 * x, 2 * y * m + 2 * x + 1, (2 * y + 1) * m + 2 * x, (2 * y + 1) * m + 2 * x + 1]; for (const o of q) { a2[y * h + x] += a[o] / 4; k2[y * h + x] += k[o] / 4; } } a = a2; k = k2; m = h; }
  const t = new THREE.DataTexture(mip[0].data, n, n); t.mipmaps = mip; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "ZYX")), new THREE.Vector3(s, s, s));

export async function buatAdegan(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Q.skala); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), KABUT = new THREE.Color(0.275, 0.335, 0.365); scene.fog = new THREE.Fog(KABUT, 50, 290);
  const cam = new THREE.PerspectiveCamera(73, W / H, 0.5, 900); cam.up.set(0, 0, 1); scene.add(cam);
  // adegan -> RT linear (MSAA) -> GTAO dari kedalaman -> gabung + tone mapping ke kanvas
  const pw = Math.round(W * Q.skala), ph = Math.round(H * Q.skala), RT = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: Q.antialias ? 4 : 0, depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType) });
  const ao = new GTAOPass(scene, cam, pw, ph, { depthTexture: RT.depthTexture }, { radius: 1.5, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: Q.ao }, { radius: 7 * Q.skala, samples: 16 }); ao.output = GTAOPass.OUTPUT.Off;
  const gabung = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tW: { value: RT.texture }, tA: { value: ao.gtaoMap }, tD: { value: RT.depthTexture }, uP: { value: new THREE.Vector2(cam.near, cam.far) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `#include <packing>
      uniform sampler2D tW, tA, tD; uniform vec2 uP; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tW, vUv).rgb; float d = -perspectiveDepthToViewZ(texture2D(tD, vUv).x, uP.x, uP.y), a = mix(texture2D(tA, vUv).r, 1., smoothstep(45., 95., d)); // kabut jauh tidak ikut digelapkan
        c *= mix(vec3(.10, .085, .08), vec3(1.), a); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));

  // bahan
  const N1 = noiseTex(256, 6, 5), N2 = noiseTex(256, 14, 4);
  const mat = (n, o) => (mats[n] = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.DoubleSide, ...o }));
  mat("tanah", { vertexColors: true, roughness: 0.97, bumpMap: N2, bumpScale: 6 }); 
  mat("air", { roughness: 0.2, bumpMap: N2, envMapIntensity: 0.8 }); mat("muka", { vertexColors: true, roughness: 0.4, transparent: true, opacity: 0.86 });
  mat("batu", { color: 0x77716a, bumpMap: N1, bumpScale: 4, roughness: 0.9 }); const TD = teksturDaun(); for (const [n, c] of [["daun", 0x6b9a3e], ["daun2", 0x86a64a]]) mat(n, { color: c, map: TD, alphaTest: 0.5, alphaToCoverage: true, vertexColors: true, roughness: 0.72 }); mat("palem", { color: 0x56803a, roughness: 0.6 }); mat("rumput", { color: 0x6c8836, roughness: 0.8 });
  mat("batang", { color: 0x6e5d4c, bumpMap: N1, bumpScale: 4 }); mat("kayu", { color: 0x5b3a22 }); mat("log", { color: 0x6b4b31, bumpMap: N1, bumpScale: 5, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)] });
    mat("genteng", { vertexColors: true, roughness: 0.8 }); mat("kusen", { color: 0xe4e0d5 }); mat("kaca", { color: 0x1c2529, roughness: 0.08, envMapIntensity: 1.6 }); mat("beton", { color: 0xa9a69e, bumpMap: N1, bumpScale: 2 }); mat("besi", { color: 0x5c3320 }); mat("kabel", { color: 0x111111 });
  // tambahan shader: vW = posisi dunia, uN = noise, uT = detik
  const uT = { value: 0 }, uN = { value: N1 }, uN2 = { value: N2 };
  const tambal = (n, { vs = "", vm = "", fs = "", warna, kasar = "", normal = "", u = {} }) => { const m = mats[n]; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT, uN, uN2, ...u });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;" + vs).replace("#include <fog_vertex>", "#include <fog_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;" + vm);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform float uT; uniform sampler2D uN, uN2;\n#define NS(a, b) texture2D(uN, vec2(a, b)).r\nfloat NH(vec2 p){ return .5 + 1.5 * (texture2D(uN2, p * .47).r + texture2D(uN2, vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8) * .293 + .37).r - 1.); }\n").replace("#include <bumpmap_pars_fragment>", "#include <bumpmap_pars_fragment>\n" + fs).replace("#include <color_fragment>", "#include <color_fragment>\n" + warna).replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + kasar); if (normal) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", normal); }; m.customProgramCacheKey = () => n.replace(/\d+$/, ""); };
  tambal("log", { warna: "if (!gl_FrontFacing) diffuseColor.rgb = vec3(.42, .25, .12) * (.8 + .5 * NS(vW.x * 2., vW.z * 2.));" }); // sisi dalam = penampang kayu terpotong
  tambal("beton", { warna: "float b1 = NS((vW.x + vW.y) * .22, vW.z * .3 + vW.x * .05); diffuseColor.rgb *= .55 + .85 * b1; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .125, .07), .7 * smoothstep(.75, -.35, vW.z - .02 * vW.y + (b1 - .5) * 1.6));" });
  tambal("tanah", { warna: "float t1 = NS(vW.x * .31 + vW.z * .2, vW.y * .31), t2 = NS(vW.x * 1.1, vW.y * 1.1 + vW.z * .9), t3 = NS(vW.x * 3.7 + vW.z * 2., vW.y * 3.7); diffuseColor.rgb *= .25 + 1.5 * (t1 * .35 + t2 * .35 + t3 * .3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .26, .19), smoothstep(.6, .68, t3 * .6 + t2 * .4) * .5 * smoothstep(.03, .09, diffuseColor.r - diffuseColor.g));" });
  tambal("muka", { warna: "float ol = NS(vW.x * .05 + uT * .02, vW.z * .07 - uT * .03), ol2 = NS(vW.x * .16 + ol * .9, vW.z * .2 + uT * .05); diffuseColor.rgb *= .45 + 1.1 * (ol * .5 + ol2 * .5); diffuseColor.a = mix(.84, .92, smoothstep(.45, .62, ol2));" });
  // air: buih memanjang searah arus; s = meter melintang, al = meter menurut arus
  tambal("air", { vs: "attribute float aS; attribute vec2 aD; varying float vS; varying vec2 vD;", vm: "vS = aS; vD = aD;",
    fs: `varying float vS; varying vec2 vD;
      float hAir(vec2 p){ float w = NS(p.x * .07, p.y * .02); return .55 * NS(p.x * .16 + w * .5, p.y * .05) + .3 * NS(p.x * .45 + w, p.y * .17) + .15 * NS(p.x * 1.3, p.y * .6); }`,
    warna: `float al = vW.y + ${V.toFixed(1)} * uT, w1 = NS(vS * .09, al * .014), g1 = NS(vS * .26 + w1 * .7, al * .022), g2 = NS(vS * .8 + w1 * 1.6, al * .085), g3 = NH(vec2(vS * 1.5 + g2 * .6, al * .5));
      float garis = smoothstep(.545, .64, g1 * .55 + g2 * .45) * smoothstep(.40, .56, g3) * mix(.34, .62, vD.x);
      float g4 = NH(vec2(vS * .5 + g1, al * .3 + uT * .5)), g5 = NH(vec2(vS * 1.9 + g4, al * 1.1 + uT)), m = min(vD.y, 1.5);
      float buih = clamp(garis + smoothstep(.64 - .17 * m, .74 - .17 * m, .45 * g2 + .3 * g4 + .25 * g5 + .06) * min(m * 1.4, 1.), 0., 1.) * mix(.55, 1., smoothstep(.36, .6, g5));
      vec3 lum = mix(vec3(.135, .082, .042), vec3(.285, .172, .088), smoothstep(.35, .65, .6 * g1 + .4 * w1)), jer = mix(vec3(.088, .078, .048), vec3(.165, .135, .082), smoothstep(.35, .65, g1));
      diffuseColor.rgb = mix(mix(jer, lum, vD.x), mix(vec3(.36, .265, .18), vec3(.72, .63, .52), smoothstep(.38, .62, .5 * g4 + .5 * g5)), buih * .88);`,
    kasar: "roughnessFactor = mix(roughnessFactor, .85, buih);",
    normal: `{ vec2 p = vec2(vS, al), dx = dFdx(p), dy = dFdy(p); float h0 = hAir(p); normal = perturbNormalArb(-vViewPosition, normal, vec2(hAir(p + dx) - h0, hAir(p + dy) - h0) * mix(.9, 2.2, vD.x), faceDirection); }` });
  const add = (g, m, mw, par = scene, bay = true) => { const o = new THREE.Mesh(g, mats[m]); if (mw) { o.matrixAutoUpdate = false; o.matrix.copy(mw); } o.castShadow = o.receiveShadow = bay; par.add(o); return o; };
  const kotak = (m, sx, sy, sz, mw, par) => { const g = new THREE.BoxGeometry(sx, sy, sz); return add(g, m, mw, par); };
  const inst = (g, m, list, bay = true) => { const o = new THREE.InstancedMesh(g, mats[m], list.length); list.forEach((a, i) => o.setMatrixAt(i, a)); o.castShadow = bay; o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; };

  // langit + pantulan
  const lw = 768, lh = 384, lc = new Uint8Array(lw * lh * 4);
  for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) { const el = (j / lh) * PI - PI / 2, az = (i / lw) * 2 * PI, cx = Math.cos(el) * Math.cos(az), cy = Math.cos(el) * Math.sin(az), cz = Math.sin(el), k = 1 / (Math.abs(cz) + 0.22); let n = fbm(cx * k * 1.3 + 40, cy * k * 1.3 + 40, 6) + 0.5; n = ss((n - 0.3) / 0.42); let c = mix3([0.17, 0.215, 0.26], [0.74, 0.77, 0.78], n); c = mix3([0.55, 0.61, 0.64], c, ss((cz - 0.02) / 0.3)); if (cz < 0) c = [0.55, 0.61, 0.64]; const p = (j * lw + i) * 4; lc[p] = c[0] * 255; lc[p + 1] = c[1] * 255; lc[p + 2] = c[2] * 255; lc[p + 3] = 255; }
  const lt = new THREE.DataTexture(lc, lw, lh); lt.colorSpace = THREE.SRGBColorSpace; lt.magFilter = lt.minFilter = THREE.LinearFilter; lt.wrapS = THREE.RepeatWrapping; lt.needsUpdate = true;
  const kubah = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32).rotateX(PI / 2), new THREE.MeshBasicMaterial({ map: lt, side: THREE.BackSide, fog: false, toneMapped: false }));
  const sEnv = new THREE.Scene(); sEnv.add(kubah); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(sEnv, 0.02, 1, 1000).texture; scene.environmentIntensity = 0.75; scene.add(kubah);
  scene.add(new THREE.HemisphereLight(0xc9d8e2, 0x5a4a35, 0.55));
  const sun = new THREE.DirectionalLight(0xffdfb5, 3.3); sun.position.set(-52, 2, 42); sun.target.position.set(0, 20, 0); sun.castShadow = true; sun.shadow.mapSize.set(Q.bayangan, Q.bayangan); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 42, bottom: -42, near: 1, far: 150 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3; scene.add(sun, sun.target);

  // permukaan tanah
  { const nx = 380, ny = 300, v = [], c = [], uv = [], X = [], Y = []; for (let i = 0; i < nx; i++) { const u = (i / (nx - 1)) * 2 - 1; X.push(Math.sign(u) * (Math.abs(u) ** 2.1 * 150 + Math.abs(u) * 18)); } for (let j = 0; j < ny; j++) { const u = j / (ny - 1); Y.push(u * u * 190 + u * 50); }
    for (const y of Y) for (const x of X) { const z = ground(x, y), d = Math.abs(x - xc(y)), n = fbm(x * 0.35, y * 0.35) + 0.5, m = fbm(x * 1.7, y * 1.7) + 0.5; let k = mix3([0.07, 0.105, 0.03], [0.14, 0.15, 0.052], n); k = mix3(k, [0.2, 0.125, 0.065], ss((m - 0.52) * 5) * 0.55); k = mix3(k, [0.2, 0.118, 0.06], ss((RW + 2.6 + 3 * (n - 0.5) + 5.2 * (x < xc(y)) * ss((y - 2) / 3) * ss((28 - y) / 5) - d) / 1.8)); k = mix3(k, [0.04, 0.062, 0.022], ss((d - 9 - 0.02 * y) / 7) * ss((y - 34) / 12)); v.push(x, y, z); c.push(...k); uv.push(x * 0.16, y * 0.16); }
    add(geo(v, gridIdx(nx, ny), c, uv), "tanah"); }
  // penampang tanah: warna + tonjolan dipanggang ke tekstur supaya batas lapisan tajam
  { const X0 = -18, LX = 36, Z0 = 1.6, LZ = 25, tw = Math.round(2560 * Math.max(Q.skala, 0.6)), th = Math.round((tw * LZ) / LX), wr = new Uint8Array(tw * th * 4), tj = new Uint8Array(tw * th * 4), px = LX / tw;
    const sr = (v) => 255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), hs = (i, j, k) => TB[((i * 73 + k * 191) & 511) * 512 + ((j * 97 + k * 57) & 511)];
    // kerikil: sel Worley, kembalikan [tinggi butir, rona butir]
    const butir = (x, z, u, k) => { const gx = x / u, gz = z / (u * 0.72), ix = Math.floor(gx), iz = Math.floor(gz); let d1 = 9, r = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const i = ix + a, j = iz + b, rr = 0.34 + 0.4 * hs(i, j, k + 2), d = Math.hypot(gx - i - 0.2 - 0.6 * hs(i, j, k), gz - j - 0.2 - 0.6 * hs(i, j, k + 1)) / rr; if (d < d1) { d1 = d; r = hs(i, j, k + 3); } } return [d1 < 1 ? Math.sqrt(1 - d1 * d1) : 0, r]; };
    const BT = [0.5, 3.5, 6.3, 10.6], AM = [0.35, 1.5, 1.5, 1.8];
    for (let i = 0; i < tw; i++) { const x = X0 + i * px, B = BT.map((d, n) => d + AM[n] * fbm(x * 0.17 + 40 * n + 20, 7 + 9 * n, 3) + 0.14 * fbm(x * 2.4 + 50, n * 13 + 3, 3));
      for (let j = 0; j < th; j++) { const z = Z0 - LZ + ((j + 0.5) * LZ) / th, dp = -z; let n = 0; while (n < 4 && dp > B[n]) n++; const f = fbm(x * 1.1 + 60, z * 1.3 + 60, 4), h = fbm(x * 6 + 60, z * 6 + 60, 3); let c, t = 0.5 + 0.5 * f + 0.35 * h;
        if (n === 0) { c = mix3([0.075, 0.045, 0.027], [0.125, 0.078, 0.045], h + 0.5); const ak = Math.abs(fbm(x * 2.2 + 90, z * 1.1 + 90, 3)); if (ak < 0.012) { c = [0.24, 0.17, 0.1]; t += 0.15; } }
        else if (n === 1) { const g = fbm(x * 0.22 + 80, z * 3.4 + 80, 4); c = mix3([0.27, 0.135, 0.065], [0.45, 0.25, 0.125], clamp(0.5 + 1.5 * g + 0.5 * f)); t += 0.45 * g; const [q, w] = butir(x, z, 0.5, 31); if (w > 0.86 && q) { c = mix3([0.3, 0.24, 0.19], [0.48, 0.4, 0.32], w * 6 - 5.2); t = 0.5 + 0.4 * q; } }
        else if (n === 2) { const [q, w] = butir(x, z, 0.36, 5), [q2, w2] = butir(x, z, 0.15, 11); c = mix3([0.34, 0.25, 0.145], [0.47, 0.36, 0.22], h + 0.5); if (q) { c = mix3([0.26, 0.21, 0.165], [0.58, 0.49, 0.37], w).map((v) => v * (0.55 + 0.5 * q)); t = 0.45 + 0.5 * q; } else if (q2) { c = mix3([0.25, 0.19, 0.13], [0.5, 0.4, 0.28], w2).map((v) => v * (0.6 + 0.4 * q2)); t = 0.35 + 0.3 * q2; } else { c = c.map((v) => v * 0.62); t = 0.3; } }
        else if (n === 3) { const g = fbm(x * 0.3 + 120, z * 2.3 + 120, 4); c = mix3([0.15, 0.12, 0.1], [0.27, 0.225, 0.185], clamp(0.5 + 1.6 * g)); t += 0.3 * g; const [q, w] = butir(x, z, 0.75, 21); if (w > 0.72 && q) { c = mix3([0.2, 0.185, 0.17], [0.36, 0.335, 0.31], (w - 0.72) * 3.5).map((v) => v * (0.6 + 0.45 * q)); t = 0.45 + 0.5 * q; } }
        else { const r1 = Math.abs(fbm(x * 0.5 + 150, z * 0.75 + 150, 5)), r2 = Math.abs(fbm(x * 1.5 + 170, z * 1.1 + 170, 4)), ck = Math.min(ss(r1 / 0.035), 0.5 + 0.5 * ss(r2 / 0.03)); c = mix3([0.105, 0.11, 0.12], [0.2, 0.205, 0.215], clamp(0.5 + 1.3 * f)).map((v) => v * (0.72 + 0.28 * ck)); t = 0.42 + 0.1 * ck + 0.9 * f + 0.5 * h; }
        const bw = n < 4 ? B[n] - dp : 9, at = n ? dp - B[n - 1] : 9, gr = 1 - 0.55 * Math.exp(-at / 0.07) + 0.12 * Math.exp(-bw / 0.1); // garis batas antarlapisan
        t -= 0.3 * Math.exp(-at / 0.07); const p = (j * tw + i) * 4; for (let a = 0; a < 3; a++) wr[p + a] = sr(c[a] * gr * (0.86 + 0.5 * (h + 0.5) * 0.5)); wr[p + 3] = tj[p + 3] = 255; tj[p] = tj[p + 1] = tj[p + 2] = clamp(t) * 255; } }
    const tx = (d, o) => { const q = Object.assign(new THREE.DataTexture(d, tw, th), { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, ...o }); q.needsUpdate = true; return q; };
    mat("lapis", { map: tx(wr, { colorSpace: THREE.SRGBColorSpace }), bumpMap: tx(tj, {}), bumpScale: 7, roughness: 0.95 });
    const nx = 300, nz = 2, v = [], uv = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (LX * i) / (nx - 1), top = ground(x, 0), t = j / (nz - 1), z = top - t * (top + LZ - Z0); v.push(x, 0, z); uv.push((x - X0) / LX, (z - Z0 + LZ) / LZ); }
    const o = add(geo(v, gridIdx(nx, nz, true), null, uv), "lapis"); o.castShadow = o.receiveShadow = false; } // goresan miring v1: bayangan nyaris sejajar + kisi yang tergeser di tebing; kini bidang rata tanpa bayangan
  // batu
  const batu = [0, 1, 2, 3, 4].map((s) => { const g = satukan(new THREE.IcosahedronGeometry(1, 9)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.75 * (fbm(x * 1.1 + s * 7 + 9, y * 1.1 + z * 0.9 + 9, 4) + 0.5 * fbm(z * 2 + s + 9, x * 2 + 9)); p.setXYZ(i, x * k, y * k, z * k * 0.75); } g.computeVertexNormals(); return g; });
  const acak = (x, y, z, s) => M4(x, y, z, U(0, 6.28), U(0, 6.28), U(0, 6.28), s), LB = [[], [], [], [], []];
  for (let i = 0; i < 46; i++) { const x = U(-3.9, 3.9); LB[i % 5].push(acak(x, U(-0.1, 1.2), ground(x, 0) + U(0.05, 0.5), U(0.18, 0.62))); }
  for (let i = 0; i < 38; i++) { const y = U(3, 70), x = xc(y) + (R() < 0.5 ? -1 : 1) * U(2.5, 7.2); LB[i % 5].push(acak(x, y, ground(x, y) + 0.1, U(0.25, 1.05))); }
  for (let i = 0; i < 120; i++) LB[i % 5].push(acak((R() < 0.5 ? -1 : 1) * U(0.5, 15), 0.02, U(-9.5, -4.6), U(0.1, 0.42)));
  LB.forEach((l, i) => inst(batu[i], "batu", l));
  // batu terbawa di muka air (bergerak)
  const hanyutBatu = Array.from({ length: 14 }, (_, i) => ({ o: add(batu[i % 5], "batu", M4(), scene, false), x: U(-2.9, 2.9), h: U(0.1, 0.85), s: U(0.14, 0.4), f: U(0, 6), w: U(0.6, 1.5) })); Object.assign(hanyutBatu[0], { x: 1.5, h: 0.5, s: 0.44, w: 0.8 }); // yang ditunjuk teks
  // kayu hanyut (bergerak)
  const logG = [[5.5, 0.24], [4, 0.17], [7, 0.3]].map(([L, r]) => tube(Array.from({ length: 9 }, (_, i) => [L * (i / 8 - 0.5), 0.12 * Math.sin(i * 1.3), 0.1 * Math.cos(i * 0.9)]), Array.from({ length: 9 }, (_, i) => r * (1.15 - (0.45 * i) / 8)), 10));
  const kayu = Array.from({ length: 22 }, (_, i) => ({ o: add(logG[i % 3], "log", M4(), scene, false), lag: U(0.15, 7), x: U(-3.3, 3.3), rz: U(0.9, 2.3), f: U(0, 6), v: U(8, 11), s: U(0.6, 1) }));

  // rumah
  function atap(w, l, rise, ov = 0.75, tua = 0.7, rona = 0) {
    const nx = Math.round(l * 17), ny = 40, hw = w / 2 + ov, v = [], c = []; let idx = [];
    for (const s of [-1, 1]) { const b0 = v.length / 3; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = -l / 2 - ov + ((l + 2 * ov) * i) / (nx - 1), q = j / (ny - 1), y = s * q * hw; v.push(x, y, rise * (1 - (q * hw) / (w / 2)) + 0.06 * Math.abs(Math.sin((x * PI) / 0.24)) + 0.06 * ((q * hw / 0.34) % 1)); const k1 = fbm(x * 0.8 + w * 9 + 30, y * 0.9 + 30) + 0.5, k2 = fbm(x * 4.1 + 30, y * 3 + l + 30) + 0.5; c.push(...mix3(mix3(mix3([0.4, 0.135, 0.07], [0.25, 0.085, 0.05], k2), [0.27, 0.13, 0.085], rona), [0.085, 0.062, 0.048], ss((k1 - 0.5 + 0.12 * tua) * 3.2) * tua)); } idx = idx.concat(gridIdx(nx, ny, s < 0).map((a) => a + b0)); }
    return geo(v, idx, c);
  }
  let noR = 0;
  function rumah(x, y, rot, cat, tua, rona, l = 8, w = 6) {
    const wall = "dinding" + noR++, uZ = { value: ground(x, y) + 0.3 }; mat(wall, { color: cat, bumpMap: N1, bumpScale: 0.8 });
    tambal(wall, { u: { uZ, uTua: { value: 0.4 + 0.6 * tua } }, fs: "uniform float uZ, uTua;", warna: `float hz = vW.z - uZ, k1 = NS((vW.x + vW.y) * .13, vW.z * .16), k2 = NS((vW.x - vW.y) * .75, vW.z * .05), k3 = NS((vW.x + vW.y) * .5, vW.z * .5);
      diffuseColor.rgb *= .72 + .5 * k1; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .63, .55), smoothstep(.48, .66, k2) * smoothstep(.6, 2.8, hz) * uTua); // tetesan jamur dari atap
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .115, .062), smoothstep(1., -.15, hz + (k1 - .5) * 1.5 + (k3 - .5) * 1.2) * .8);` }); // cipratan lumpur di kaki dinding
    const G = new THREE.Group(); G.position.set(x, y, ground(x, y) + 0.1); G.rotation.z = rot; scene.add(G); const h = 3.1, K = (m, a, b, c, ...p) => kotak(m, a, b, c, M4(...p), G);
    K("beton", l + 1.6, w + 3.4, 1.9, 0, -0.9, -0.7); K(wall, l, w, h, 0, 0, h / 2 + 0.2); add(atap(w, l, 1.9, 0.75, tua, rona), "genteng", M4(0, 0, h + 0.2), G);
    for (const s of [-1, 1]) add(geo([(s * l) / 2, -w / 2, 0, (s * l) / 2, w / 2, 0, (s * l) / 2, 0, 1.9], [0, 1, 2]), wall, M4(0, 0, h + 0.2), G);
    add(atap(2.6, l - 1.2, 0.55, 0.25, tua, rona), "genteng", M4(0, -w / 2 - 1.15, h - 0.35, 0.16), G);
    for (const p of [-l / 2 + 0.5, -l / 6, l / 6, l / 2 - 0.5]) K("kusen", 0.16, 0.16, h - 0.5, p, -w / 2 - 2.1, (h - 0.5) / 2 + 0.25);
    const f = -w / 2 - 0.03; K("kayu", 1.05, 0.1, 2.2, 0, f, 1.35); K("kusen", 1.3, 0.07, 2.36, 0, f + 0.03, 1.38);
    for (const p of [-l * 0.31, l * 0.31]) { K("kusen", 1.75, 0.1, 1.35, p, f, 1.75); K("kaca", 1.55, 0.14, 1.15, p, f, 1.75); K("kusen", 0.06, 0.18, 1.2, p, f, 1.75); }
    for (const s of [-1, 1]) { K("kusen", 0.1, 1.5, 1.3, s * (l / 2 + 0.02), 0, 1.75); K("kaca", 0.14, 1.3, 1.1, s * (l / 2 + 0.02), 0, 1.75); }
  }
  const RUMAH = [[-12.6, 10.5, 0.55, 0xc4d8c4, 0.55, 0], [14, 19.5, -0.55, 0xe6d3a0, 0.8, 0.45], [-12.5, 26, 0.6, 0xb9cbd8, 0.95, 0.2], [16, 33, -0.7, 0xe0b49a, 0.5, 0], [17.5, 48, -0.5, 0xdfdccf, 0.9, 0.7], [-9, 44, 0.5, 0xe2c27c, 0.65, 0.1]]; RUMAH.forEach((a) => rumah(...a));
  const jarakTeras = ([hx, hy, rot], x, y) => { const c = Math.cos(rot), s = Math.sin(rot), a = (x - hx) * c + (y - hy) * s, b = -(x - hx) * s + (y - hy) * c + 0.9; return Math.hypot(Math.max(Math.abs(a) - 4.8, 0), Math.max(Math.abs(b) - 4.7, 0)); };
  const bebas = (x, y, r) => RUMAH.every((a) => Math.hypot(a[0] - x, a[1] - y) > r);

  // jembatan: dua ujung tetap, bentang tengah jatuh pada PUTUS
  const yb = 16.5, cx = xc(yb), zb = 0.02 * yb + 1.9, tengah = new THREE.Group(); scene.add(tengah);
  for (const [s, L] of [[-1, 4.3], [1, 3.3]]) { const x0 = cx + s * 7.6; kotak("beton", L + 1.2, 3.2, 0.42, M4(x0 - (s * L) / 2, yb, zb, 0, s * 0.02)); kotak("beton", 1.3, 3.8, 3.4, M4(x0 - s * 0.7, yb, zb - 1.8)); for (const e of [-1, 1]) { kotak("kusen", L + 1, 0.1, 0.1, M4(x0 - (s * L) / 2, yb + e * 1.5, zb + 1)); kotak("kusen", L + 1, 0.08, 0.08, M4(x0 - (s * L) / 2, yb + e * 1.5, zb + 0.62)); for (let k = 0; k < 4; k++) kotak("kusen", 0.12, 0.12, 0.95, M4(x0 - (s * k * L) / 3.3, yb + e * 1.5, zb + 0.6)); } for (let k = 0; k < 7; k++) { const q = yb - 1.3 + k * 0.43; add(tube([[x0 - s * (L + 0.5), q, zb], [x0 - s * (L + 0.9), q + 0.1 * Math.sin(k * 2), zb - 0.05 - 0.06 * (k % 3)], [x0 - s * (L + 1.15), q, zb - 0.2]], 0.028, 5), "besi"); } }
  const A0 = cx - 7.6 + 4.3 + 0.6, A1 = cx + 7.6 - 3.3 - 0.6, LT = A1 - A0 - 0.06; kotak("beton", LT, 3.2, 0.42, M4(), tengah); for (const e of [-1, 1]) { kotak("kusen", LT, 0.1, 0.1, M4(0, e * 1.5, 1), tengah); kotak("kusen", LT, 0.08, 0.08, M4(0, e * 1.5, 0.62), tengah); for (let k = 0; k < 5; k++) kotak("kusen", 0.12, 0.12, 0.95, M4((k / 4 - 0.5) * (LT - 0.3), e * 1.5, 0.6), tengah); }

  // tumbuhan: normal daun mengikuti gumpalan supaya cahayanya lembut
  function daun(n, s, seed) { const r = rngOf(seed), u = (a, b) => a + (b - a) * r(), gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * PI * r()), C = [[0, 0, 5.6, 2]]; for (let i = 0; i < 9; i++) C.push([u(-2, 2), u(-2, 2), u(3.7, 6.9), u(0.8, 1.6)]); const v = [], nn = [], ix = [], uv = [], co = [];
    for (let i = 0; i < n; i++) { const c = C[Math.floor(r() * 10)], d = new THREE.Vector3(gs(), gs(), gs()).normalize(), dl = u(0.62, 1.06), q = c[3] * dl, p = new THREE.Vector3(c[0] + d.x * q, c[1] + d.y * q, c[2] + d.z * q * 0.8), a = new THREE.Vector3(gs(), gs(), gs()).addScaledVector(d, 0.3).normalize(), b = a.clone().cross(new THREE.Vector3(d.x + 0.45 * gs(), d.y + 0.45 * gs(), d.z + 0.45 * gs())).normalize(), k = s * u(0.7, 1.3), o = i * 4;
      const g = mix(0.42, 1.08, ss((dl - 0.62) / 0.36)) * mix(0.62, 1.1, ss((p.z - 3) / 4)) * u(0.85, 1.15), w = [g * u(0.9, 1.12), g, g * u(0.7, 1.1)]; // dalam & bawah tajuk lebih gelap
      for (const [f, h] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.push(p.x + k * (a.x * f + b.x * h), p.y + k * (a.y * f + b.y * h), p.z + k * (a.z * f + b.z * h)); nn.push(d.x, d.y, d.z + 0.25); uv.push(f * 0.5 + 0.5, h * 0.5 + 0.5); co.push(...w); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } return geo(v, ix, co, uv, nn); }
  const dekat = [1, 2, 3].map((i) => daun(Q.daunDekat, Math.sqrt(5200 / Q.daunDekat) * 0.23, i)), jauh = [4, 5, 6].map((i) => daun(Q.daunJauh, Math.sqrt(420 / Q.daunJauh) * 0.5, i)), btg = tube([[0, 0, -0.5], [0.1, 0, 1.5], [-0.1, 0.1, 3.2], [0.1, 0, 5]], [0.3, 0.22, 0.18, 0.1], 7), LD = [[], [], []], LJ = [[], [], []], LT2 = [];
  for (let i = 0; i < 70; i++) { const y = U(3, 62), x = xc(y) + (R() < 0.5 ? -1 : 1) * U(13.5, 30); if (bebas(x, y, 7.2)) { const m = M4(x, y, ground(x, y) - 0.2, 0, 0, U(0, 6.28), U(0.6, 1.15)); LD[i % 3].push(m); LT2.push(m); } }
  // hutan bukit: petak bergeser acak hanya di dalam bidang kamera, lereng curam ditambah pohon supaya tidak gundul
  { const sp = Math.sqrt(40000 / Q.hutan); let c = 0; const tanam = (x, y, s) => { if (Math.abs(x - xc(y)) > 9.5 + 0.02 * y && bebas(x, y, 8)) { const e = R() < 0.04 ? 1.45 : 1; LJ[c++ % 3].push(M4(x, y, ground(x, y) - 2.6 * s, 0.1 * (R() - 0.5), 0.1 * (R() - 0.5), U(0, 6.28), s * e)); } };
    for (let y = 36; y < 235; y += sp) for (let w = 0.47 * (y + 30) + 6, x = -w; x < w; x += sp) { const a = x + U(-0.45, 0.45) * sp, b = y + U(-0.45, 0.45) * sp, far = sp / 3.1; tanam(a, b, U(0.72, 1.3) * far); const cu = Math.abs(ground(a + 1, b) - ground(a - 1, b)) / 2; for (let k = 0.9; k < Math.min(cu, 3); k += 0.9) tanam(a + U(-0.5, 0.5) * sp, b + U(-0.5, 0.5) * sp, U(0.6, 1.05) * far); } }
  // semak di tepi lahan
  for (let i = 0; i < 380; i++) { const y = U(5, 125), x = xc(y) + (R() < 0.5 ? -1 : 1) * U(9.5, 30), s = U(0.2, 0.42); if (bebas(x, y, 6.8)) LJ[i % 3].push(M4(x, y, ground(x, y) - 4.6 * s, 0, 0, U(0, 6.28), s)); }
  const wrn = new THREE.Color(), rona = (o) => { for (let i = 0; i < o.count; i++) { const k = U(0.6, 1.4), h = R(); o.setColorAt(i, h < 0.14 ? wrn.setRGB(1.5 * k, 1.16 * k, 0.72 * k) : h < 0.4 ? wrn.setRGB(0.74 * k, 0.9 * k, 0.92 * k) : wrn.setRGB(U(0.85, 1.2) * k, k, U(0.7, 1.1) * k)); } };
  LD.forEach((l, i) => rona(inst(dekat[i], i == 1 ? "daun2" : "daun", l))); LJ.forEach((l, i) => rona(inst(jauh[i], i == 1 ? "daun2" : "daun", l, false))); inst(btg, "batang", LT2);
  function palem(seed) { const r = rngOf(seed + 50), u = (a, b) => a + (b - a) * r(), hh = u(7.5, 10.5), ln = u(-1.8, 1.8), pt = Array.from({ length: 10 }, (_, i) => [ln * (i / 9) ** 2, 0.4 * (i / 9) ** 2, (hh * i) / 9]), v = [], ix = []; for (let k = 0; k < 19; k++) { const az = k * 2.4 + u(-0.2, 0.2), el = u(-0.1, 1.15), L = u(3.4, 4.3), dh = [Math.cos(az), Math.sin(az)], sd = [-dh[1], dh[0]], p = (i) => { const s = i / 24, h = L * s * Math.cos(el * (1 - 0.5 * s)); return [pt[9][0] + dh[0] * h, pt[9][1] + dh[1] * h, pt[9][2] + L * (Math.sin(el) * s - 0.95 * s * s)]; }; for (let i = 1; i < 24; i++) { const q = p(i), o = p(i - 1), l = Math.sin(PI * Math.min(1, (i / 24) * 0.9 + 0.12)) ** 0.7; for (const g of [-1, 1]) { const b = v.length / 3; v.push(...q, q[0] + dh[0] * 0.14, q[1] + dh[1] * 0.14, q[2], q[0] + sd[0] * g * l * 0.8 + dh[0] * l * 0.42, q[1] + sd[1] * g * l * 0.8 + dh[1] * l * 0.42, q[2] - l * 0.42); ix.push(b, b + 1, b + 2); } const b = v.length / 3; v.push(q[0] - sd[0] * 0.03, q[1] - sd[1] * 0.03, q[2], q[0] + sd[0] * 0.03, q[1] + sd[1] * 0.03, q[2], o[0] + sd[0] * 0.03, o[1] + sd[1] * 0.03, o[2], o[0] - sd[0] * 0.03, o[1] - sd[1] * 0.03, o[2]); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } } return [tube(pt, pt.map((_, i) => 0.24 - 0.012 * i), 8), geo(v, ix)]; }
  const PL = [0, 1, 2, 3].map(palem); [[-16.5, 6], [-17.5, 17.5], [10.2, 11.5], [18.5, 13], [-18, 19], [10.5, 27], [-7.5, 35], [13, 40], [20, 25], [-16, 38], [7.9, 5.2]].forEach(([x, y], i) => { const m = M4(x, y, ground(x, y) - 0.1, 0, 0, i * 1.7); add(PL[i % 4][0], "batang", m); add(PL[i % 4][1], "palem", m); });
  { const LP = [[], [], [], []]; for (let i = 0; i < 90; i++) { const y = U(42, 150), x = xc(y) + (R() < 0.5 ? -1 : 1) * U(12, 0.4 * (y + 30)); if (bebas(x, y, 7)) LP[i % 4].push(M4(x, y, ground(x, y) + U(0, 2.5), 0, 0, U(0, 6.28), U(0.8, 1.1))); } LP.forEach((l, i) => { inst(PL[i][0], "batang", l, false); inst(PL[i][1], "palem", l, false); }); } // palem menyembul di hutan
  const rp = [0, 1, 2].map((s) => { const r = rngOf(s + 90), v = [], ix = [], nn = []; for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = r() * 0.34, h = 0.22 + r() * 0.36, l = 0.05 + r() * 0.24, x = q * Math.cos(a), y = q * Math.sin(a), b = i * 3; v.push(x - 0.018, y, 0, x + 0.018, y, 0, x + l * Math.cos(a), y + l * Math.sin(a), h); nn.push(0, -0.2, 1, 0, -0.2, 1, 0, -0.2, 1); ix.push(b, b + 1, b + 2); } return geo(v, ix, null, null, nn); }), LR = [[], [], []];
  for (let c = 0; c < Q.rumput;) { const y = R() ** 1.7 * 38, x = U(-24, 24); if (Math.abs(x - xc(y)) > RW + 1.1 + R() * 1.6 && RUMAH.every((h) => jarakTeras(h, x, y) > 0.3)) { LR[c % 3].push(M4(x, y, ground(x, y) - 0.03, 0, 0, U(0, 6.28), U(0.7, 1.5) * (Q.rumput < 9000 ? 1.3 : 1))); c++; } } LR.forEach((l, i) => rona(inst(rp[i], "rumput", l, false)));
  // tiang listrik
  const TG = [[-8.3, 4.5, 0.03], [-8.6, 22.5, -0.2], [xc(40) - 9.5, 40, 0.02]].map(([x, y, a]) => { const m = M4(x, y, ground(x, y), 0, a); add(tube([[0, 0, -0.3], [0, 0, 4], [0, 0, 8]], [0.15, 0.13, 0.1]), "beton", m).castShadow = false; kotak("kayu", 1.7, 0.12, 0.12, m.clone().multiply(M4(0, 0, 7.5))).castShadow = false; return m; });
  for (let k = 0; k < 2; k++) for (const d of [-0.75, 0, 0.75]) { const a = new THREE.Vector3(d, 0, 7.6).applyMatrix4(TG[k]), b = new THREE.Vector3(d, 0, 7.6).applyMatrix4(TG[k + 1]); add(tube(Array.from({ length: 15 }, (_, i) => { const q = a.clone().lerp(b, i / 14); return [q.x, q.y, q.z - 3.6 * (i / 14) * (1 - i / 14)]; }), 0.018, 4), "kabel").castShadow = false; }

  // air: bentuk dihitung ulang tiap frame di kisi, warna & buih di shader
  const NX = 124, NY = Q.airY, AK = (i) => -2.75 + (3.95 * i) / (NX - 1), aP = new Float32Array(NX * NY * 3), aS = new Float32Array(NX * NY), aD = new Float32Array(NX * NY * 2), aU = [], dsr = new Float32Array(NX * NY), tng = new Float32Array(NX * NY), trs = new Float32Array(NX * NY).fill(9), xT = cx + 0.6, yT = yb - 3.1;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = j * NX + i, a = AK(i), y = (j / (NY - 1)) ** 1.6 * 150, x = xc(y) + a * (RW + 1); aU.push(x * 0.22, y * 0.1); aP[o * 3] = x; aP[o * 3 + 1] = y; aS[o] = a * (RW + 1); dsr[o] = ground(x, y); trs[o] = jarakTeras(RUMAH[0], x, y); for (const s of [-1, 1]) { const dx = x - cx - s * 6.9, dy = yb - y; tng[o] += Math.exp(-((Math.max(Math.abs(dx) - 0.5, 0) / (0.5 + 0.1 * Math.max(dy, 0))) ** 2)) * (dy > 0 ? Math.exp(-Math.max(dy - 1.9, 0) / 4) : Math.exp(-((Math.max(-dy - 1.9, 0) / 0.8) ** 2))); } }
  const gAir = geo(aP, gridIdx(NX, NY), null, aU); gAir.setAttribute("aS", new THREE.BufferAttribute(aS, 1)); gAir.setAttribute("aD", new THREE.BufferAttribute(aD, 2)); const oAir = add(gAir, "air"); oAir.castShadow = false; oAir.frustumCulled = false;
  const MZ = 14, mP = new Float32Array(NX * MZ * 3), mC = []; for (let j = 0; j < MZ; j++) for (let i = 0; i < NX; i++) { const k = mix3([0.40, 0.235, 0.12], [0.19, 0.105, 0.053], j / (MZ - 1)); mC.push(...k); } const gMuka = geo(mP, gridIdx(NX, MZ, true), mC), oMuka = add(gMuka, "muka"); oMuka.castShadow = oMuka.receiveShadow = false; oMuka.frustumCulled = false;
  const batas = new Float32Array(NX * NY).fill(1e9); for (let o = 0; o < NX * NY; o++) if (aP[o * 3 + 1] < 4 && Math.abs(aS[o]) > RW + 1) { batas[o] = dsr[o] - 0.25; if (aP[o * 3 + 1] < 0.3) aP[o * 3 + 1] = 0.3; } // air tidak keluar dari muka potong
  const jatuh = (t) => { const u = clamp((t - PUTUS) / 0.95); return u * u * (1.7 - 0.7 * u); };
  function gelombang(x, y, a, t) { const s = y + V * t, tenang = 0.1 + 0.9 * (1 - ss((Math.abs(a) - 0.8) * 3)); return (fbm(x * 0.5 + 50, s * 0.2, 3) + 0.42 * fbm(x * 1.5 + 59, s * 0.42, 3) + 0.1 * fbm(x * 4.5 + 50, s * 1.1, 3) + 0.13 * Math.sin(y * 1.05 + 2.2 * t + 10 * fbm(x * 0.3 + 50, s * 0.15, 3))) * tenang; }
  // tinggi permukaan: muka banjir bergerigi, air menumpuk di tiang dan bentang yang jatuh
  const geserMuka = (x, y) => 0.22 * fbm(x * 0.55 + 70, y * 0.03 + 70, 3);
  const muaraAir = (x, y, a, t) => { const tt = t + geserMuka(x, y), nk = naik(y, tt), g = gelombang(x, y, a, t); return [muka(y, tt) + g * (mix(0.18, 1, nk) + 1.1 * Math.exp(-(((tt - tiba(y) - 0.4) / 0.2) ** 2))) + 0.3 * clamp(1 - a * a) * nk, nk, g, tt]; };
  function air(t) {
    uT.value = t; const jt = ss((jatuh(t) - 0.75) * 4);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o = j * NX + i, p = o * 3, x = aP[p], y = aP[p + 1]; let [z, nk, g, tt] = muaraAir(x, y, AK(i), t); const ta = tt - tiba(y), dep = ss((ta - 0.06) / 0.16) * Math.exp(-Math.max(ta - 0.42, 0) / 0.55), bentang = jt * Math.exp(-(((x - xT) / 3.1) ** 2) - (((y - yT + 0.6) / 2.1) ** 2)); z += 0.28 * tng[o] * nk * (1 + g); z = Math.min(batas[o], z); aP[p + 2] = z;
      const tepi = Math.exp(-(((z - dsr[o] - 0.06) / 0.16) ** 2)) * mix(0.25, 0.55, nk), teras = nk * Math.exp(-((trs[o] / 0.4) ** 2)) * 0.9; aD[o * 2] = nk; aD[o * 2 + 1] = Math.min(1.5, dep * 1.5 * ss((a01(x, y, t) + 0.34) * 3) + 0.85 * tng[o] * nk + 0.9 * bentang + Math.max(tepi, teras) + nk * 0.5 * ss((g - 0.14) * 4)); }
    gAir.attributes.position.needsUpdate = gAir.attributes.aD.needsUpdate = true; gAir.computeVertexNormals();
    for (let i = 0; i < NX; i++) { const x = aP[i * 3], z0 = aP[i * 3 + 2], z1 = Math.min(z0, dsr[i]); for (let j = 0; j < MZ; j++) { const p = (j * NX + i) * 3; mP[p] = x; mP[p + 1] = z0 <= dsr[i] ? 0.05 : j ? -0.03 : 0; mP[p + 2] = mix(z0, z1, j / (MZ - 1)); } } gMuka.attributes.position.needsUpdate = true; gMuka.computeVertexNormals();
  }
  const a01 = (x, y, t) => fbm(x * 1.1 + 50, (y + 29 * t) * 0.35, 3);

  // cipratan: lintasan peluru tertutup dari t, [lahir, umur, x, y, z, vx, vy, vz, ukuran]. Tetes dan kabut air memakai sprite yang sama.
  const NB = 32, bl = new Uint8Array(NB * NB * 4); for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) { const d = Math.hypot(i - 15.5, j - 15.5) / 15.5, p = (j * NB + i) * 4; bl[p] = bl[p + 1] = bl[p + 2] = 255; bl[p + 3] = 255 * clamp(1 - d) ** 1.7; } const tb = new THREE.DataTexture(bl, NB, NB); tb.magFilter = tb.minFilter = THREE.LinearFilter; tb.needsUpdate = true;
  const puncak = (y) => tiba(y) + 0.34, hc = (i, n, k) => TB[((i * 131 + n * 17 + k * 71) & 511) * 512 + ((i * 29 + n * 211 + k * 7) & 511)], GR = 9.8;
  function cipratan(n, ukuran, alfa, lahir) { const P = new Float32Array(n * 3), C = new Float32Array(n * 4), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 4)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size: ukuran, map: tb, vertexColors: true, transparent: true, depthWrite: false })); o.frustumCulled = false; scene.add(o);
    return (t) => { for (let i = 0; i < n; i++) { const L = lahir(i, t), u = L ? (t - L[0]) / L[1] : -1, p = i * 3, c = i * 4; if (u < 0 || u > 1) { P[p + 2] = -99; C[c + 3] = 0; continue; } const a = t - L[0], y = L[3] + L[6] * a; P[p] = L[2] + L[5] * a; P[p + 1] = y; P[p + 2] = L[4] + L[7] * a - 0.5 * GR * L[8] * a * a; C[c] = 0.56; C[c + 1] = 0.47; C[c + 2] = 0.38; C[c + 3] = y < 0.2 ? 0 : alfa * ss(u * 8) * (1 - u) ** 0.7; } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }; }
  // sumber: muka banjir (sekali lewat), dua tiang (berulang), bentang jatuh (sekali)
  const sumber = (nM, nT, kabut) => (i, t) => { const h = (k, n = 0) => hc(i, n, k), e = (k, a, b, n) => a + (b - a) * h(k, n);
    if (i < nM) { const y = 72 * ((i + h(1)) / nM) ** 1.25, x = xc(y) + e(2, -5.2, 5.2), tb = puncak(y) - geserMuka(x, y) + e(3, -0.1, 0.14); return [tb, kabut ? e(4, 0.5, 0.95) : e(4, 0.4, 0.85), x, y, muka(y, tb) + 0.25, e(5, -1.6, 1.6), -e(6, 5, 15), kabut ? e(7, 0.8, 2.4) : e(7, 2.2, 6.2), kabut ? 0.15 : 1]; }
    if (i < nM + nT) { const T = e(1, 0.55, 0.95), n = Math.floor(t / T + h(2)), tb = (n - h(2)) * T, s = i & 1 ? 1 : -1, x = cx + s * 6.9 + e(3, -0.9, 0.9, n), y = yb + e(4, 1.7, 2.2, n); if (tb < tiba(yb) + 0.45) return null; return [tb, T, x, y, muka(y, tb) + 0.25, e(5, -1.5, 1.5, n) - s * 0.7, e(6, -2.5, 0.6, n), kabut ? e(7, 0.5, 1.3, n) : e(7, 1.4, 3.9, n), kabut ? 0.15 : 1]; }
    const a = h(1) * 2 * PI; return [PUTUS + 0.78 + 0.16 * h(2), e(3, 0.55, 1.15), xT + 2.6 * Math.cos(a) * h(4) ** 0.3, yT + 1.5 * Math.sin(a) * h(4) ** 0.3, muka(yT, 5) + 0.15, 2.4 * Math.cos(a), 2 * Math.sin(a) - 1.5, kabut ? e(5, 0.8, 2.2) : e(5, 2, 6.4), kabut ? 0.15 : 1]; };
  const semprot = [cipratan(7000, 0.12, 0.9, sumber(5000, 1000, false)), cipratan(880, 2, 0.15, sumber(720, 50, true))];

  // hujan (menempel di kamera)
  const NH = 2600, hS = Array.from({ length: NH }, () => [U(-24, 24), U(0, 70), U(-54, -14), U(0.35, 1)]), hP = new Float32Array(NH * 12), hI = [], gH = new THREE.BufferGeometry(); for (let i = 0; i < NH; i++) hI.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); gH.setAttribute("position", new THREE.BufferAttribute(hP, 3)); gH.setIndex(hI); const hujan = new THREE.Mesh(gH, new THREE.MeshBasicMaterial({ color: 0xc3ced6, transparent: true, opacity: 0.3, fog: false, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: mats.log.clippingPlanes })); hujan.frustumCulled = false; cam.add(hujan); // tidak menutupi penampang tanah

  // kamera: posisi & titik pandang per detik
  const KF = [[0, [3.2, -29, 17.5], [0, 30, 1]], [3.2, [2.6, -25, 13.6], [-0.4, 15, 2.6]], [5.4, [2.2, -22.5, 11.4], [-0.3, 11, 1.4]], [8.2, [0.9, -19, 5.6], [0.2, 3, -1.5]], [10, [0.5, -17.4, 4.9], [0.3, 2, -1.7]]];
  const kurva = (k) => { const q = KF.map((f) => f[k]), T = KF.map((f) => f[0]), m = q.map((p, i) => p.map((_, c) => (i == 0 || i == q.length - 1 ? 0 : (q[i + 1][c] - q[i - 1][c]) / (T[i + 1] - T[i - 1])))); return (t) => { t = clamp(t, T[0], T[T.length - 1]); let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++; const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s; return [0, 1, 2].map((c) => (2 * s3 - 3 * s2 + 1) * q[i][c] + (s3 - 2 * s2 + s) * h * m[i][c] + (-2 * s3 + 3 * s2) * q[i + 1][c] + (s3 - s2) * h * m[i + 1][c]); }; };
  const kPos = kurva(1), kLihat = kurva(2), tmp = new THREE.Vector3(); let bayanganUntuk = null;

  function gambar(t) {
    air(t);
    for (const s of semprot) s(t);
    for (const b of hanyutBatu) { const ada = ss((t - tiba(0) - 0.3) / 1.6), dasar = ground(b.x, 0), atas = muka(0, t), z = mix(dasar + 0.2, atas - 0.5, clamp(b.h * 0.75 + 0.12 * Math.sin(t * b.w * 2 + b.f))); b.o.matrix.copy(M4(b.x + 0.5 * Math.sin(t * b.w + b.f), mix(5, 0.05, ada), z, t * b.w * 2 + b.f, t * b.w, b.f, b.s)); } // datang dari hulu di bawah air keruh
    // kayu: mengapung, menghindari bentang yang jatuh, lalu terpotong rapi oleh bidang muka potong bersama airnya
    for (const k of kayu) { const mulai = tiba(75) + k.lag, y = 75 - k.v * (t - mulai), on = t > mulai && y > -5; k.o.visible = on; if (on) { const lewat = ss((mulai + (75 - yT) / k.v - PUTUS + 0.3) / 0.6), x = mix(xc(y) + k.x + 0.5 * Math.sin(t * 1.3 + k.f), cx - 3 + 0.25 * k.x, lewat * Math.exp(-(((y - yT) / 6) ** 2))), a = (x - xc(y)) / (RW + 1); k.o.matrix.copy(M4(x, y, muaraAir(x, y, a, t)[0] + 0.06 + 0.08 * Math.sin(t * 3 + k.f), 0.4 * t + k.f, 0.12 * Math.sin(t * 2.1 + k.f), k.rz + 0.5 * Math.sin(t * 0.8 + k.f), k.s)); } }
    const u = clamp((t - PUTUS) / 0.95), j = jatuh(t), getar = t > PUTUS - 0.7 && t < PUTUS ? 0.03 * Math.sin(t * 70) : 0; tengah.position.set(mix((A0 + A1) / 2, cx + 0.6, j), mix(yb, yb - 3.1, j), mix(zb, muka(yb - 3, 9) + 0.5, j) + getar + (u >= 1 ? 0.06 * Math.sin(t * 2.4) : 0)); tengah.rotation.set(0.16 * j, 0.42 * j, 0.45 * j, "ZYX");
    if (bayanganUntuk !== j) { renderer.shadowMap.needsUpdate = true; bayanganUntuk = j; }
    for (let i = 0; i < NH; i++) { const [x, y0, z, l] = hS[i], y = 35 - ((y0 + t * 34) % 70), w = 0.003 - z * 0.00028, x1 = x - 0.2 * l, y1 = y - l * 1.4; hP.set([x - w, y, z, x + w, y, z, x1 + w, y1, z, x1 - w, y1, z], i * 12); } gH.attributes.position.needsUpdate = true;
    cam.position.set(...kPos(t)); tmp.set(...kLihat(t)); cam.lookAt(tmp); const gk = 0.05 * Math.exp(-(((t - 3.9) / 1.1) ** 2)); cam.position.x += gk * Math.sin(t * 31); cam.position.z += gk * Math.sin(t * 37 + 1); cam.updateMatrixWorld();
    renderer.setRenderTarget(RT); renderer.render(scene, cam); ao.render(renderer); renderer.setRenderTarget(null); gabung.render(renderer);
  }
  const layar = (x, y, z) => { tmp.set(x, y, z).project(cam); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };
  renderer.setRenderTarget(RT); await renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); // gambar pertama dibuat index.html
  return { gambar, layar, dasar: () => new THREE.Vector3().setFromMatrixPosition(hanyutBatu[0].o.matrix).toArray() };
}
