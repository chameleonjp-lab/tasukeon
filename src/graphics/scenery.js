import { THREE, TAU, build, group, profile, luminous, mix } from './mesh.js';

const themes = {
  home: {sky:'#77dfea', fog:'#7bdadc', sun:'#fff5d0', bounce:'#77ffff', ground:'#7ca194'},
  '01': {sky:'#93e3ef', fog:'#63c1be', sun:'#ffe5ac', bounce:'#68aeaa', ground:'#556d50'},
  '12': {sky:'#283f62', fog:'#45617d', sun:'#d1edff', bounce:'#8aaaca', ground:'#685f72'},
  '25': {sky:'#8a746b', fog:'#7c756d', sun:'#ffe2bb', bounce:'#80a9aa', ground:'#716051'},
  '31': {sky:'#74918b', fog:'#718a82', sun:'#ffdf9c', bounce:'#9cb3ac', ground:'#656d59'},
  '42': {sky:'#eba878', fog:'#c48675', sun:'#ffdf9e', bounce:'#bd9caf', ground:'#925949'},
};

export function lightScene(scene, id, t=themes[id]) {
  scene.background=new THREE.Color(t.sky);
  scene.fog=new THREE.Fog(t.fog,14,25);
  scene.add(new THREE.HemisphereLight('#fffdf1',t.ground,1.76));
  const sun=new THREE.DirectionalLight(t.sun,2.10);
  sun.position.set(-3.5,6,6.8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(512,512);
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:5,bottom:-5,near:.2,far:19});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.021;
  sun.shadow.bias=-.0007;
  scene.add(sun);
  const rim=new THREE.DirectionalLight(t.bounce,1.66);
  rim.position.set(4,3,-5);
  scene.add(rim);
}

const leafShape=(()=>{
  const vertices=[];
  const indices=[];
  const rows=[[0,.007,0],[.17,.15,.065],[.43,.23,.115],[.68,.20,.105],[.87,.112,.075],[1,.004,.016]];
  for(const [y,w,spine] of rows) vertices.push(-w,y,0, 0,y,spine, w,y,-.015, 0,y,-.044);
  for(let j=0;j<rows.length-1;j++) for(let i=0;i<4;i++) {
    const a=j*4+i,b=j*4+(i+1)%4;
    indices.push(a,b,a+4,b,b+4,a+4);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
})();

export function fern(b,x,y,z,size) {
  const colors=['#2e7660','#469366','#6aa957','#517d4e','#85b363'];
  for(let i=0;i<7;i++) {
    const a=i*2.40;
    const spread=.63+.20*Math.sin(i*5.2);
    const reach=size*(.80+.19*Math.cos(i*4));
    const heading=new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a)*spread,.60,Math.sin(a)*spread).normalize());
    const angle=new THREE.Euler().setFromQuaternion(heading);
    b.add(leafShape,colors[i%colors.length],[x,y,z],[reach*.91,reach,reach],
      [angle.x,angle.y,angle.z]);
  }
}

export function flowers(b,x,y,z,size) {
  for(let i=0;i<3;i++) {
    const dx=x+Math.cos(i*2.19)*size*.16;
    const dz=z+Math.sin(i*2.19)*size*.16;
    const top=y+size*(.24+i*.095);
    b.rod('#779a54',[dx,y,dz],[dx,top,dz],size*.023);
    for(let p=0;p<5;p++) {
      const a=p*TAU/5;
      b.ball('#fff3b5',[dx+Math.cos(a)*size*.064,top,dz+Math.sin(a)*size*.064],
        [size*.058,size*.045,size*.057]);
    }
    b.ball('#f4a238',[dx,top+.03*size,dz],[size*.047,size*.035,size*.047]);
  }
}

export function ledge(b,x,y,z,width,depth,moss=true,height=1.7) {
  b.box(moss?'#33555e':'#866254',[x,y-height*.50,z],[width,height,depth]);
  b.box(moss?'#88bd51':'#b38764',[x,y-.06,z],[width+.045,.125,depth+.045]);
  b.box(moss?'#358367':'#9d7059',[x,y-.20,z],[width*.994,.16,depth*.998]);
  const count=Math.ceil(width/.67);
  for(let i=0;i<count;i++) {
    const u=(i+.5)/count-.5;
    b.rock(moss ? ['#427366','#689673','#395863'][i%3] : ['#845953','#936657','#ab7a62'][i%3],
      [x+width*u,y-.47-.07*Math.sin(i),z+depth*.485],
      [width/count*.60,.28+.21*(i%2),.12],[.16,i*.76,.18*Math.sin(i*4)]);
  }
}

const doorBack=profile([[-.43,0], [.43,0],[.43,.91],[.36,1.10],[.19,1.24],
  [0,1.27],[-.19,1.24],[-.36,1.10],[-.43,.91]],.10,.016);

export function gate(parent,x,y,z,scale=1) {
  const arch=group(parent,[x,y,z]);
  arch.scale.setScalar(scale);
  build(arch,b=>{
    b.box('#637469',[0,-.045,0],[1.58,.09,.89]);
    for(const side of [-1,1]) {
      for(let i=0;i<3;i++) b.box(['#a9ac86','#baba93','#a3a985'][i],
        [side*.544,.16+.30*i,0],[.23+.01*(i%2),.295,.45]);
      b.box('#758873',[side*.54,.115,0],[.37,.23,.59]);
    }
    for(let i=0;i<9;i++) {
      const a=(i+.5)*Math.PI/9;
      b.box(i===4?'#dbc589':i%2?'#a7ae8c':'#bdbe91',
        [.535*Math.cos(a),.884+.535*Math.sin(a),0],
        [.21,i===4?.27:.22,.47],[0,0,a-Math.PI/2]);
    }
  });
  build(arch,b=>b.add(doorBack,'#f4d589',[0,.018,-.23]),luminous);
  const panel=group(arch,[0,.01,.015]);
  build(panel,b=>{
    b.add(doorBack,'#3e695d');
    for(const x of [-.22,0,.22]) b.box('#58816a',[x,.55,.079],[.018,1.03,.025]);
    b.box('#b7a766',[0,.45,.099],[.28,.28,.045],[0,0,.785]);
    b.box('#ffe39d',[0,.45,.125],[.14,.14,.018],[0,0,.785]);
  });
  return t=>{
    panel.scale.x=Math.max(.015,1-t);
    panel.position.x=-.42*t;
    panel.visible=t<.995;
  };
}

export function lantern(b,x,y,z,scale=1) {
  b.cylinder('#58534b',[x,y-.22*scale,z],.18*scale,.16*scale,.10*scale);
  b.cylinder('#ffd48a',[x,y,z],.12*scale,.14*scale,.35*scale,undefined,8);
  b.cylinder('#715b41',[x,y+.23*scale,z],.06*scale,.21*scale,.11*scale);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    const dx=x+.13*scale*Math.cos(a),dz=z+.13*scale*Math.sin(a);
    b.rod('#766447',[dx,y-.18*scale,dz],[dx,y+.18*scale,dz],.015*scale);
  }
}

export function mountains(parent,hot=false) {
  const backdrop=build(parent,b=>{
    for(let row=0;row<2;row++) for(let i=0;i<12;i++) {
      const far=row===0;
      const x=(i-5.5)*2.42+.54*row;
      const z=far ? -13 : -8.4;
      b.rock((hot ? ['#bd7b68','#aa7163','#b37b60'] :
        far ? ['#7dbbc2','#6db0b3','#72c9b6'] : ['#39797c','#337d7a','#449882'])[i%3],
      [x,-1.55,z],[2.65,2.6+1.64*Math.cos(i*2.42+row),1.36],[0,i*4.2,.16*Math.sin(i)]);
    }
  });
  backdrop.castShadow=false;
  backdrop.receiveShadow=false;
}

export function brickWall(b,x,y,z,cols,rows,stone,width=1.06,height=.48) {
  const tones=stone.map(c=>new THREE.Color(c));
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    const dx=(i-(cols-1)/2+(j%2)*.37)*width;
    b.box(tones[(i+3*j)%tones.length],[x+dx,y+(j+.5)*height,z],[width-.023,height-.018,.38]);
  }
}

// A cutaway well has a rounded rear wall and a visible cross-section at the front.
function wellVolume(width, depth) {
  const vertices=[], indices=[];
  const segments=32, rings=7, stride=segments+1;
  for (let j=0;j<=rings;j++) for (let i=0;i<=segments;i++) {
    const a=i*Math.PI/segments, r=j/rings;
    vertices.push(Math.cos(a)*r*width/2,0,-Math.sin(a)*r*depth/2);
    if (i<segments && j<rings) {
      const n=j*stride+i;
      indices.push(n,n+stride,n+stride+1,n,n+stride+1,n+1);
    }
  }
  const edge=vertices.length/3;
  for (let i=0;i<=segments;i++) {
    const x=(i/segments-.5)*width;
    vertices.push(x,-3.4,0,x,0,0);
    if (i<segments) {
      const n=edge+i*2;
      indices.push(n,n+2,n+1,n+2,n+3,n+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function liquid(parent,width,depth,x,z,colors,inWell=false) {
  const geometry=inWell ? wellVolume(width,depth) : new THREE.PlaneGeometry(width,depth,32,12).rotateX(-Math.PI/2);
  const tint=[];
  const a=new THREE.Color(colors[0]), b=new THREE.Color(colors[1]);
  const v=geometry.attributes.position;
  const color=new THREE.Color();
  for(let i=0;i<v.count;i++) {
    const t=.5+.24*Math.cos(v.getX(i)*2.1+v.getZ(i))+.17*Math.sin(v.getZ(i)*3.2);
    color.copy(a).lerp(b,t);
    if (inWell && v.getY(i)<0) color.multiplyScalar(.42);
    tint.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  const clock={value:0};
  const material=new THREE.MeshPhongMaterial({vertexColors:true,shininess:48,specular:'#a0bbb5',side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.waveTime=clock;
    shader.vertexShader='uniform float waveTime;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nobjectNormal.x -= .085*cos(position.x*2.1+waveTime); objectNormal.z -= .061*cos(position.z*3.2-waveTime*1.3);');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.y += .04*sin(position.x*2.1+waveTime)+.019*sin(position.z*3.2-waveTime*1.3);');
  };
  const surface=new THREE.Mesh(geometry,material);
  surface.name='liquid surface';
  surface.position.set(x,0,z);
  surface.receiveShadow=true;
  surface.userData.ownMaterial=true;
  parent.add(surface);
  return (y,time)=>{surface.position.y=y;clock.value=time*1.85;};
}

export function grotto(parent) {
  mountains(parent);
  build(parent,b=>{
    // Ferns hanging from the rim frame the clearing. The cascades sit behind
    // the island so the silhouette and the walking route stay clear.
    for(const side of [-1,1]){
      const x=side*2.95-.85;
      for(let i=0;i<7;i++){
        const dx=x+side*(i-3)*.38;
        const y=2.56+.68*Math.sin(1.5*i);
        b.rock(['#196061','#27746a','#397769'][i%3],[dx,.14,-4.5],[.66,y,1.12],[0,i,0]);
        fern(b,dx,y*.81,-4.2,.88);
      }
      for(let i=0;i<7;i++){
        const dx=side*2.23+.36*Math.sin(i*3.6)-.12;
        const dz=1.52-.22*i;
        b.tube('#15533b',[[dx,5,dz],[dx+.08,3.22,dz],[dx-.11,2.46+i*.22,dz+.18]],.023,9,5);
        for(let j=0;j<4;j++) b.ball(j%2?'#237948':'#419e51',[dx+(j%2?.032:-.14),2.58+i*.22+j*.18,dz+.17],
          [.12,.225,.054],[.2,j*.19,j%2?.75:-.75]);
      }
      fern(b,side*1.65+.20,0,1.28,1.16);
      flowers(b,side*1.34+.12,.03,1.12,1.12);
    }
    for(const [x,y] of [[-2.82,2.32],[1.32,3.12]]) for(let i=0;i<7;i++){
      const dx=x+i*.09;
      b.tube(['#28c3d7','#a3ffff','#68e4ed'][i%3],[[dx,y,-4.6],[dx,y-.18,-3.5],[dx-.022,.52,-3.38],[dx,-1,-3.35]],.078,14,6);
    }
    ledge(b,0,0,0,5.0,2.8,true,1.65);
    brickWall(b,2.8,-.04,-2.0,3,3,['#859980','#99a37c','#7e9079'],.65,.32);
    for(const side of [-1,1]) {
      const x=side*3.85;
      b.tube('#756b48',[[x,-1,-2],[x+.17,1.4,-2.1],[x-side*.33,2.8,-2.3],
        [x-side*.67,4.0,-2.15]],t=>mix(.27,.12,t),16,9);
      for(let i=0;i<5;i++) b.ball(['#609966','#7fa467','#79a15b'][i%3],
        [x+Math.cos(i*2.1)*.92,3.55+.31*Math.sin(i*2),-2.1+.44*Math.cos(i)],
        [.83,.48,.8],[0,i,0]);
      fern(b,side*2.0,.012,-.36,1.02);
      fern(b,side*2.18,.012,.99,.73);
      flowers(b,side*1.45,.025,.84,.80);
    }
    for(let i=0;i<5;i++) {
      const x=-1.85+i*.82;
      b.rock('#b7b58f',[x,.025,-.72],[.28,.075,.20],[0,i*.86,0]);
    }
  });
  gate(parent,1.45,.013,-1.75,1.2);
  return liquid(parent,30,20,0,-3,['#0088a2','#47c7cd']);
}
