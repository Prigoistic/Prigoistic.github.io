// A stepped contour print. Each sample can carry solid ink, a halftone dot, or both.
function contour(x, y, t) {
  const u = x + .46 * Math.sin(y * 1.5 + t) + .25 * Math.cos(x + y - t);
  const v = y + .56 * Math.sin(x * 1.25 - t) + .32 * Math.cos(u * 2 + t);
  return Math.sin(1.8 * u + .6 * v + t) + Math.cos(2.3 * v - t)
    + .64 * Math.sin(2.8 * u - 1.7 * v) + .3 * Math.cos(4 * v + 1.3 * u + t);
}

function draw(ctx, seconds) {
  const { width, height } = ctx.canvas;
  const cell = Math.max(1, Math.round(width / 66));
  const dot = Math.max(1, Math.round(cell * .36));
  const inset = Math.floor((cell - dot) / 2);
  ctx.clearRect(0, 0, width, height);
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      const value = contour(x / cell / 8, y / cell / 8, seconds * .25);
      const band = Math.floor(2 * value + 16) % 4;
      if (band < 2) {
        ctx.fillStyle = '#8a20ff';
        ctx.fillRect(x, y, cell, cell);
      }
      if (band === 1 || (band === 2 && value < 0)) {
        ctx.fillStyle = '#160e20';
        ctx.fillRect(x + inset, y + inset, dot, dot);
      }
    }
  }
}

const print = document.querySelector('.mobile-print');
const art = print.querySelector('canvas').getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false;
let frame;
let elapsed = 0;
let last;

function tick(now) {
  if (now - last >= 1000 / 16) {
    elapsed += (now - last) / 1000;
    last = now;
    draw(art, elapsed);
  }
  frame = requestAnimationFrame(tick);
}

function update() {
  cancelAnimationFrame(frame);
  print.disabled = reduced.matches;
  if (!visible || document.hidden || reduced.matches || print.getAttribute('aria-pressed') === 'true') return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

if (art) {
  document.body.classList.add('has-print');
  const sizing = new ResizeObserver(([{contentRect}]) => {
    if (!contentRect.width || !contentRect.height) return;
    const scale = Math.min(3, devicePixelRatio);
    art.canvas.width = Math.round(contentRect.width * scale);
    art.canvas.height = Math.round(contentRect.height * scale);
    draw(art, elapsed);
  });
  sizing.observe(art.canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(print);
  print.addEventListener('click', () => {
    print.setAttribute('aria-pressed', String(print.getAttribute('aria-pressed') !== 'true'));
    update();
  });
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
}
