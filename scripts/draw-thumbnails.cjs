// Draw all nine editorial miniatures at twice the 800 × 450 design size.
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname, '../assets/covers/prints');
fs.mkdirSync(output, {recursive: true});

const ink = '#202220', white = '#fffaf0', red = '#ed4e28', blue = '#214ec7';
const teal = '#009e9f', gold = '#fbb918', green = '#28804a', rose = '#ef76a2';
const lime = '#acd664', lilac = '#bc99dd', sky = '#89bee2';
const palette = [teal, red, green, gold, rose, blue, lime, sky, lilac];
const tau = 2 * Math.PI;
let g, seed;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const between = (a, b) => a + (b-a)*rand();
const pick = list => list[Math.floor(rand()*list.length)];

function at(x, y, scaleX, scaleY, draw) {
  g.save();
  g.translate(x, y);
  g.scale(scaleX, scaleY);
  draw();
  g.restore();
}

function shape(commands, fill, stroke = null, weight = 2) {
  const p = new Path2D(commands);
  if (fill) { g.fillStyle = fill; g.fill(p); }
  if (stroke) { g.lineWidth = weight; g.strokeStyle = stroke; g.stroke(p); }
}

function line(points, color = ink, weight = 2.5) {
  g.strokeStyle = color;
  g.lineWidth = weight;
  g.beginPath();
  for (const [x,y] of points) g.lineTo(x,y);
  g.stroke();
}

function circle(x,y,r,fill,stroke = null,weight = 2) {
  g.beginPath();
  g.arc(x,y,r,0,tau);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = weight; g.stroke(); }
}

function rect(x,y,w,h,color) {
  g.fillStyle = color;
  g.fillRect(x,y,w,h);
}

// A bundle of tapered, individually broken wax strokes follows each line.
function crayon(x1,y1,x2,y2,color,width) {
  const len = Math.hypot(x2-x1,y2-y1);
  g.save();
  g.translate(x1,y1);
  g.rotate(Math.atan2(y2-y1,x2-x1));
  for (let i=0; i<width*4; i++) {
    const edge = between(-1,1);
    const y = edge*width/2;
    g.globalAlpha = between(.2,.68);
    const start = between(-8,12) + Math.abs(edge)*5;
    const end = len + between(-14,7) - Math.abs(edge)*4;
    line([[start,y],[len*.42,y+between(-2,2)],[end,y*.87]],color,between(.6,2.4));
  }
  g.restore();
}

function arrow(x,y,angle,len) {
  at(x,y,1,1,()=>{
    g.rotate(angle);
    line([[0,0],[len,0]],ink,3);
    line([[len-12,-6],[len,0],[len-12,6],[len-12,-6]],ink,2.7);
  });
}

function walker(x,y,s,hair = ink,facing = 1) {
  at(x,y,s*facing,s,()=>{
    shape('M-5 -44 L-13 -19 L-24 -5 L-21 -1 L-15 -2 L-17 -6 L-6 -16 L3 -36',white,ink,2.6);
    shape('M2 -43 L9 -22 L20 -4 Q29 -4 26 -1 L16 0 L2 -18 L-6 -41Z',white,ink,2.6);
    shape('M-1 -81 Q-10 -72 -10 -39 L9 -40 Q6 -71 4 -79Z',white,ink,2.6);
    shape('M-1 -72 Q-2 -62 -16 -50 M4 -71 L10 -58 L18 -56',null,ink,2.5);
    shape('M-3 -81 Q-10 -95 1 -97 Q7 -98 7 -91 L10 -87 L7 -86 L6 -81Z',white,ink,2.4);
    shape('M-7 -85 Q-16 -91 -7 -99 Q1 -106 9 -96 L5 -94 L-2 -95 L-4 -86Z',hair,hair,2);
    if (hair !== ink) shape('M-7 -97 Q-18 -92 -16 -76 Q-8 -78 -6 -90Z',hair,hair);
  });
}

function crossings() {
  crayon(-25,155,312,99,gold,23);
  crayon(38,281,450,204,blue,30);
  crayon(170,254,182,432,blue,25);
  crayon(359,67,818,177,teal,34);
  crayon(578,119,533,302,teal,28);
  crayon(371,460,703,228,rose,30);
  crayon(580,318,811,394,red,27);
  crayon(-17,343,339,411,green,25);
  walker(194,109,.78,ink);
  walker(341,211,1.02,red,-1);
  walker(661,124,.9,gold,-1);
  walker(454,387,.84,ink);
  walker(97,349,.68,ink);
  arrow(238,163,2.99,62);
  arrow(330,267,-.2,85);
  arrow(611,179,1.83,58);
  arrow(539,381,-.62,55);
  at(708,345,1,1,()=>{
    g.rotate(.29);
    shape('M-22 -27 L-28 -42 L-18 -34 L-12 -42 L-10 -29 L14 -29 Q20 -23 18 -17 L23 -2 L17 -3 L10 -13 L-6 -13 L-11 0 L-16 0 L-15 -17 L-25 -20 L-32 -27Z','#c46022',ink,2.6);
    shape('M15 -26 Q38 -40 24 -43 Q17 -43 23 -38',null,ink,3);
  });
}

// Staircases share landings but diverge to different remembered doors.
function stairs(x,y,side,n,color,door = true) {
  at(x,y,side,1,()=>{
    const w = 61, dx = 19, dy = 13;
    for(let i=0;i<n;i++) {
      const a=i*dx,b=-i*dy;
      line([[a,b],[a,b-dy],[a+dx,b-dy]],color,3.8);
      line([[a-w,b],[a-w,b-dy],[a-w+dx,b-dy]],color,3.8);
      line([[a,b],[a-w,b]],color,2.3);
      if(i%2===0) line([[a-w,b-4],[a,b-4]],color,1.4);
    }
    const a=n*dx,b=-n*dy;
    line([[a,b],[a-w,b]],color,3);
    if (door) {
      line([[a-w,b],[a-w,b-72],[a,b-72],[a,b]],color,4.1);
      line([[a-w,b],[a-17,b-9],[a-17,b-77],[a-w,b-72]],color,2.9);
      circle(a-29,b-40,3,color);
    }
    line([[a+1,b],[a+1,b+14],[0,17],[-w,17],[-w,0]],color,3);
  });
}

function landmarks() {
  crayon(74,399,724,399,'#90abbd',5);
  stairs(306,383,1,9,ink,false);
  stairs(350,266,-1,10,teal);
  stairs(548,266,1,10,red);
  stairs(206,383,-1,6,lilac);
  crayon(333,266,527,266,blue,11);
  walker(437,393,.86,red,-1);
  walker(444,259,.76,ink);
  g.setLineDash([5,9]);
  shape('M441 301 Q528 213 425 194 Q377 141 450 151 Q559 168 618 96',null,ink,2.2);
  g.setLineDash([]);
  circle(618,96,10,gold,ink);
}

function partition() {
  const nodes = [];
  for(let y=-6; y<=6; y++) for(let x=-12;x<=12;x++) {
    if ((x/12.7)**2 + (y/6.8)**2 > 1 || rand()<.12) continue;
    const px=400+x*25+between(-7,7), py=225+y*26+between(-6,6);
    const dx=px-400+(py-225)*.42;
    if(Math.abs(dx)<25) continue;
    const group=dx<0 ? [blue,sky,teal,green] : [red,gold,rose,red];
    const tone = pick(group);
    for(const [a,b] of nodes) if (Math.hypot(a-px,b-py)<39) line([[a,b],[px,py]],ink,1.15);
    nodes.push([px,py,tone]);
  }
  for(const [x,y,c] of nodes) {
    const d=pick([6,7,10,11]);
    if (rand()<.35) rect(x-d,y-d,d*2,d*2,c);
    else circle(x,y,d,c);
  }
  at(400,225,1,1,()=>{
    g.rotate(.395);
    g.setLineDash([8,9]);
    line([[0,-203],[0,24]],ink,3.2);
    g.setLineDash([]);
    for (const side of [-1,1]) at(0,0,side,1,()=>{
      shape('M-34 125 L19 -69 Q28 -103 29 -59 L-19 129 Z',white,ink,3);
      shape('M-23 122 C-24 82 -80 93 -73 144 C-65 193 -17 183 -23 122Z',white,ink,13);
    });
    circle(0,30,7,gold,ink,3);
  });
}

// Pixel blocks, long runs and checkerboard voids of a woven index.
function quilt(cols,rows,size) {
  for(let y=0;y<rows;y+=2) {
    let color=pick(palette);
    for(let x=0;x<cols;x+=2) {
      if(rand()<.22) color=pick(palette);
      const pattern=pick([15,15,15,9,6,5,10,3,0]);
      for(let bit=0;bit<4;bit++) if (pattern & (1<<bit)) {
        rect((x+bit%2)*size,(y+(bit>>1))*size,size+.25,size+.25,rand()<.12?pick(palette):color);
      }
    }
  }
}

function indexLayers() {
  for(const x of [91,400,709]) {
    g.setLineDash([5,7]);
    line([[x,x===400?25:125],[x,x===400?423:325]],ink,2);
    g.setLineDash([]);
  }
  for(let i=2;i>=0;i--) {
    g.save();
    g.transform(1,.325,-1,.325,400,26+100*i);
    rect(0,0,308,308,white);
    quilt(28,28,11);
    line([[0,0],[308,0],[308,308],[0,308],[0,0]],ink,2.7);
    g.restore();
  }
  line([[152,126],[362,90],[532,139],[471,213],[333,276],[343,350]],white,10);
  line([[152,126],[362,90],[532,139],[471,213],[333,276],[343,350]],ink,4);
  for(const [x,y] of [[152,126],[362,90],[532,139],[471,213],[333,276]]) circle(x,y,9,white,ink,4);
  circle(343,350,19,red,ink,4);
  circle(343,350,7,white);
}

function branch(x,y,angle,r,depth,color) {
  const bend=between(-.42,.42);
  const a=x+r*Math.cos(angle), b=y+r*Math.sin(angle);
  line([[x,y],[x+.54*r*Math.cos(angle+bend),y+.54*r*Math.sin(angle+bend)],[a,b]],color,1.6*depth**2);
  if(depth===1) {
    circle(a,b,between(1,4),color);
    return;
  }
  for (const turn of [-.64,.02,.69]) branch(a,b,angle+turn+between(-.3,.3),r*.59,depth-1,color);
}

function synapse() {
  for (let i=0;i<13;i++) branch(327,221,i*tau/13,between(62,95),4,blue);
  shape('M397 231 Q448 172 490 219 T551 207 M440 228 Q480 252 492 238 T534 231',null,blue,6);
  circle(324,224,46,blue);
  circle(324,224,27,gold);
  for(let i=0;i<80;i++) circle(between(302,344),between(202,245),rand()*3,red);
  shape('M538 -20 Q594 75 532 117 C421 190 604 227 659 174 C699 129 612 123 609 -20Z',red);
  shape('M532 470 C615 346 426 322 506 264 C543 236 710 238 651 314 Q593 370 614 470Z',teal);
  for(let i=0;i<32;i++) circle(between(538,640),between(139,183),between(3,9),pick([gold,white]));
  for(let i=0;i<26;i++) circle(between(520,643),between(208,244),between(2,6),pick([red,ink,gold]));
  for(let i=0;i<9;i++) {
    const x=532+12*i;
    line([[x-3,256],[x,265],[x+4,256]],white,3);
  }
  for(const [a,b] of [[15,42],[15,277],[294,420],[101,368]]) {
    for(let i=0;i<25;i++) circle(a+rand()*145,b+rand()*53,rand()*3,teal);
  }
}

function castle() {
  const unit=16;
  function blocks(x,y,w,h,c) { rect(400+x*unit,377+(y-h)*unit,w*unit,h*unit,c); }
  function tower(x,h,body,trim) {
    blocks(x,-h, .22,4,ink);
    blocks(x+.2,-h-2,3,2,trim);
    blocks(x+3.2,-h-2,1,1,trim);
    blocks(x-3,0,6,h,body);
    blocks(x+1,0,2,h,trim);
    blocks(x-4,-h+2,8,2,trim);
    for(let j=0;j<4;j++) blocks(x-4+j*2,-h,1.3,1.4,trim);
    blocks(x-1,-h+6,1,2,ink);
    for(let j=0;j<9;j++) blocks(x-3+Math.floor(rand()*5),-1-Math.floor(rand()*(h-3)),1,1,pick([gold,white,rose]));
  }
  circle(518,119,72,gold);
  tower(0,16,teal,blue);
  blocks(-10,0,20,7,rose);
  for(let i=-10;i<10;i++) blocks(i,-6,1,i%2?1:2,red);
  tower(-10,11,red,blue);
  tower(10,11,lime,green);
  for(let y=1;y<=5;y++) for(let x=-6;x<6;x++)
    if((x+y)%2===0) blocks(x,-y+1,1,1,pick([red,gold,white]));
  blocks(-2,0,4,4,ink);
  blocks(-1,-4,2,1,ink);
  for (const x of [-19,14]) {
    blocks(x,-14,5,1,sky);
    blocks(x+2,-15,2,1,sky);
  }
  crayon(82,382,726,382,teal,9);
  walker(132,375,.73,ink);
}

function valleys() {
  for (let j=20;j>=0;j--) {
    const y=j*6.8;
    const curve = 'M-35 93 C86 38 108 325 226 294 S345 48 434 144 S608 423 690 187 Q735 73 836 105';
    at(0,y,1,1,()=>{
      const color = j<6 ? blue : j<11 ? teal : j<15 ? green : j<18 ? gold : red;
      shape(curve,null,color, j%5===0 ? 6 : 3.1);
    });
  }
  circle(218,262,26,red,ink,2.5);
  circle(210,253,6,white);
  g.setLineDash([5,10]);
  shape('M104 51 C175 54 131 212 222 213 Q278 212 243 253',null,ink,3.5);
  g.setLineDash([]);
  circle(104,51,11,white,ink,3);
  walker(394,121,.8,ink);
  arrow(564,144,.95,69);
  circle(604,284,17,gold,ink);
}

function spectrum() {
  for(const side of [-1,1]) at(400,220,side,1,()=>{
    const half='M10 -117 C10 -186 93 -193 126 -159 C171 -175 222 -133 213 -101 C263 -87 277 -39 245 -3 C287 35 249 106 206 105 C202 164 133 170 107 145 C72 195 9 166 8 127Z';
    g.save();
    g.clip(new Path2D(half));
    if(side===-1) quiltBrain();
    else {
      const dots=[];
      for(let i=0;i<105;i++) {
        const x=rand()*265, y=between(-179,181);
        for(const [a,b] of dots) if(Math.hypot(a-x,b-y)<62) line([[a,b],[x,y]],ink,1.9);
        dots.push([x,y]);
      }
      for(const [x,y] of dots) circle(x,y,between(4,12),pick(palette),ink,1.5);
    }
    g.restore();
    shape(half,null,ink,3.6);
    for(let i=-2;i<=2;i++) {
      line([[0,i*46],[42,i*46]],blue,5);
      circle(42,i*46,7,red,ink);
    }
  });
}

function quiltBrain() {
  at(0,-185,1,1,()=>quilt(22,30,13));
  for(let y=-125;y<=130;y+=60) {
    shape('M25 '+y+' q45 -22 55 9 t64 -5 t70 6',null,white,5);
  }
}

function dialogue() {
  shape('M143 274 C21 236 58 56 227 44 C423 14 484 119 432 214 Q379 287 232 269 L167 318 L186 270Z',teal);
  shape('M573 307 C727 302 797 147 634 93 C506 46 339 114 374 224 Q399 298 517 301 L598 349Z',gold);
  shape('M379 138 Q398 118 437 104 Q469 188 412 232 Q401 241 390 248 Q351 198 379 138',green);
  for(let i=0;i<6;i++) {
    const x=146+28*i,y=211-i*20;
    line([[x,y],[x+28,y],[x+28,y-20]],white,6);
    line([[x+28,y],[x+28,219]],white,1.6);
  }
  line([[314,91],[345,91],[345,120]],white,5);
  at(469,150,1,1,()=>quilt(14,8,12));
  walker(124,411,1.12,ink);
  walker(658,411,1.04,red,-1);
  crayon(60,418,257,418,red,8);
  crayon(527,418,743,418,blue,8);
}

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

const scenes = [
  ['intelligence-between-things', crossings,'#faf4e8'],
  ['mapa',landmarks,'#f0eee5'],
  ['cheeger',partition,'#f6e8e1'],
  ['engram',indexLayers,'#f5e9dc'],
  ['astrocytes',synapse,'#f4efd8'],
  ['oop',castle,'#e2f0f2'],
  ['energy',valleys,'#fcf0de'],
  ['spectral',spectrum,'#eee9f2'],
  ['mapa-interview',dialogue,'#f8e9db']
];
for (const [key,draw,paper] of scenes) {
  seed=1976;
  const canvas=createCanvas(1600,900);
  g=canvas.getContext('2d');
  g.scale(2,2);
  g.lineJoin='round';
  g.lineCap='round';
  rect(0,0,800,450,paper);
  draw();
  g.resetTransform();
  printTexture();
  fs.writeFileSync(path.join(output,key+'.jpg'),canvas.toBuffer('image/jpeg',79));
  const tile = createCanvas(800,450);
  tile.getContext('2d').drawImage(canvas,0,0,800,450);
  fs.writeFileSync(path.join(output,key+'.webp'),tile.toBuffer('image/webp',85));
}
