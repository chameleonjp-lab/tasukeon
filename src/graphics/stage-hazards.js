import { THREE, TAU, build, clamp, ease, group, luminous, mix } from './mesh.js';
import { liquid } from './scenery.js';

const coils=['#9ad8d2','#6bbab8'];
const floods={water:['#429ca9','#70c6b5'],wave:['#367e99','#6cbab7'],foam:['#4f9ca4','#7ec7bb'],
  sand:['#b17e52','#dcac72'],heat:['#a44937','#e0803e'],melt:['#53939d','#95ccd0']};

function actor(parent,kind) {
  const root=group(parent);
  root.name='moving '+kind;
  const legs=[];
  const color={crab:'#d97459',dog:'#a27558',cart:'#74959b',brush:'#92a499',plow:'#e6b85d'}[kind];
  build(root,b=>{
    const animal=kind==='crab'||kind==='dog';
    b.ball(color,[0,.32,0],animal?[.42,.24,.27]:[.55,.29,.34]);
    if(kind==='crab') {
      for(const side of [-1,1]){
        b.rod(color,[side*.28,.38,.18],[side*.60,.52,.38],.075);
        b.ball(color,[side*.68,.57,.39],[.19,.13,.12],[0,0,side*.3]);
        b.rod('#ac5347',[side*.15,.46,.11],[side*.15,.66,.14],.037);
        b.ball('#f3dda2',[side*.15,.66,.14],[.063,.066,.065]);
        b.ball('#373b3b',[side*.15,.66,.196],[.022,.032,.012]);
      }
    } else if(kind==='dog') {
      b.ball(color,[.36,.62,.02],[.23,.22,.20]);
      b.ball('#d1a47f',[.54,.53,.005],[.22,.115,.14]);
      b.ball('#443932',[.68,.57,.005],[.066,.05,.068]);
      b.ball('#624f44',[.30,.73,.19],[.082,.17,.057],[0,0,-.3]);
      b.ball('#eee0ad',[.40,.664,.181],[.063,.065,.034]);
      b.ball('#353536',[.43,.666,.209],[.027,.035,.017]);
      b.tube(color,[[-.35,.38,0],[-.60,.56,.02],[-.59,.83,.06]],.065,10,7);
    } else {
      b.box(color,[0,.33,0],[1,.53,.63]);
      b.box('#425f67',[.06,.65,0],[.47,.24,.39]);
      b.ball('#ffd989',[-.19,.71,0],[.088,.115,.088]);
      if(kind==='plow') b.box('#a2b5ac',[.63,.17,0],[.18,.32,.87],[0,0,.23]);
      if(kind==='brush') b.cylinder('#cc9b61',[.49,.13,0],.34,.34,.16);
    }
  });
  for(const side of [-1,1]) for(const front of [-1,1]){
    const leg=group(root,[front*.29,.19,side*.21]);
    build(leg,b=>{
      if(kind==='dog'||kind==='crab') {
        b.rod(color,[0,.12,0],[0,-.12,side*(kind==='crab'?.19:.028)],.066);
        b.ball(kind==='dog'?'#684f45':color,[.03,-.12,side*(kind==='crab'?.19:.028)],[.085,.055,.055]);
      } else b.cylinder('#425657',[0,0,side*.13],.16,.16,.10,[Math.PI/2,0,0]);
    });
    legs.push(leg);
  }
  let x=1.35, angle=0, travel=0, zPosition=-.74;
  return (f,y)=>{
    const s=f.game?.state ?? {};
    const turn=f.game?.turn ?? 0;
    let target=1.6-f.progress*3.9, z=-.74;
    if(kind==='crab') target={left:-2.9,middle:.40,right:2.7}[s.lure] ?? .4;
    if(kind==='dog') target=s.distracted?-3.0:1.9-(s.approach??0)*.92;
    if(kind==='cart' && s.sheltered && turn>=4) target=3.1;
    if(kind==='cart' && s.values?.a) z=-1.34;
    if(kind==='plow') {
      target=s.values?.start?3.4:s.values?.stop?-.24:1.8-f.progress*2.6;
      z=s.values?.turn?-1.48:-.74;
    }
    if(f.won && kind!=='crab' && kind!=='plow') target=3.65;
    const mixIn=f.snap?1:1-Math.exp(-3*f.dt);
    const dx=target-x;
    const zStep=(z-zPosition)*mixIn;
    const xStep=dx*mixIn;
    if(!f.snap && !f.reduced) travel+=Math.hypot(xStep,zStep);
    x+=xStep;
    zPosition+=zStep;
    const heading=kind==='crab'?0:dx<-.09?Math.PI:dx>.09?0:angle;
    const turnAngle=heading-angle;
    angle+=Math.atan2(Math.sin(turnAngle),Math.cos(turnAngle))*mixIn;
    const speed=f.snap?0:Math.hypot(xStep,zStep)/Math.max(f.dt,.001);
    const animal=kind==='dog'||kind==='crab';
    const walk=f.reduced?0:clamp(speed*1.7);
    root.position.set(x,y+.02+(animal?Math.abs(Math.sin(travel*15))*.055*walk:0),zPosition);
    root.rotation.y=angle;
    for(const [i,leg] of legs.entries()){
      if(animal) leg.rotation.z=Math.sin(travel*14+i*Math.PI*.87)*.48*walk;
      else leg.rotation.z=travel/.16;
    }
  };
}

function searchlight(parent) {
  const swing=group(parent,[1.55,1.84,-1.41]);
  swing.name='sweeping searchlight';
  build(swing,b=>{
    b.cylinder('#526c71',[0,0,0],.18,.25,.27,[Math.PI/2,0,0]);
    b.cylinder('#ffdfa2',[0,0,.14],.175,.175,.035,[Math.PI/2,0,0]);
  });
  const material=new THREE.MeshBasicMaterial({color:'#ffdf9b',opacity:.24,transparent:true,depthWrite:false});
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.57,.16,3.2,9,1,true),material);
  beam.userData.ownMaterial=true;
  beam.rotation.x=Math.PI/2;
  beam.position.set(0,0,1.73);
  swing.add(beam);
  return f=>{
    swing.rotation.set(.49,Math.sin(f.time*.79+f.progress*.9)*.83+f.run*1.5,0,'YXZ');
    material.opacity=(.30-.19*f.run)*(f.game?.state.values?.fog?.48:1);
  };
}

function snowballs(parent) {
  const ball=group(parent);
  ball.name='rolling snowball';
  build(ball,b=>b.rock('#ecf6f1',[0,0,0],[.24,.24,.24]));
  let turn=0, start=0, catchX=-2.93;
  let settled=[0,0,0];
  return (f,base)=>{
    const current=f.game?.turn ?? 0;
    const baskets=f.game?.state.baskets ?? settled;
    if(current!==turn){
      const tray=baskets.findIndex((n,i)=>n>settled[i]);
      turn=current;
      start=f.time;
      catchX=tray<0?-1.30:mix(-2.93,2.72,tray/2);
      settled=baskets.slice();
    }
    const age=f.time-start;
    const u=turn>0?ease(age/.73):(f.time*.35)%1;
    const x=mix(-4.11,catchX,u);
    const y=base+mix(2.11,.26,u)+.23*Math.sin(u*Math.PI);
    ball.visible=(!turn || age<.74) && f.run<.29;
    ball.position.set(x,y,mix(-1.43,-1.34,u));
    ball.rotation.z=-x/.24;
  };
}

export function stageHazard(parent,kind,{field,dockRoom}={}) {
  if(['crab','dog','cart','brush','plow'].includes(kind)) return actor(parent,kind);
  if(kind==='search') return searchlight(parent);
  if(kind==='snow') return snowballs(parent);

  const water=Object.hasOwn(floods,kind) ? liquid(parent,9.2,4.6,0,.10,floods[kind]) : null;
  const roomWater=field==='dock' ? liquid(parent,3.02,2.0,-2.77,.64,['#4cabb8','#8bd0be']) : null;
  const particleColor={water:'#a6dace',wave:'#b5e3da',foam:'#e4f5e6',sand:'#e8bd80',heat:'#ffbe63',
    mist:'#d5e4df',steam:'#dceae0',melt:'#c9e9e9',roof:'#dedcce',nuts:'#cf9a61',
    jet:'#aaeced',insects:'#e4c476',wind:'#d1e4cb',vine:'#90bc66',beam:'#fff0aa',boxes:'#ba885e'}[kind];
  const parts=group(parent);
  parts.name=kind+' particles';
  const geometry=kind==='boxes'?new THREE.BoxGeometry(.25,.25,.25):new THREE.IcosahedronGeometry(1,0);
  const cloud=['mist','steam','foam','wind'].includes(kind);
  const material=new THREE.MeshBasicMaterial({color:particleColor,transparent:cloud,opacity:cloud?.24:1,depthWrite:!cloud});
  const amount=kind==='insects'?21:14;
  const mesh=new THREE.InstancedMesh(geometry,material,amount);
  mesh.userData.ownMaterial=true;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parts.add(mesh);
  const particle=new THREE.Object3D();

  let roof;
  if(kind==='roof'){
    roof=group(parent,[-2.34,2.28,-.14]);
    build(roof,b=>{
      b.box('#928e82',[0,.14,0],[3.48,.27,1.64],[0,0,-.07]);
      b.box('#706f64',[0,-.02,.67],[3.48,.11,.16],[0,0,-.07]);
      b.box('#b5b3a9',[0,.29,0],[3.57,.12,1.70],[0,0,-.07]);
    });
  }
  let bend;
  if(kind==='beam'){
    const glint=group(parent,[-1.72,1.39,-.42]);
    build(glint,b=>b.rod('#f7dfa4',[0,0,0],[.05,-1.32,.03],.055,.22),luminous);
    bend=f=>{ glint.rotation.z=mix(-.28,1.58,f.game?.state.values?.mirror?clamp(f.run*4+.22):.15); };
  }

  return (f,base)=>{
    const s=f.game?.state ?? {}, v=s.values ?? {};
    bend?.(f);
    const fade=1-clamp(f.run*3.2);
    const crossed=field==='boat'||field==='crossing'||field==='dock'||field==='rooms';
    const waterY=base-(crossed?.54:1.16)+f.progress*(crossed?.40:.62)*fade-f.run*(crossed?.18:.80);
    water?.(waterY,f.time);
    if(roomWater) roomWater(dockRoom-.42+(v.drain?-ease((f.game.elapsed-f.game.state.drainAt)/950)*.71:.42*f.progress),f.time);
    if(roof) roof.position.y=2.27-.70*f.progress*(1-(v.beam??0)*.68)*(1-f.run);
    if(kind==='steam'||kind==='mist') material.opacity=.37*(1-.33*(v.vent??0)-.17*((v.left??0)+(v.right??0)))*fade;
    for(let i=0;i<amount;i++){
      const rate=(kind==='nuts'?.63:1)*(1+(i%4)*.16);
      const u=(f.time*rate*.61+i*.173)%1;
      const spread=(i%7-3)/3;
      let x=spread*2.12+Math.sin(u*TAU+i)*.42, y=base, z=.31+Math.sin(i*2.7)*.77;
      let size=(.069+(i%4)*.023)*fade;
      if(['water','wave','melt','foam'].includes(kind)) {
        x=mix(-3.7,3.7,u);
        y=waterY+.12+.34*Math.sin(u*Math.PI)*((i%3+1)/3);
        z=.89+spread*.35;
        if(v.drain) size*=.50;
      } else if(['sand','roof','boxes','nuts'].includes(kind)){
        x=kind==='nuts'?mix(-3.9,2.2,u):spread*2.35;
        y=base+mix(2.42,.06,u*u);
        if(kind==='nuts') size*=1.1;
        if(kind==='boxes') size*=4.1;
      } else if(kind==='insects'){
        x+=s.last==='left'?-2.1:s.last==='right'?2.0:0;
        y=base+.74+.46*Math.sin(i+u*TAU);
        size*=.55;
      } else if(kind==='jet'||kind==='wind'){
        x=mix(-4.08,4.05,u);
        y=base+((f.game?.turn??0)%2 ? .83 : .35)+.23*spread;
        z=.30+spread*.41;
        if(kind==='jet') size*=1-(v.upper??0)*.14-(v.lower??0)*.14;
      } else {
        y=base+.07+1.49*u;
        if(kind==='vine') { x=-.82+spread*.22+u*(v.trellis?2.05:.38); size*=.82+(s.sprout??0)*.25; }
        if(kind==='heat') size*=v.power===2?.32:1;
        if(cloud) size*=2.12*(.45+u*.62);
      }
      particle.position.set(x,y,z);
      particle.rotation.set(u*4+i,u*3,0);
      const shape=kind==='jet'||kind==='wind'?2.75:1;
      particle.scale.set(Math.max(.001,size*shape),Math.max(.001,size),Math.max(.001,size));
      particle.updateMatrix();
      mesh.setMatrixAt(i,particle.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
