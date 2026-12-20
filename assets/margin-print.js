(() => {
  const canvas = document.querySelector('.margin-print');
  const ctx = canvas.getContext('2d');
  const ink = '#302c26';
  const palette = ['#ed6138', '#f4c73f', '#e9a4a0', '#77a38b', '#80a8c5', ink];

  function draw(width, height) {
    const scale = Math.min(3, 8192 / height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    ctx.strokeStyle = ink;
    ctx.lineWidth = .75;

    let seed = 321;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    const pick = array => array[Math.floor(random() * array.length)];
    const lanes = Math.max(3, Math.round(width / 10));
    const unit = width / lanes;

    function block(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }

    // Larger colour fields change position and scale along the sheet.
    const fields = [
      [.62, .24, 4, 4], [.18, .16, 6, 3], [.8, .12, 11, 2],
      [.34, .31, 7, 0], [.06, .37, 3, 5], [.53, .14, 5, 1],
      [.24, .26, 4, 4], [.67, .21, 7, 3], [.12, .16, 9, 0]
    ];
    let i = 0;
    for (let y = 34; y < height; y += unit * (9 + random() * 13)) {
      const [left, size, length, color] = fields[i++ % fields.length];
      block(left * width, y, size * width, length * unit, palette[color]);
    }

    for (let col = 0; col < lanes; col++) {
      const centre = (col + .5) * unit;
      let y = random() * 42 + 1;
      while (y < height - 10) {
        const dense = Math.sin(y / 70 + col * .18) > 0;
        const length = pick(dense ? [2, 2, 3, 4, 8, 18] : [2, 3, 7, 13, 21, 30]);
        const h = Math.min(length * unit * (.66 + random() * .4), height - y - 1);
        const w = unit * (.5 + random() * .24);
        const cap = Math.min(w, h / 2);
        const color = pick(palette);
        ctx.save();
        ctx.translate(centre, y);
        ctx.rotate((random() - .5) * .045);
        block(-w / 2, 0, w, cap, color);
        block(-w / 2, h - cap, w, cap, random() < .7 ? color : pick(palette));
        ctx.beginPath();
        for (const x of [-w / 2, w / 2]) {
          ctx.moveTo(x, cap);
          ctx.lineTo(x + random() * .6 - .3, h / 2);
          ctx.lineTo(x, h - cap);
        }
        ctx.stroke();
        ctx.restore();
        y += h + unit * (1 + random() * (dense ? 5 : 13));
      }
    }
  }

  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width && height) draw(width, height);
  }).observe(canvas);
})();
