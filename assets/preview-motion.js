import { illustrations } from './illustrations.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.createElement('canvas');
canvas.width = 800;
canvas.height = 450;
canvas.setAttribute('aria-hidden', 'true');
const ctx = canvas.getContext('2d');
let frame;

function stop() {
  cancelAnimationFrame(frame);
  canvas.remove();
}

function play(wrapper, draw) {
  stop();
  if (reduced.matches || !ctx) return;
  const start = performance.now();
  let last = -Infinity;
  function tick(now) {
    const t = Math.max(0, now-start)/1000;
    if (t >= 3.2) return stop();
    if (now-last >= 32) {
      draw(ctx,t);
      canvas.style.opacity = Math.min(1,t*7,(3.2-t)*3);
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }
  canvas.style.opacity = 0;
  wrapper.append(canvas);
  frame = requestAnimationFrame(tick);
}

for (const image of document.querySelectorAll('.stories img, .post-card img')) {
  const draw = illustrations.get(image.src.split('/').pop().split('.')[0]);
  if (!draw) continue;
  const link = image.closest('a');
  const wrapper = document.createElement('span');
  wrapper.className = 'print-frame';
  image.replaceWith(wrapper);
  wrapper.append(image);
  link.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') play(wrapper,draw);
  });
  link.addEventListener('focus', () => {
    if (link.matches(':focus-visible')) play(wrapper,draw);
  });
  for (const event of ['pointerleave','blur']) link.addEventListener(event, () => {
    if (wrapper.contains(canvas)) stop();
  });
}
reduced.addEventListener('change', stop);
document.addEventListener('visibilitychange', stop);
