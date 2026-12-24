// Little drawings that stand for each place and thing, the same on the chart, the compass and the
// task slip. Each is drawn in a box 24 units wide with its middle at 0,0.

const line = (ctx, points, close = false) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
};

const DRAW = {
  home(ctx) {
    line(ctx, [[-9, 1], [0, -8], [9, 1]], true);
    ctx.fill();
    ctx.stroke();
    ctx.strokeRect(-6, 1, 12, 7);
  },
  candle(ctx) {
    line(ctx, [[-5, 9], [-4, -2], [-5.5, -3], [-3, -5], [3, -4], [5.5, -2], [4, 0], [5, 9]], true);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -8, 2, 3.4, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
  },
  ribs(ctx) {
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      ctx.beginPath();
      ctx.arc(x, 8, 7, Math.PI * 1.02, Math.PI * 1.62);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - 1, 8, 7, Math.PI * 1.38, Math.PI * 1.98);
      ctx.stroke();
    }
    line(ctx, [[-10, 1], [9, 1]]);
    ctx.stroke();
  },
  vesper(ctx) {
    line(ctx, [[-5, 6], [-5, -3], [0, -10], [5, -3], [5, 6]], true);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, 7);
    ctx.stroke();
    line(ctx, [[-10, 6], [-6, 8], [-2, 6], [2, 8], [6, 6], [10, 8]]);
    ctx.stroke();
  },
  eye(ctx) {
    ctx.beginPath();
    ctx.moveTo(-10, 9);
    ctx.quadraticCurveTo(-9, -11, 1, -10);
    ctx.quadraticCurveTo(9, -9, 9, 9);
    ctx.lineTo(4, 9);
    ctx.quadraticCurveTo(4, -4, 0, -4);
    ctx.quadraticCurveTo(-4, -4, -4, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  organ(ctx) {
    [[-8, 1], [-4, -4], [0, -10], [4, -6], [8, 0]].forEach(([x, top]) => {
      ctx.beginPath();
      ctx.rect(x - 2, top, 4, 9 - top);
      ctx.fill();
      ctx.stroke();
    });
  },
  lantern(ctx) {
    line(ctx, [[0, 9], [0, 0]]);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -4, 10, 6, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    for (const [x, y] of [[-5, 4], [5, 5], [-8, 1.6]]) {
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
  },
  hand(ctx) {
    line(ctx, [[-4, 10], [-5, 2], [-9, -4], [-7, -5], [-4, -1], [-4, -9], [-2, -9], [-1, -2], [0, -11], [2, -11], [2, -2], [4, -9], [6, -8], [5, -1], [9, -3], [9, -1], [5, 5], [4, 10]], true);
    ctx.fill();
    ctx.stroke();
  },
  boat(ctx) {
    line(ctx, [[-8, 4], [8, 4], [5, 8], [-5, 8]], true);
    ctx.fill();
    ctx.stroke();
    line(ctx, [[-4, 3], [1, -10], [6, 3]], true);
    ctx.fill();
    ctx.stroke();
  },
  glass(ctx) {
    line(ctx, [[0, -9], [5, -1], [0, 9], [-5, -1]], true);
    ctx.fill();
    ctx.stroke();
  },
  you(ctx) {
    line(ctx, [[0, -11], [8, 9], [0, 4.5], [-8, 9]], true);
    ctx.fill();
    ctx.stroke();
  },
  flag(ctx) {
    line(ctx, [[-4, 11], [-4, -10], [8, -6], [-4, -1]]);
    ctx.fill();
    ctx.stroke();
  },
  plume(ctx) {
    for (const x of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.quadraticCurveTo(x * 0.4, -4, x * 1.5, x ? -3 : -9);
      ctx.stroke();
    }
  },
};

/** Draw glyph `id` at x, y, `size` pixels wide. */
export function drawGlyph(ctx, id, x, y, size, { fill = '#fbeed2', ink = '#22264a', turn = 0, width = 1.7 } = {}) {
  const draw = DRAW[id];
  if (!draw) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = fill;
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  ctx.restore();
}

/** A canvas the size it is shown at, sharp on dense screens; returns its context scaled to CSS pixels. */
export function sharpCanvas(canvas, width, height) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}
