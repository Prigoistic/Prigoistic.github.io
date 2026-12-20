// Draw all nine editorial miniatures at twice the 800 × 450 design size.
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname, '../assets/covers/prints');
fs.mkdirSync(output, {recursive: true});

globalThis.Path2D = Path2D;
const { illustrations } = require('../assets/illustrations.js');
let seed, g;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const between = (a,b) => a+(b-a)*rand();
// A small, spatially correlated offset gives the strokes a fibrous edge.
// The same paper grain also breaks up large solid shapes at thumbnail scale.
function printTexture() {
  const w=1600,h=900;
  const frame=g.getImageData(0,0,w,h), pixels=frame.data;
  const original=pixels.slice();
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const i=(y*w+x)*4;
    const dx=Math.round(between(-1.5,1.5)+Math.sin(y*.34+x*.025)*.65);
    const dy=Math.round(between(-1.5,1.5)+Math.sin(x*.29-y*.02)*.7);
    const j = x<3||x>=w-3||y<3||y>=h-3 ? i : i+4*(w*dy+dx);
    const dust=rand()**11*.34;
    const grain=between(-5,5);
    for(let c=0;c<3;c++) {
      const pigment=.25*original[i+c]+.75*original[j+c];
      pixels[i+c]=pigment+(250-pigment)*dust+grain;
    }
  }
  g.putImageData(frame,0,0);
}

for (const [key,draw] of illustrations) {
  seed=1976;
  const canvas=createCanvas(1600,900);
  g=canvas.getContext('2d');
  g.scale(2,2);
  draw(g);
  g.resetTransform();
  printTexture();
  fs.writeFileSync(path.join(output,key+'.jpg'),canvas.toBuffer('image/jpeg',79));
  const tile = createCanvas(800,450);
  tile.getContext('2d').drawImage(canvas,0,0,800,450);
  fs.writeFileSync(path.join(output,key+'.webp'),tile.toBuffer('image/webp',85));
}
