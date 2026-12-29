// Ten key stills. window.render(t) draws still number t (1 to 10), the page contract of Lemo-Opuscar's still.mjs.
import * as THREE from 'three';
import { Diorama, FRAME, W, H, INK, PAPER, mesh } from './memphis.js';
import * as K from './kit.js';

const { C, M, group, ghost, slab, board, cyl, ball, tube, bar, ground, label, sign, calendar, clock, bag, redCell, claw, platelet, arcArrow, ladder, plant, worker } = K;

const canvas = document.getElementById('c');
const g2 = canvas.getContext('2d');
const dio = new Diorama(document.getElementById('gl'), g2);

/** Looks at `at` from azimuth `az` and height `el` (degrees), so that `wide` units fill the frame's width. */
function aim(at, az, el, wide) {
  const cam = dio.cam;
  const target = new THREE.Vector3(...at);
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  const far = wide / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * ((FRAME.hw * 2) / H));
  cam.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(far).add(target);
  cam.lookAt(target);
  cam.aspect = W / H;
  cam.setViewOffset(W, H, 0, H / 2 - FRAME.cy, W, H);
  cam.updateMatrixWorld();
  dio.fitShadow(target, wide * 1.15);
}

const scenes = {
  1: {
    sky: '#8ADBFF', view: [[0.2, 6.2, 0], 20, 20, 19.5],
    title: 'Menggumpal', line: 'Belum setengah jam, darahnya udah kayak agar-agar.', data: 'tanpa pencegah beku',
    build(w) {
      slab(w, 17.5, 13, 2.5, 0.9, M(C.yellow));
      const y = 0.9;
      // Glass: a solid foot and rim, a see-through wall, and the clot inside.
      cyl(w, 3.5, 3.4, 0.5, M('#CFEAFF'), -0.6, y, 0);
      const clot = [[0, 6.3], [1.2, 6.45], [2.2, 6.2], [2.9, 6.3], [3.5, 5.95], [3.72, 5.4], [3.3, 0.5], [0, 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
      mesh(new THREE.LatheGeometry(new THREE.SplineCurve(clot.slice(0, 6)).getPoints(40).concat(clot.slice(6)).reverse(), 56), M(C.blood), -0.6, y, 0, w);
      const wall = ghost(mesh(new THREE.CylinderGeometry(4.05, 3.5, 9, 64, 1, true).translate(0, 4.5, 0), M('#E6F6FF', { alpha: 0.4, shadow: false }), -0.6, y, 0, w));
      wall.material.side = THREE.BackSide; // only the far half, so the clot keeps its red
      wall.receiveShadow = false;
      mesh(new THREE.TorusGeometry(4.05, 0.15, 12, 72).rotateX(Math.PI / 2), M(C.white), -0.6, y + 9, 0, w);
      for (const [turn, len, low] of [[0.02, 0.13, 1.4], [0.24, 0.05, 2.2]]) {
        ghost(mesh(new THREE.CylinderGeometry(4.03, 3.62, 6.6, 6, 1, true, turn - 0.42, len).translate(0, 3.3 + low, 0), M(C.white, { alpha: 0.85, shadow: false }), -0.6, y, 0, w));
      }
      // The spoon stands up by itself: nothing liquid could hold it.
      const spoon = group(w, -2.2, y + 5.2, -0.9);
      spoon.rotation.z = 0.12;
      cyl(spoon, 0.2, 0.17, 5.6, M(C.steel), 0, 0, 0, 16);
      ball(spoon, 0.62, M(C.steel), 0, 5.9, 0, 1.35).scale.z = 0.3;
      worker(w, 'you', 0.75, y + 6.28, 0.6, { arms: 'out', turn: 0.3 });
      // A turned-out jelly on a plate.
      cyl(w, 2, 1.7, 0.3, M(C.white), 5.6, y, 3.2);
      cyl(w, 1.05, 1.4, 1.7, M(C.blood), 5.6, y + 0.3, 3.2);
      ball(w, 1.05, M(C.blood), 5.6, y + 2, 3.2, 0.22);
      worker(w, 1, 3.3, y, 4.6, { turn: 1.1, arms: 'front' });
      clock(w, 1.9, 13, 6.1, y, -2.6, 0.2);
      plant(w, -6.7, y, 3.4, 0.95);
    },
  },
  2: {
    sky: '#CDBBFF', view: [[0, 8, 0], 14, 15, 20],
    title: 'Antikoagulan', line: 'Sitratnya ngiket kalsium, bahan yang dipakai darah buat menggumpal.', data: 'sitrat ada di dalam kantong sejak awal',
    calls: [['kalsium', [-3.9, 9.9, 1.4], [-1, -1]], ['sitrat', [4.2, 5.95, 1.15], [1.45, 0.15]]],
    build(w) {
      slab(w, 18, 9, 2.2, 0.9, M(C.mint));
      const y = 0.9;
      const film = K.roundRect(14.4, 13, 2);
      film.holes.push(K.roundRect(12.8, 11.4, 1.5));
      mesh(new THREE.ExtrudeGeometry(film, { depth: 3.6, bevelEnabled: false, curveSegments: 12 }), M(C.film), 0, y + 6.5, -1.8, w);
      board(w, 13, 11.6, 1.5, 0.4, M(C.bloodPale), 0, y + 6.5, -1.5);
      for (const [x, yy, r, rx, rz] of [[-3.7, 3.1, 1.35, 1.1, 0.3], [0.4, 10.3, 1.35, 1.15, -0.35], [4.3, 9.6, 1.2, 1, 0.4], [1.2, 3, 1.25, 1.2, -0.2], [-0.9, 6.7, 1.45, 1.05, 0.25], [-4.9, 7, 1.05, 1.2, -0.4]]) redCell(w, r, x, yy + y - 0.4, 0, rx, rz);
      for (const [x, yy, turn, held, s] of [[-3.9, 9.9, 0.5, true, 1.15], [3.4, 5.5, 2.7, true, 1.2], [-1.6, 3.6, -0.6, true, 0.95], [4.4, 2.9, 1.8, true, 0.95], [1.9, 7.8, 0.2, true, 0.95]]) claw(w, x, yy, 0.9, turn, held, s);
      ball(w, 0.52, M(C.cobalt), -2.2, 8.6, 1);
      claw(w, 4.9, 7.8, 0.9, 0.4, false, 0.85);
      // Pouring the citrate in through the port.
      for (const x of [-3.4, 3.4]) cyl(w, 0.55, 0.55, 1.2, M(C.film), x, y + 13, 0, 18);
      cyl(w, 0.8, 0.8, 1, M(C.sky), 0.2, y + 13, 0, 24);
      cyl(w, 1.35, 0.6, 1, M(C.white), 0.2, y + 14, 0, 32);
      worker(w, 'you', -2, y + 12.95, 0.2, { arms: 'front', turn: Math.PI / 2 });
      const bucket = group(w, -0.65, y + 15.7, 0.2);
      bucket.rotation.z = -1.05;
      cyl(bucket, 0.72, 0.52, 1.15, M(C.pink), 0, -0.5, 0, 24);
      cyl(bucket, 0.6, 0.6, 0.06, M(C.yellow), 0, 0.64, 0, 24);
      tube(w, [[-0.05, y + 15.75, 0.2], [0.2, y + 15.45, 0.2], [0.25, y + 14.6, 0.1]], 0.2, M(C.yellow));
      worker(w, 0, -7.6, y, 3, { turn: 0.9, arms: 'up' });
      plant(w, 7.9, y, 1.2, 0.8);
    },
  },
  3: {
    sky: '#7FE8C2', view: [[0, 5.6, 0], 16, 24, 21.5],
    title: 'Digoyang pelan-pelan', line: 'Selama darahnya ngalir, kantongnya kamu goyang.', data: 'biar tercampur rata dengan sitrat',
    build(w) {
      slab(w, 18.5, 12, 2.4, 0.9, M('#FFB3D1'));
      const y = 0.9;
      const half = new THREE.Shape().absarc(0, 0, 2.3, 0, Math.PI, false);
      mesh(new THREE.ExtrudeGeometry(half, { depth: 4, bevelEnabled: false, curveSegments: 32 }), M(C.cobalt), 0, y, -2, w);
      const deck = group(w, 0, y + 2.45, 0);
      deck.rotation.z = 0.17;
      slab(deck, 16.4, 6, 1, 0.55, M(C.yellow));
      const bed = group(deck, -3.9, 0.55, 0);
      bed.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'XYZ');
      // Citrate still sits at one end: the reason for the rocking.
      bag(bed, { w: 4.4, h: 7, d: 1.5, tag: '', z: 0.75, layers: [[0.26, '#FFF0C9'], [0.17, '#FFB3A8'], [0.57, C.blood]] });
      worker(deck, 'you', 7.1, 0.55, 0.4, { arms: 'up', turn: -0.2 });
      worker(deck, 1, -7.1, 0.55, 0.4, { arms: 'out', turn: 0.4 });
      // Blood coming in from the donor.
      tube(w, [[3.9, y + 4.7, 0], [6, y + 6, 0], [5.4, y + 8.6, -0.8], [2.6, y + 9.4, -1.6], [0.6, y + 11, -2.4], [0.2, y + 24, -3]], 0.26, M(C.blood));
      arcArrow(w, 8.9, Math.PI * 0.9, Math.PI * 0.97, 0.6, C.white, 0, y + 1.6, 3.4);
      arcArrow(w, 8.9, Math.PI * 0.02, Math.PI * 0.09, 0.6, C.white, 0, y + 1.6, 3.4);
      plant(w, -7.2, y, -3.6, 0.9);
      sign(w, [['GOYANG', 0.95], ['PELAN', 0.95]], { w: 4.6, h: 2.6, bg: C.lilac, post: 6.2, x: -5, y, z: -4, ry: 0.2 });
    },
  },
  4: {
    sky: '#FFE07A', view: [[0.3, 1.8, 0], 18, 44, 20.8],
    title: 'Dikasih gula', line: 'Sel darah merahnya masih butuh makan.', data: 'dekstrosa + adenin di cairan kantong',
    build(w) {
      slab(w, 16.6, 17, 2.8, 2, M(C.film), 0, 0, 0, [14.4, 14.8, 2]);
      slab(w, 14.8, 15.2, 2, 1.1, M(C.bloodPale), 0, 0, 0);
      const cells = [[-4, -4.3, 2, 0.1, 0.1], [0.9, -4.6, 1.75, -0.12, -0.1], [-4.7, 0.6, 1.8, 0.1, -0.12], [-0.2, -0.4, 2.15, 0.12, 0.06], [4.7, 0.9, 1.9, -0.1, 0.12], [-3.6, 4.9, 1.9, 0.1, 0.1], [1.4, 4.5, 2, -0.1, -0.08]];
      for (const [x, z, r, rx, rz] of cells) redCell(w, r, x, 1.4, z, rx, rz);
      const cube = (x, yy, z, turn, s = 1) => {
        const m = board(w, 0.95 * s, 0.95 * s, 0.14, 0.95 * s, M(C.white), x, yy + 0.48 * s, z);
        m.rotation.y = turn;
      };
      for (const [x, yy, z, t] of [[-4.4, 1.85, -4.6, 0.3], [-0.6, 1.95, -0.9, 0.7], [0.5, 1.95, 0.1, 0.2], [-0.3, 2.85, -0.4, 1], [4.4, 1.85, 1.2, 0.5], [-3.4, 1.85, 5.3, 0.2], [2, 1.85, 4.2, 0.8], [-1.9, 1, 2.6, 0.4], [2.3, 1, 1.9, 1.1], [3.5, 1, -2.3, 0.5], [-1.7, 1, -2.6, 0.9]]) cube(x, yy, z, t);
      // A chute feeds the cubes in from a sack.
      const chute = group(w, 5, 3.1, -4.6, 0.75);
      chute.rotation.z = 0.42;
      slab(chute, 6.4, 1.9, 0.2, 0.25, M(C.cobalt), 0.6, 0, 0);
      for (const s of [-0.95, 0.95]) slab(chute, 6.4, 0.2, 0.08, 0.7, M(C.cobalt), 0.6, 0, s);
      for (const x of [-1.6, 0.1, 1.9]) board(chute, 0.95, 0.95, 0.14, 0.95, M(C.white), x, 0.72, 0);
      worker(w, 'you', 0.3, 1.75, -4.6, { arms: 'up', turn: 0.4 });
      worker(w, 0, -4.9, 1.75, 0.9, { arms: 'front', turn: 1.2 });
      worker(w, 1, 7.7, 2, 2.4, { arms: 'out', turn: -0.9 });
      sign(w, [['GULA', 1.5]], { w: 4.8, h: 2.3, bg: C.pink, fg: INK, post: 2.6, x: -5.2, y: 1.9, z: -8, ry: 0.25 });
      cyl(w, 0.9, 0.7, 1.6, M(C.pink), 7.6, 2, 5.4, 24);
      for (const [x, z] of [[7.35, 5.2], [7.95, 5.7]]) cube(x, 3.05, z, x, 0.75);
    },
  },
  5: {
    sky: '#FFB9D6', view: [[0.4, 8, 0], 18, 14, 20.5],
    title: 'Kulkas khusus', line: 'Selnya jadi hemat tenaga, dan tahan sampai lima minggu.', data: '1–6 °C · maksimal 35 hari (CPDA-1)',
    build(w) {
      slab(w, 19, 11, 2.3, 0.9, M(C.sky));
      const y = 0.9;
      const f = group(w, -0.8, y, -0.6);
      slab(f, 11, 5, 0.5, 0.8, M(C.cobalt), 0, 0, 0);
      board(f, 11, 15.2, 0.5, 0.5, M(C.cobalt), 0, 8.2, -2.25);
      board(f, 10.2, 12.4, 0.2, 0.3, M('#DDF3FF'), 0, 7, -1.95);
      for (const s of [-1, 1]) slab(f, 0.7, 5, 0.2, 13, M(C.cobalt), s * 5.15, 0.8, 0);
      slab(f, 11, 5, 0.5, 2.4, M(C.cobalt), 0, 13.6, 0);
      board(f, 5.2, 1.6, 0.3, 0.2, M(INK), 0, 14.8, 2.5);
      label(f, [['4 °C', 1.5]], INK, C.yellow, 4.4, 1.3, 0, 14.8, 2.64);
      const tags = ['O', 'A', 'B', 'AB'];
      for (let row = 0; row < 4; row += 1) {
        const shelf = 0.8 + row * 3.15;
        if (row) slab(f, 9.6, 4.2, 0.1, 0.22, M(C.white), 0, shelf - 0.22, -0.1);
        for (let i = 0; i < 4; i += 1) if (!(row === 2 && i === 3)) bag(f, { s: 0.34, tag: tags[row], x: -3.6 + i * 2.4, y: shelf, z: 0.5, ry: 0.06 });
      }
      const door = group(f, 5.5, 0.8, 2.4, -1.95);
      const glass = ghost(board(door, 10.2, 12.4, 0.3, 0.12, M('#E9F8FF', { alpha: 0.3, shadow: false }), -5.2, 6.4, 0));
      glass.receiveShadow = false;
      const frame = K.roundRect(10.6, 12.8, 0.4);
      frame.holes.push(K.roundRect(9.6, 11.8, 0.3));
      mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.36, bevelEnabled: false }), M(C.white), -5.3, 6.4, -0.18, door);
      // The you-worker brings the missing bag.
      ladder(w, 7.4, 3.5, y, 4.1, 0, 0.16);
      worker(w, 'you', 3.5, y + 4.6, 3.75, { arms: 'front', turn: Math.PI });
      bag(w, { s: 0.34, tag: 'B', x: 3.4, y: y + 6.8, z: 2.6 });
      calendar(w, 35, C.pink, { post: 1.5, x: -6.9, y, z: 3, ry: 0.35 });
      worker(w, 0, -3.6, y, 4.2, { turn: 0.2, arms: 'up' });
    },
  },
  6: {
    sky: '#FFC79E', view: [[0, 4.4, 0], 0, 30, 20.5],
    title: 'Trombosit nggak tahan dingin', line: 'Begitu keluar dari kulkas, umurnya di tubuh pasien jadi pendek.', data: 'umur di tubuh: dingin 2–4 hari, suhu ruang 7–9 hari',
    calls: [['tukang tambal luka', [-4.9, 4.1, -2.6], [0, 0.62]]],
    build(w) {
      const cold = mesh(new THREE.PlaneGeometry(200, 400).rotateX(-Math.PI / 2), M('#BFEBFF'), 100, 0.02, 0, w);
      ghost(cold);
      slab(w, 9, 14, 1.6, 0.9, M(C.peach), -4.9, 0, 0);
      slab(w, 9, 14, 1.6, 0.9, M(C.sky), 4.9, 0, 0);
      const y = 0.9;
      // A torn vessel wall, patched by healthy platelets.
      const wall = K.roundRect(8, 7.4, 0.8);
      wall.holes.push(new THREE.Path().absellipse(0, 0.3, 2.25, 1.9, 0, Math.PI * 2));
      mesh(new THREE.ExtrudeGeometry(wall, { depth: 1.2, bevelEnabled: false, curveSegments: 20 }), M(C.pink), -4.9, y + 3.7, -4.2, w);
      for (const [dx, dy] of [[-1.3, 0.7], [0, 1.2], [1.3, 0.7], [-1.4, -0.4], [0.1, 0.1], [1.4, -0.4], [-0.6, -1], [0.7, -1]]) {
        const p = platelet(w, 0.98, -4.9 + dx, y + 4 + dy, -3.2 + Math.abs(dx) * -0.1);
        p.rotation.x = Math.PI / 2 - 0.15;
      }
      sign(w, [['22 °C', 1.5]], { w: 5, h: 2.4, bg: C.yellow, post: 1.1, x: -4.9, y: y + 7.3, z: -3.6 });
      for (const [x, z, r] of [[-7.4, 3.2, 1.35], [-4.6, 4.9, 1.45], [-2.2, 2.6, 1.2]]) platelet(w, r, x, y + r * 0.42, z);
      worker(w, 'you', -4.9, y, 1.9, { arms: 'up', turn: 0.1 });
      // The same cells in the cold: balled up, spiky, in the snow.
      for (const [x, z, r] of [[2, 5.8, 1.5], [6.6, 6, 1.9], [8.2, 1.2, 1.6], [1.8, -3.8, 1.5], [7.8, -4.8, 1.9]]) ball(w, r, M(C.white), x, y, z, 0.5);
      for (const [x, z, r] of [[3.1, 2.6, 1.7], [6.4, 3.8, 1.6], [7, -0.3, 1.5], [3.2, -1.7, 1.45]]) platelet(w, r, x, y + r * 0.95, z, true);
      worker(w, 2, 5, y, 0.9, { arms: 'down', turn: -0.1 });
      sign(w, [['4 °C', 1.5]], { w: 5, h: 2.4, bg: C.cobalt, fg: C.white, post: 3.6, x: 5.6, y, z: -4.6 });
      for (const [dx, len] of [[-1.9, 1.2], [-1, 0.7], [-0.1, 1.4], [0.9, 0.8], [1.8, 1.1]]) mesh(new THREE.ConeGeometry(0.26, len, 12).rotateX(Math.PI).translate(0, -len / 2, 0), M(C.white), 5.6 + dx, y + 3.62, -4.55, w);
    },
  },
  7: {
    sky: '#9DB8FF', view: [[0.2, 6.3, 0.6], 14, 24, 22.4],
    title: 'Sentrifugasi', line: 'Yang berat turun, yang ringan naik.', data: 'atas: plasma + trombosit · bawah: sel darah merah',
    calls: [['ringan', [6.4, 5.7, 5.3]], ['berat', [6.4, 2.7, 5.3]]],
    build(w) {
      slab(w, 20, 14, 2.6, 0.9, M(C.lilac));
      const y = 0.9;
      const ride = group(w, -2.2, y, -1.6);
      cyl(ride, 4.6, 5, 1, M(C.mint));
      cyl(ride, 3.4, 3.6, 0.6, M(C.white), 0, 1);
      cyl(ride, 0.6, 0.6, 9, M(C.white), 0, 1.6);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const hex = i % 2 ? C.white : C.pink;
        mesh(new THREE.CylinderGeometry(0.5, 5.2, 2.2, 3, 1, false, a, Math.PI / 8), M(hex), 0, 11.6, 0, ride);
        mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.7, 3, 1, false, a, Math.PI / 8), M(hex), 0, 10.2, 0, ride);
      }
      ball(ride, 0.75, M(C.yellow), 0, 13.2, 0);
      const spun = [[0.46, C.blood], [0.54, C.plasma]];
      for (let i = 0; i < 6; i += 1) {
        const arm = group(ride, 0, 9.9, 0, (i / 6) * Math.PI * 2 + 0.28);
        const swing = group(arm, 0, 0, 4.6);
        swing.rotation.x = -0.82;
        for (const s of [-0.75, 0.75]) bar(swing, [s, 0, 0], [s, -2.7, 0], 0.07, M(INK));
        bag(swing, { s: 0.42, y: -5.8, tag: '', layers: spun, ports: false });
      }
      for (const [a, r] of [[0.5, 8.4], [2.6, 8.4], [4.7, 8.4]]) ghost(mesh(new THREE.TorusGeometry(r, 0.13, 8, 40, 1).rotateX(Math.PI / 2).rotateY(a), M(C.white, { shadow: false }), 0, 5.6, 0, ride));
      bag(w, { s: 0.98, x: 6.3, y, z: 4.4, ry: 0.15, tag: '', layers: spun });
      const box = group(w, -7.6, y, 4.4, 0.4);
      slab(box, 2, 1.5, 0.2, 2.1, M(C.cobalt));
      bar(box, [0, 2, 0], [0.5, 3.5, 0.1], 0.13, M(C.steel));
      ball(box, 0.36, M(C.yellow), 0.5, 3.6, 0.1);
      worker(w, 'you', -5.4, y, 5, { arms: 'front', turn: -1.6 });
      worker(w, 1, 1, y, 5.4, { arms: 'up', turn: 0.2 });
    },
  },
  8: {
    sky: '#FFD9A8', view: [[0, 7, 0], 20, 18, 19.5],
    title: 'Suhu ruang, digoyang terus', line: 'Trombositnya kamu pisahin. Tahannya cuma lima hari.', data: '20–24 °C · maksimal 5 hari',
    build(w) {
      slab(w, 18, 11.5, 2.4, 0.9, M(C.mint));
      const y = 0.9;
      const r = group(w, 0.4, y, -0.8);
      slab(r, 11.4, 6, 0.6, 1, M(C.pink));
      for (const [x, z] of [[-5.2, -2.5], [5.2, -2.5], [-5.2, 2.5], [5.2, 2.5]]) cyl(r, 0.26, 0.26, 10.6, M(C.white), x, 1, z, 16);
      slab(r, 11.4, 6, 0.6, 0.6, M(C.pink), 0, 11.4, 0);
      for (let row = 0; row < 3; row += 1) {
        const tray = group(r, row % 2 ? -1.15 : 1.15, 2 + row * 3.1, 0);
        slab(tray, 10.4, 5.2, 0.4, 0.4, M(C.cobalt));
        for (let i = 0; i < 3; i += 1) {
          const flat = group(tray, -3.3 + i * 3.3, 0.4, -2.3); // ports to the front
          flat.rotation.set(-Math.PI / 2, 0, Math.PI);
          bag(flat, { s: 0.58, tag: 'AOB'[(i + row) % 3], tagTurn: Math.PI, z: 0.42, layers: [[1, C.platelet, { shadow: false }]] });
        }
        for (const s of [-1, 1]) {
          const a = new THREE.Shape().moveTo(0, 0.6).lineTo(s * 1.05, 0).lineTo(0, -0.6).lineTo(0, 0.6);
          mesh(new THREE.ExtrudeGeometry(a, { depth: 0.25, bevelEnabled: false }), M(C.white), s * 7 + (row % 2 ? -0.3 : 0.3), 2.5 + row * 3.1, 2.5, r);
        }
      }
      sign(w, [['22 °C', 1.4]], { w: 5.2, h: 2.2, bg: C.yellow, post: 0, x: 0.4, y: y + 12.3, z: 0.6 });
      calendar(w, 5, C.lilac, { post: 0.8, x: 6.6, y, z: 4.4, ry: -0.05 });
      worker(w, 'you', -3.4, y, 4.3, { arms: 'up', turn: 0.2 });
      worker(w, 2, -0.6, y, 4.5, { arms: 'out', turn: 0.35 });
    },
  },
  9: {
    sky: '#7FE8C2', view: [[0, 3.4, -0.4], 0, 38, 20],
    title: 'Uji silang serasi', line: 'Kalau nggak ribut, baru boleh masuk.', data: 'ilustrasi disederhanakan',
    build(w) {
      slab(w, 18.4, 12.4, 1.4, 0.9, M(C.white), 0, 0, 0.6);
      const y = 0.9;
      for (const [x, hex] of [[-4.5, C.blood], [4.5, '#FFC2C9']]) {
        mesh(new THREE.TorusGeometry(3.45, 0.22, 12, 72).rotateX(Math.PI / 2), M(C.sky), x, y + 0.1, 1.2, w);
        cyl(w, 3.3, 3.3, 0.24, M(hex), x, y, 1.2, 72);
      }
      const clumps = [[0, 0, 0.95], [1.5, 0.5, 0.7], [-1.4, 0.7, 0.8], [0.5, 1.8, 0.72], [-0.9, -1.6, 0.75], [1.3, -1.4, 0.8], [2.4, -0.4, 0.45], [-2.4, -0.4, 0.5], [-1, 2.2, 0.45], [2, 1.7, 0.42], [0.2, -2.5, 0.42]];
      for (const [dx, dz, r] of clumps) {
        ball(w, r, M(C.bloodDark), 4.5 + dx, y + 0.24, 1.2 + dz, 0.55);
        ball(w, r * 0.7, M(C.blood), 4.5 + dx + r * 0.6, y + 0.24, 1.2 + dz + r * 0.35, 0.5);
      }
      for (const [x, z, r] of [[-5.9, -0.3, 0.5], [-5, -0.75, 0.26]]) ghost(mesh(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), M(C.white, { shadow: false }), x, y + 0.26, z, w));
      // Two samples, one dropper over each ring.
      for (const [x, hex, text, bg] of [[-1.7, C.blood, 'DONOR', C.pink], [1.7, C.plasma, 'PASIEN', C.yellow]]) {
        cyl(w, 1.1, 1.1, 3.4, M(hex), x, y, -4, 32);
        cyl(w, 1.2, 1.2, 0.7, M(C.white), x, y + 3.4, -4, 32);
        board(w, 2, 1.1, 0.15, 0.2, M(bg), x, y + 1.7, -2.9);
        label(w, [[text, 0.5]], bg, INK, 1.85, 0.9, x, y + 1.7, -2.78);
      }
      for (const x of [-4.5, 4.5]) {
        const d = group(w, x, y + 3.1, 0.4);
        d.rotation.z = x < 0 ? 0.16 : -0.16;
        cyl(d, 0.42, 0.12, 2.9, M('#E9F8FF'), 0, 0, 0, 20);
        cyl(d, 0.3, 0.16, 1.2, M(C.blood), 0, 0.05, 0.16, 20);
        ball(d, 0.85, M(C.cobalt), 0, 3.6, 0, 1.25);
        ball(w, 0.26, M(C.blood), x, y + 2.2, 0.5, 1.4);
      }
      const mark = (x, hex, pts) => {
        const g = group(w, x, y, -4.2);
        cyl(g, 0.16, 0.16, 5.4, M(C.steel), 0, 0, -0.1, 12);
        mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.4, 48).rotateX(Math.PI / 2), M(hex), 0, 6.6, 0, g);
        for (const line of pts) for (let i = 1; i < line.length; i += 1) ghost(bar(g, [...line[i - 1], 0.25], [...line[i], 0.25], 0.17, M(C.white, { shadow: false })));
      };
      mark(-6.7, C.green, [[[-0.75, 6.6], [-0.2, 6], [0.8, 7.25]]]);
      mark(6.7, INK, [[[-0.6, 6], [0.6, 7.2]], [[-0.6, 7.2], [0.6, 6]]]);
      worker(w, 'you', -7, y, 5.6, { arms: 'up', turn: 0.3 });
      worker(w, 0, 7.4, y, 5.4, { arms: 'out', turn: -0.4 });
    },
  },
  10: {
    sky: '#8ADBFF', view: [[0, 3.4, 1.2], 0, 36, 21],
    title: 'Golongan darahmu apa?', line: 'Sekantong darahmu bisa nolong lebih dari satu orang.', data: 'sel darah merah · plasma · trombosit',
    build(w) {
      slab(w, 19.6, 19, 3, 0.9, M('#8DE9A9'), 0, 0, 1);
      const y = 0.9;
      // The donor on a reclining chair, the bag on its rocker.
      const chair = group(w, -4.2, y, -5.2, 0.2);
      slab(chair, 3, 1.9, 0.4, 1.5, M(C.white));
      const lounge = group(chair, 0, 1.7, 0);
      lounge.rotation.z = -0.36;
      slab(lounge, 6.4, 2.9, 0.7, 0.7, M(C.cobalt), 0, 0, 0);
      const donor = worker(lounge, 'you', 0, 0, 0, { arms: 'down', s: 1.8 });
      donor.g.rotation.set(0, 0, Math.PI / 2);
      donor.g.position.set(2, 1.25, 0);
      donor.arms[1].rotation.set(-0.95, 0, 0);
      donor.g.updateWorldMatrix(true, true);
      const vein = donor.arms[1].localToWorld(new THREE.Vector3(0, -0.3, 0.05));
      const rock = group(w, 3.4, y, -4.6);
      cyl(rock, 1.5, 1.8, 1.4, M(C.lilac));
      const deck = group(rock, 0, 1.75, 0);
      deck.rotation.z = -0.16;
      slab(deck, 6.6, 4.4, 0.6, 0.4, M(C.yellow));
      const bed = group(deck, 2.6, 0.4, 0);
      bed.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'XYZ');
      bag(bed, { s: 0.72, tag: '', z: 0.54 });
      tube(w, [[vein.x, vein.y, vein.z], [vein.x + 0.7, y + 0.8, vein.z + 0.7], [-0.9, y + 0.3, -2.7], [-0.1, y + 1.4, -3.8], [0.55, y + 3.1, -4.6]], 0.16, M(C.blood));
      // One bag, three patients.
      const kinds = [[C.blood, C.pink], [C.plasma, C.mint], [C.platelet, C.lilac]];
      kinds.forEach(([hex, cover], i) => {
        const x = (i - 1) * 6.1;
        tube(w, [[3.2, y + 0.02, -2.4], [x * 0.35 + 1.6, y + 0.02, -0.7], [x, y + 0.02, 1.4], [x, y + 0.02, 3.2]], 0.3, M(hex, { shadow: false })).castShadow = false;
        const b = group(w, x, y, 6.2);
        slab(b, 3.6, 5.4, 0.5, 0.9, M(C.white), 0, 0.5, 0);
        slab(b, 3.7, 3.4, 0.4, 0.5, M(cover), 0, 1.35, 1.05);
        slab(b, 2.4, 1.2, 0.4, 0.4, M(C.film), 0, 1.4, -1.8);
        ball(b, 0.62, M(['#8A5A3C', '#FFD9B8', '#C98F66'][i]), 0, 2.15, -1.5);
        cyl(b, 0.1, 0.1, 6, M(C.steel), 1.9, 0, -2.6, 10);
        bar(b, [1.9, 6, -2.6], [0.9, 6, -2.6], 0.1, M(C.steel));
        bag(b, { s: 0.4, x: 0.9, y: 2.9, z: -2.5, tag: '', layers: [[1, hex]] });
      });
      ['A', 'B', 'AB', 'O'].forEach((t, i) => sign(w, [[t, 1.7]], { w: 2.9, h: 2.5, bg: [C.pink, C.yellow, C.lilac, C.white][i], post: 5.6, x: -6.4 + i * 4.25, y, z: -7.7 }));
    },
  },
};

/** Splits text into lines no wider than `max`. */
function wrap(text, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (g2.measureText(next).width > max && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function type({ title, line, data }) {
  g2.textAlign = 'center';
  g2.textBaseline = 'alphabetic';
  const x = FRAME.cx, y = FRAME.cy + FRAME.hh + 46;
  g2.fillStyle = C.yellow;
  g2.beginPath();
  g2.arc(x - 44, y, 10, 0, 7);
  g2.fill();
  g2.fillStyle = C.pink;
  g2.beginPath();
  g2.moveTo(x - 12, y + 9);
  g2.lineTo(x, y - 12);
  g2.lineTo(x + 12, y + 9);
  g2.fill();
  g2.strokeStyle = C.cobalt;
  g2.lineWidth = 4.5;
  g2.lineCap = g2.lineJoin = 'round';
  g2.beginPath();
  g2.moveTo(x + 30, y + 2);
  g2.lineTo(x + 38, y - 7);
  g2.lineTo(x + 47, y + 7);
  g2.lineTo(x + 56, y - 2);
  g2.stroke();
  g2.fillStyle = INK;
  g2.font = '800 62px IT';
  g2.fillText(title, x, y + 82);
  g2.fillStyle = '#55516F';
  g2.font = '500 38px IT';
  const count = wrap(line, 880).length;
  let max = 880;
  while (wrap(line, max - 10).length === count) max -= 10; // even line lengths, no lone last word
  const lines = wrap(line, max);
  lines.forEach((text, i) => g2.fillText(text, x, y + 142 + i * 48));
  g2.fillStyle = '#77738F';
  g2.font = '500 25px PM';
  g2.fillText(data, x, y + 142 + lines.length * 48 + 4);
}

/** A pill label at `at`; with an offset, it is joined to the point by a line. */
function callout(text, at, [dx, dy] = [0, 0]) {
  const p = new THREE.Vector3(...at).project(dio.cam);
  const x = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * H;
  g2.font = '600 32px IT';
  const w = g2.measureText(text).width + 48, h = 58;
  const cx = Math.min(Math.max(x + dx * 130, FRAME.cx - FRAME.hw + w / 2 + 34), FRAME.cx + FRAME.hw - w / 2 - 34), cy = y + dy * 120;
  g2.strokeStyle = g2.fillStyle = INK;
  g2.lineWidth = 4;
  g2.beginPath();
  g2.moveTo(x, y);
  g2.lineTo(cx, cy);
  g2.stroke();
  g2.beginPath();
  g2.arc(x, y, 9, 0, 7);
  g2.fill();
  g2.fillStyle = C.white;
  g2.beginPath();
  g2.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
  g2.fill();
  g2.stroke();
  g2.fillStyle = INK;
  g2.textAlign = 'center';
  g2.textBaseline = 'middle';
  g2.fillText(text, cx, cy + 2);
}

let world;
window.render = (t) => {
  const scene = scenes[Math.round(t)];
  if (!scene) throw new Error(`no still ${t}`);
  world?.traverse((o) => o.geometry?.dispose());
  world?.removeFromParent();
  world = group(dio.scene);
  dio.scene.background = new THREE.Color(scene.sky);
  ground(world, scene.sky);
  scene.build(world);
  aim(...scene.view);
  g2.fillStyle = PAPER;
  g2.fillRect(0, 0, W, H);
  dio.render(0, 0);
  for (const call of scene.calls ?? []) callout(...call);
  type(scene);
};
Promise.all(['500 38px IT', '600 32px IT', '800 62px IT', '500 25px PM'].map((f) => document.fonts.load(f))).then(() => { window.READY = true; });
