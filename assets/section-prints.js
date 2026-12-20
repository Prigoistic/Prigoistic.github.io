// Each print uses a 210-unit-wide plate. Narrow margins show a detail of it.
(() => {
  const canvas = document.querySelector('[data-print]');
  const ctx = canvas.getContext('2d');
  const ink = '#282a32', paper = '#faf9f5', blue = '#789fbc', green = '#669881';
  const red = '#ec5b32', yellow = '#f6c73d', pink = '#eca4a0', navy = '#32447a';
  const colors = [red, blue, yellow, green, pink, navy];
  const tau = 2 * Math.PI;
  let seed;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function path(points, fill, stroke = ink, weight = .85) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  function dot(x, y, r, fill, stroke = ink) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = .9;
    ctx.stroke();
  }

  // Staggered banks of traces, solder pads and integrated circuits.
  function projects(height) {
    for (let bank = 0; bank < 3; bank++) {
      for (let lane = 0; lane < 7; lane++) {
        const x = 8 + bank * 70 + lane * 8;
        let y = 6 + random() * 55;
        while (y < height) {
          const turn = 20 + 96 * random();
          const drift = (random() < .5 ? -1 : 1) * (x < 30 || x > 180 ? 8 : 24);
          const end = y + turn + 60 + random() * 130;
          const tone = colors[Math.floor(random() * colors.length)];
          const route = [[x,y],[x,y+turn],[x+drift,y+turn+Math.abs(drift)],[x+drift,end]];
          path(route, null, lane === 2 ? tone : ink, lane === 2 ? 3 : .85);
          dot(x,y,3.4,tone);
          dot(x+drift,end,3.4,paper);
          y = end + 10 + random() * 45;
        }
      }
    }
    for (let i = 0, y = 58; y < height; i++, y += 112 + random() * 110) {
      const x = [86, 148, 19, 84, 29, 143][i % 6];
      const pins = 5 + i % 4;
      for (let j = 0; j < pins; j++) {
        const top = y + j * 8;
        path([[x-9,top],[x+52,top],[x+52,top+4],[x-9,top+4]], paper);
      }
      const bottom = y + pins * 8 + 1;
      path([[x,y-5],[x+43,y-5],[x+43,bottom],[x,bottom]],colors[i % 6]);
      dot(x+7,y+3,2.8,paper);
      for (let j = 0; j < 4; j++) path([[x+18+5*j,y+9],[x+18+5*j,bottom-6]], null, ink, .7);
    }
  }

  // Routes pass through a sequence of interchange stations.
  function experience(height) {
    const routes = [navy, blue, green, yellow, red, pink];
    let lanes = [0,1,2,3,4,5];
    const x = lane => 23 + 32 * lane;
    for (let y = 0; y < height; y += 193) {
      const next = lanes.slice();
      const start = Math.floor(random()*3);
      next.splice(start, 4, ...lanes.slice(start,start+4).reverse());
      for (let i = 0; i < lanes.length; i++) {
        const a = x(lanes[i]), b = x(next[i]);
        ctx.beginPath();
        ctx.moveTo(a,y);
        ctx.lineTo(a,y+30);
        ctx.bezierCurveTo(a,y+95,b,y+96,b,y+156);
        ctx.lineTo(b,y+193);
        for (const [color, width] of [[paper,14],[ink,10],[routes[i],8]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.stroke();
        }
        if (random() < .6) dot(a,y+17,6.5,paper);
        if (a === b) for (let t = 0; t < 4; t++) dot(a,y+52+t*28,2.2,ink);
      }
      const stop = x(start+1);
      ctx.beginPath();
      ctx.roundRect(stop-9,y+158,50,18,10);
      ctx.fillStyle = paper;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      for (const a of [stop,stop+32]) dot(a,y+167,4,ink);
      lanes = next;
    }
  }

  // Nested contours around two offset foci, like a section of an energy landscape.
  function research(height) {
    for (let i = 0, y = 126; y < height+120; i++, y += 256) {
      ctx.save();
      ctx.translate(105,y);
      ctx.rotate((i%2 ? -1 : 1)*(.25 + random()*.29));
      const skew = random()*2;
      for (let n = 24; n > 0; n--) {
        const points = [];
        for (let k = 0; k <= 120; k++) {
          const a = k*tau/120;
          const r = n * (1 + .16*Math.cos((3+i%2)*a + skew + n*.045) + .065*Math.sin(5*a - n*.05));
          points.push([r*3.33*Math.cos(a), r*4.65*Math.sin(a) + (24-n)*1.6]);
        }
        const fill = n === 8 ? colors[(i*2)%6] : n === 17 ? colors[(i*2+1)%6] : null;
        path(points, fill, ink, n%6 ? .78 : 1.35);
      }
      dot(0,38,3.5,ink);
      dot(0,-51,7,paper);
      path([[-13,-51],[13,-51]]);
      path([[0,-64],[0,-38]]);
      ctx.restore();
    }
  }

  // Letterpress punctuation and alternating crosshatched paper cutouts.
  function blog(height) {
    const glyphs = ['“','&','?','¶','*','”'];
    for (let i = 0, y = 90; y < height+90; i++, y += 167) {
      ctx.save();
      ctx.translate(i%2 ? 119 : 89, y);
      ctx.rotate((random()-.5)*.55);
      ctx.beginPath();
      for (let j = 0; j < 200; j++) {
        const a = j*tau/200;
        const r = 78 + (i%2 ? 6 : 13)*Math.sin(a*(i%3+5));
        ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      ctx.closePath();
      ctx.fillStyle = colors[[0,2,3,4,1,5][i%6]];
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let x = -130; x < 115; x += 6) path([[x,-90],[x+45,90]],null, i%2 ? ink : paper,.85);
      ctx.restore();
      ctx.fillStyle = i%2 ? paper : ink;
      ctx.font = 'bold 147px Georgia, serif';
      const glyph = glyphs[i%6];
      const box = ctx.measureText(glyph);
      ctx.fillText(glyph,-box.width/2,(box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2);
      ctx.restore();
    }
  }

  function envelope() {
    path([[-86,-55],[86,-55],[86,55],[-86,55]],paper);
    for (let x = -85; x < 78; x += 20) {
      const tint = (x+85)%40 ? navy : red;
      for (const top of [-54,46]) {
        path([[x,top+8],[x+5,top],[x+14,top],[x+9,top+8]],tint,tint);
      }
    }
    path([[-85,45],[0,-17],[85,45]],paper);
    path([[-85,-45],[85,-45],[0,19]],red);
  }

  function stamp() {
    ctx.setLineDash([3,4]);
    ctx.strokeStyle = navy;
    ctx.lineWidth = 2;
    ctx.strokeRect(-58,-73,116,146);
    ctx.setLineDash([]);
    path([[-51,-66],[51,-66],[51,66],[-51,66]],blue);
    dot(12,-26,24,yellow);
    for (let y = 0; y < 16; y++) {
      const wave = [];
      for (let x = -51; x <= 51; x++) wave.push([x, 4 + y*3 + 11*Math.sin(x/19 + y*.13)]);
      path(wave,null,navy,1.1);
    }
    ctx.fillStyle = ink;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('PG',-45,61);
  }

  function plane() {
    ctx.setLineDash([5,5]);
    ctx.beginPath();
    ctx.moveTo(-100,68);
    ctx.bezierCurveTo(60,125,53,-2,-12,45);
    ctx.bezierCurveTo(-55,78,12,73,7,9);
    ctx.strokeStyle = navy;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
    path([[-94,-7],[84,-72],[-25,23]],yellow);
    path([[-25,23],[84,-72],[-24,62]],green);
    path([[-24,62],[-9,20],[18,32]],navy);
    path([[-9,20],[84,-72],[47,57]],pink);
  }

  function postmark() {
    for (let j = 0; j < 6; j++) {
      const wave = [];
      for (let x = -20; x < 105; x++) wave.push([x,-24+j*10+5*Math.sin(x/11)]);
      path(wave,null,navy,1.4);
    }
    dot(-44,0,49,paper,navy);
    dot(-44,0,42,paper,navy);
    ctx.fillStyle = navy;
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('@',-70,15);
  }

  function contact(height) {
    const stationery = [envelope, stamp, plane, postmark];
    const step = height/stationery.length;
    stationery.forEach((draw, i) => {
      ctx.save();
      ctx.translate(105, step*(i+.5));
      ctx.rotate(i%2 ? .14 : -.12);
      const size = Math.min(1,step/190);
      ctx.scale(size,size);
      draw();
      ctx.restore();
    });
  }

  const print = {projects, experience, research, blog, contact}[canvas.dataset.print];
  new ResizeObserver(([entry]) => {
    const {width, height} = entry.contentRect;
    if (!width || !height) return;
    const scale = Math.min(3, 8192 / height);
    const minimum = print === contact ? 0 : print === blog ? .26 : .42;
    const unit = Math.max(width / 210, minimum);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    ctx.translate((width - 210*unit)/2, 0);
    ctx.scale(unit, unit);
    seed = 163;
    print(height / unit);
  }).observe(canvas);
})();
