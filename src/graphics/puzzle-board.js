import { hasWaterPath, isPiece } from '../board.js';
import { THREE, TAU, MeshBuilder, enamel, clay, luminous, profile, radialProfile } from './mesh.js';

const hues = {
  A: ['#587e59', '#a8e669'], B: ['#47738e', '#6dd9f6'], C: ['#a47940', '#ffdb77'],
  D: ['#785c8a', '#ddb1ff'], E: ['#a5655f', '#ffad9c'], F: ['#427d72', '#81e8c5'],
};

function sculptSymbol(builder, kind, color) {
  if (kind === 'A') {
    const leaf = profile([[-.23,-.15],[-.16,.07],[-.06,.18],[.22,.21],[.20,.03],
      [.10,-.12],[-.05,-.19]], .065, .025);
    builder.add(leaf, color);
    builder.rod('#488b48',[-.22,-.17,.06],[.145,.15,.06],.017,.012);
    builder.rod('#6bab46',[-.067,-.044,.061],[-.093,.087,.061],.012,.006);
  } else if (kind === 'B') {
    builder.add(radialProfile([[0,-.235],[.11,-.212],[.185,-.147],[.20,-.043],
      [.17,.058],[.10,.145],[.035,.228],[0,.293]],20),color,[0,0,0],[1,1,.57]);
  } else if (kind === 'C') {
    const points = Array.from({length:10}, (_,i) => {
      const angle = Math.PI/2 + i*TAU/10;
      const radius = i%2 ? .119 : .245;
      return [Math.cos(angle)*radius,Math.sin(angle)*radius];
    });
    builder.add(profile(points,.055,.024),color);
  } else if (kind === 'D') {
    const diamond = new THREE.OctahedronGeometry(1);
    builder.add(diamond,color,[0,0,.012],[.201,.283,.132]);
  } else if (kind === 'E') {
    for (let i=0;i<5;i++) {
      const a = i*TAU/5;
      builder.ball(color,[Math.sin(a)*.123,Math.cos(a)*.123,0],[.098,.139,.065],[0,0,-a]);
    }
    builder.ball('#ffe797',[0,0,.052],[.078,.078,.046]);
  } else {
    builder.add(new THREE.TorusGeometry(.155,.072,10,24),color,[0,0,0],[1,1,.85]);
  }
}

// The camera's XY plane matches the transparent input grid, including the empty
// column between split boards. Symbols keep their proportions on wide cells.
export function createPuzzleBoard(game) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#172d2b');
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,30);
  camera.position.z = 9;
  const sky = new THREE.HemisphereLight('#fff3dc','#607d8b',1.75);
  const sun = new THREE.DirectionalLight('#fff1d0',2.9);
  sun.position.set(-4,6,8);
  scene.add(sky,sun);
  const cap = game.width*game.height;
  const parts = new Map();
  const matrix = new THREE.Object3D();
  let cellWidth = 1, iconSize = 1, cursor = null, burstAt = -1;
  let fragments = [];

  function make(key, draw, material = clay, capacity = cap) {
    const builder = new MeshBuilder();
    draw(builder);
    const mesh = new THREE.InstancedMesh(builder.geometry(),material,capacity);
    mesh.name = key;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    parts.set(key,mesh);
  }

  make('sockets', b => b.box('#334a43',[0,0,0],[.987,.97,.145]));
  make('tiles', b => {
    b.box('#c9d2bb',[0,-.018,0],[.925,.875,.15]);
    b.box('#ffffff',[0,.014,.055],[.914,.843,.18]);
  },enamel);
  for (const [kind,[,color]] of Object.entries(hues)) {
    make(kind,b => sculptSymbol(b,kind,color),enamel);
  }
  make('wall',b => {
    b.box('#485952',[0,0,0],[.90,.84,.14]);
    b.box('#839281',[-.225,.193,.10],[.421,.336,.16]);
    b.box('#76897c',[.214,.193,.10],[.399,.336,.16]);
    b.box('#758476',[-.05,-.178,.10],[.719,.345,.18]);
    b.box('#8d9782',[.352,-.178,.10],[.077,.338,.15]);
  });
  make('hole',b => {
    b.box('#142e30',[0,0,-.025],[.89,.83,.079]);
    for (const x of [-.421,.421]) b.box('#486666',[x,0,.023],[.045,.82,.125]);
    for (const y of [-.392,.392]) b.box('#547273',[0,y,.019],[.87,.043,.117]);
  });
  make('water',b => {
    b.box('#429faf',[0,0,0],[.805,.756,.04]);
    b.tube('#a6e2d8',[[-.29,-.19,.035],[-.085,-.135,.036],[.11,-.18,.035],[.25,-.16,.035]],.016,9,6);
  },enamel);
  make('grip',b => {
    for (const x of [-.445,.445]) b.box('#fff3ab',[x,0,0],[.037,.84,.032]);
    for (const y of [-.411,.411]) b.box('#fff3ab',[0,y,0],[.87,.041,.032]);
  },luminous,1);
  make('fragments',b => b.add(new THREE.OctahedronGeometry(.073),'#fff0a3'),luminous,cap*3);

  const tileColor = new THREE.Color();
  function put(key,x,y,z,sx=1,sy=1,sz=1,tilt=0,angle=0,color) {
    const mesh = parts.get(key);
    const i = mesh.count++;
    matrix.position.set(x,y,z);
    matrix.scale.set(sx,sy,sz);
    matrix.rotation.set(tilt,0,angle);
    matrix.updateMatrix();
    mesh.setMatrixAt(i,matrix.matrix);
    if (color) mesh.setColorAt(i,tileColor.set(color));
  }

  const cx = x => (x+.5-game.width/2)*cellWidth;
  const cy = y => game.height/2-y-.5;

  function sync(nextCursor = cursor) {
    cursor = nextCursor;
    for (const [key,part] of parts) if (key !== 'fragments') part.count = 0;
    game.boards.forEach((area,index) => {
      const cells = game.drag?.cells[index] ?? area.cells;
      const inlets = (game.stage.waters ?? []).filter(w=>w.board===undefined ? index===0 : w.board===index)
        .map(({from:[x,y]})=>({x,y}));
      cells.forEach((row,y) => row.forEach((value,x) => {
        if (value === '-') return;
        const col = area.x+x, globalY=area.y+y, px = cx(col), py = cy(globalY);
        put('sockets',px,py,-.15,cellWidth);
        if (!isPiece(value)) {
          put(value === '#' ? 'wall' : 'hole',px,py,-.04,cellWidth);
          if (value === '.' && inlets.some(from=>hasWaterPath(cells,from,{x,y}))) {
            put('water',px,py,-.035,cellWidth);
          }
          return;
        }
        const held = game.drag?.cell.x === col && game.drag.cell.y === globalY;
        const lift = held ? .16 : 0;
        const tilt = held ? -.14 : .052;
        put('tiles',px,py,.018+lift,cellWidth,1,1,tilt,0,hues[value][0]);
        put(value,px,py+.012,.219+lift,iconSize,iconSize,iconSize,tilt,held ? -.13 : -.035);
        if (held || (!game.drag && cursor?.x === col && cursor?.y === globalY)) {
          put('grip',px,py,.182+lift,cellWidth,1,1,tilt);
        }
      }));
    });
    for (const [key,part] of parts) if (key !== 'fragments') part.instanceMatrix.needsUpdate = true;
    if (parts.get('tiles').instanceColor) parts.get('tiles').instanceColor.needsUpdate = true;
  }

  function animate(time) {
    const part = parts.get('fragments');
    if (burstAt < 0) return;
    const t = Math.min(1,Math.max(0,(time-burstAt)/.38));
    part.count = 0;
    if (t === 1) {
      burstAt = -1;
      fragments = [];
    } else {
      for (const {x,y} of fragments) for (let i=0;i<3;i++) {
        const a = i*TAU/3+.25*x+.54*y;
        const r = (.15+.29*t)*iconSize;
        const scale = iconSize*(1-t)*1.42;
        put('fragments',cx(x)+Math.cos(a)*r,cy(y)+Math.sin(a)*r,.36+t*.25,
          scale,scale*1.45,scale,0,a+t*2);
      }
    }
    part.instanceMatrix.needsUpdate = true;
  }

  return {scene,camera,sync,animate,
    resize(aspect) {
      cellWidth = aspect*game.height/game.width;
      iconSize = Math.min(1,cellWidth)*1.28;
      camera.top = game.height/2;
      camera.bottom = -camera.top;
      camera.right = aspect*camera.top;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      sync();
    },
    burst(groups,time) {
      fragments = groups.flatMap((group,index) => group.map(({x,y}) => ({x:x+game.boards[index].x,y:y+game.boards[index].y})));
      burstAt = time;
      animate(time);
    },
  };
}
