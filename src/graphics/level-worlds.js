import { THREE, build, clamp, ease, group, mix, profile } from './mesh.js';
import { createChameleon } from './chameleon.js';
import { createPerformer, walkProgress } from './performer.js';
import { fern, flowers, gate, lantern, ledge, lightScene } from './scenery.js';
import { makeBoat, stageProp } from './stage-props.js';
import { stageHazard } from './stage-hazards.js';

const colors = {
  garden:['#92d6dc','#479184','#728459','#465f53','#ffe9bc'],
  tower:['#b5b4a1','#828a92','#9b8b6d','#655e63','#ffdfae'],
  snow:['#c3d9ea','#91aebd','#c5d8d9','#668899','#f1f9eb'],
  workshop:['#86bbc1','#678383','#9c8e70','#5b6260','#ffe2af'],
  canal:['#84babc','#548b95','#7b9d85','#426770','#d1ebcb'],
  forest:['#75c8b9','#598862','#85a263','#4c6b58','#ffdda3'],
  harbor:['#92dae8','#4299a5','#a19375','#606e6e','#ffdda6'],
  mountain:['#a9c4dd','#768dad','#a1aeb2','#606c81','#e4f0e9'],
  mine:['#948798','#67687b','#908776','#565267','#f2d0a6'],
  mill:['#89d5d3','#43846d','#9ca76c','#5c765c','#fff1b7'],
  beach:['#c3d9cc','#9eb9b8','#d7be8c','#a18972','#ffe3a7'],
  dusk:['#656ba7','#474d7d','#789196','#4e5e70','#f6ceab'],
  forge:['#a98d77','#796a6b','#a4856c','#694f54','#ffcf90'],
};

const ground=.16;
const upper=.95;
const dockRoom=.78;
const exitX=3.38;
const follow=(actual,target,f,rate=5)=>f.snap ? target : mix(actual,target,1-Math.exp(-rate*f.dt));

function backdrop(scene,theme,[sky,hills,top,side,sun]) {
  build(scene,b=>{
    const organic=['forest','garden','mill','beach','snow','mountain','harbor'].includes(theme);
    if(organic) {
      for(let i=0;i<11;i++){
        const x=i*1.22-6.1;
        const height=.92+.67*Math.sin(i*3.74)+i%4*.38;
        b.rock(hills,[x,.19+height*.32,-4.7-(i%3)*.6],[1.54,height,1.45],[0,i*.47,i*.2]);
        if(theme==='forest'||theme==='garden'||theme==='mill'){
          b.rod(side,[x,-.20,-2.62],[x,1.1+height*.42,-2.71],.072);
          b.ball(top,[x,1.16+height*.42,-2.70],[.46,.66,.40]);
        }
      }
      if(theme==='garden') {
        for(const x of [-3.50,-1.45,.60,2.65]){
          b.rod(side,[x,-.2,-2.1],[x,1.83,-2.10],.037);
          b.rod(side,[x,1.83,-2.10],[x+1.02,2.49,-2.10],.037);
          b.rod(side,[x+1.02,2.49,-2.10],[x+2.04,1.83,-2.10],.037);
        }
      }
    } else {
      const masonry=theme==='workshop'||theme==='forge'?side:hills;
      b.box(masonry,[0,.25,-2.35],[9.1,2.82,.36]);
      for(let i=0;i<8;i++){
        const x=-4.12+i*1.16;
        b.box(hills,[x,.85,-2.12],[.14,2.93,.26]);
        b.box(sun,[x+.55,1.39+(i%2)*.15,-2.145],[.32,.075,.04]);
      }
      b.rod(side,[-4.5,.66,-2.02],[4.55,.66,-2.02],.083);
      if(theme==='workshop'||theme==='forge'||theme==='canal') for(const x of [-3.3,2.72]) {
        b.rod(top,[x,.12,-1.98],[x,1.62,-1.98],.125);
        b.rod(top,[x,1.62,-1.98],[x+.68,1.62,-1.98],.125);
      }
    }
    b.box(side,[0,-1.24,-.4],[9.2,.30,4.0]);
  });
  lightScene(scene,null,{sky,fog:hills,ground:side,sun,bounce:top});
}

function floor(scene,x,y,width,palette,z=0,depth=2.15) {
  const [,hills,top,side]=palette;
  build(scene,b=>{
    b.box(side,[x,y-.37,z],[width,.72,depth]);
    b.box(top,[x,y-.058,z],[width+.02,.12,depth+.025]);
    for(let i=0;i<Math.ceil(width/.45);i++){
      const u=x-width/2+(i+.5)*width/Math.ceil(width/.45);
      b.rock(hills,[u,y-.28,z+depth*.48],[.24,.13,.084],[0,0,i*.44]);
    }
  });
}

function track(scene,x,y,z,width=.94) {
  const platform=group(scene,[x,y,z]);
  build(platform,b=>{
    b.box('#695d58',[0,-.19,0],[width,.33,.84]);
    for(let i=0;i<7;i++) b.box(i%2?'#bc8d61':'#ad7b55',[0,-.042,(i-3)*.126],[width,.084,.120]);
    for(const side of [-1,1]) b.box('#5b6e70',[side*(width*.5-.04),-.11,0],[.10,.12,.89]);
  });
  return platform;
}

function crossings(scene,stage,palette) {
  floor(scene,-2.91,ground,2.79,palette);
  floor(scene,2.91,ground,2.79,palette);
  const sections=3;
  const width=3.07/sections;
  const boards=[];
  for(let i=0;i<sections;i++){
    const x=(i-(sections-1)/2)*width;
    const deck=track(scene,x,ground,.03,width+.008);
    const ice=stage.id==='11';
    if(ice) {
      deck.children[0].visible=false;
      build(deck,b=>{
        b.box('#8ccfd8',[0,-.125,0],[width,.25,1.06]);
        b.box('#b7e2e2',[0,-.026,0],[width-.019,.057,1.04]);
      });
    }
    boards.push(deck);
  }
  const keys={
    '11':['ice1','ice2','ice3'],'16':['left',null,'right'],'19':['left','middle','right'],'49':['bridge','bridge','bridge'],
  }[stage.id];
  let openings=boards.map(()=>0);
  return f=>{
    const v=f.game?.state.values ?? {};
    for(const [i,deck] of boards.entries()){
      const target=keys[i] ? clamp((v[keys[i]]??0)/(stage.id==='16'?2:1)) : clamp(((v.left??0)+(v.right??0))/4);
      openings[i]=follow(openings[i],target,f,8);
      const amount=Math.max(openings[i],ease(f.run/.25));
      deck.position.y=ground-(1-amount)*(stage.id==='11'?.65:.46);
      deck.rotation.z=(1-amount)*(stage.id==='19'?.68:.54)*(i%2?1:-1);
    }
    return {x:-2.58,y:ground,start:.28};
  };
}

function slope(scene,stage,palette) {
  floor(scene,-2.72,ground,3.18,palette);
  floor(scene,3.03,upper,2.46,palette);
  const rise=group(scene,[-1.13,ground,0]);
  const len=2.94, height=upper-ground;
  const color=stage.id==='46'?'#7fa253':palette[2];
  build(rise,b=>{
    b.add(profile([[0,-.29],[len,-.29],[len,height],[0,0]],1.22,0),color);
    for(let i=1;i<8;i++){
      const x=len*i/8;
      b.box(palette[3],[x,height*i/8-.10,.614],[.24,.095,.075],[0,0,.26]);
    }
  });
  const y=x=>mix(ground,upper,clamp((x+1.13)/len));
  let built=0;
  return f=>{
    const v=f.game?.state.values ?? {};
    const goal=stage.id==='46'?(v.water??0)*.5:((v.short??0)+(v.middle??0)+(v.long??0))/3;
    built=follow(built,goal,f,7);
    rise.scale.x=Math.max(.001,Math.max(built,ease(f.run/.23)));
    return {x:-2.60,y,start:.26};
  };
}

function elevator(scene,stage,palette,gondola) {
  const x=gondola?-2.18:-1.93;
  const exitY=gondola?ground:upper;
  floor(scene,gondola?1.34:1.53,exitY,gondola?5.91:5.52,palette);
  const cabin=track(scene,x,ground,0,1.20);
  build(scene,b=>{
    for(const side of [-1,1]){
      b.rod('#80796e',[x+side*.48,-1.0,-.43],[x+side*.48,2.77,-.43],.035);
      b.box(palette[3],[x+side*.48,2.52,-.40],[.14,.10,.16]);
    }
    if(gondola) {
      b.rod('#666775',[-4.26,2.65,-.28],[.90,2.34,-.28],.038);
      b.box('#ceba8e',[x,-.073,0],[1.23,.145,.89]);
    }
  });
  let y=gondola?1.7:ground, drift=0;
  return f=>{
    const s=f.game?.state ?? {}, v=s.values ?? {};
    const next=gondola?1.70:stage.id==='34'?ground+Math.min(1.62,(s.rise??0)*.66):ground+(v.winch??v.foam??0)*.38;
    const fraction=gondola?ease(f.outcome/.35):ease(f.run/.23);
    y=follow(y,mix(next,gondola&&f.failed?-.65:exitY,fraction),f,12);
    const goal=f.won?ease(f.run/.24):0;
    drift=follow(drift,goal,f,10);
    cabin.position.set(x+(gondola?0:.38)*drift,y,0);
    return {x,y,rideX:gondola?0:.38*drift*(1-ease((f.run-.30)/.42)),start:gondola?.43:.30};
  };
}

function afloat(scene,stage,palette,field) {
  const room=field==='rooms', dock=field==='dock';
  // The moving craft meets the left edge of the landing before the performer steps off.
  const x=room?-2.87:dock?-.22:-2.08;
  const landing=room?1.06:dock?1.90:1.02;
  floor(scene,(landing+4.39)/2,ground,4.39-landing,palette);
  if(dock){
    floor(scene,-2.73,dockRoom,3.19,palette);
    build(scene,b=>b.add(profile([[-1.14,ground-.19],[.06,ground-.19],[.06,ground],[-1.14,dockRoom]],1.14,0),palette[2]));
    floor(scene,.79,ground,1.57,palette,0,1.15);
    for(const pill of [-.38,.58,1.43]) build(scene,b=>b.rod('#6d6259',[pill,-.75,.5],[pill,ground,.5],.09));
  }
  if(room){
    for(const col of [-4.32,.25]) build(scene,b=>{
      b.box(palette[3],[col,.05,-1.16],[.16,2.6,.28]);
      b.box(palette[2],[col,.48,-1.03],[.20,.13,.52]);
    });
  }
  const boat=makeBoat(scene,x,ground,0);
  if(dock){
    boat.position.x=2.36;
    boat.position.z=.88;
  }
  let sail=0,y=ground,walker=-2.53;
  return f=>{
    const v=f.game?.state.values ?? {};
    const drifts=room?3.07:2.46;
    const transfer=room ? (v.transfer??0)*.47 : 0;
    sail=follow(sail,Math.max(transfer,ease(f.run/.25)),f,room?5:9);
    const sway=f.reduced?0:Math.sin(f.time*2.7)*.035*(1-ease(f.run*3));
    y=follow(y,ground+sway+(room&&!v.drain?(v.transfer??0)*.11:0),f,10);
    if(dock){
      walker=follow(walker,v.drain?.97:-2.53,f,4);
      const sailAway=ease((f.run-.72)/.28);
      const boarding=walkProgress(f.run,.20,.69);
      boat.position.set(2.48+1.42*sailAway,ground,.82+.48*sailAway);
      boat.rotation.z=sway*(1-boarding)*1.7;
      const dockFloor=position=>mix(dockRoom,ground,clamp((position+1.14)/1.2));
      return {x:walker,y:dockFloor,step:boarding,exitX:2.48,exitZ:.82,rideX:1.42*sailAway,rideZ:.48*sailAway};
    }
    boat.position.set(x+sail*drifts,y,0);
    boat.rotation.z=0;
    const rideX=sail*drifts*(1-walkProgress(f.run,.31,.92));
    return {x,y,rideX,start:.31};
  };
}

function twinLift(scene,palette) {
  const left=track(scene,-2.48,ground,0,2.31);
  const right=track(scene,.85,ground,0,2.26);
  const bridge=track(scene,-.79,ground,0,1.10);
  floor(scene,3.17,upper,2.43,palette);
  let l=ground,r=ground,x=-2.53,extended=0;
  return f=>{
    const v=f.game?.state.values ?? {};
    l=follow(l,v.left?.57:ground,f,7);
    const alreadyAboard=x>-.19;
    const raise=v.right===2 && (alreadyAboard || f.run>.63);
    r=follow(r,raise?upper:v.right?.57:ground,f,7);
    extended=follow(extended,v.join?1:0,f,8);
    left.position.y=l;
    right.position.y=r;
    bridge.position.y=.57;
    bridge.scale.x=Math.max(.01,extended);
    if(!f.won) x=follow(x,v.join?.86:-2.53,f,2.7);
    else x=follow(x,.86,f,5);
    // The right platform stays low until the character reaches it.
    const floorAt=position=>mix(mix(l,r,ease((position+.41)/.30)),upper,ease((position-1.86)/.44));
    const step=walkProgress(f.run,.11,.41)*.55+walkProgress(f.run,.49,.94)*.45;
    return {x,y:floorAt,step};
  };
}

function grounds(scene,stage,palette) {
  const f=stage.world.field;
  if(f==='crossing') return crossings(scene,stage,palette);
  if(f==='ramp') return slope(scene,stage,palette);
  if(f==='lift'||f==='gondola') return elevator(scene,stage,palette,f==='gondola');
  if(f==='boat'||f==='rooms'||f==='dock') return afloat(scene,stage,palette,f);
  if(f==='twin') return twinLift(scene,palette);
  floor(scene,0,ground,8.52,palette,0,f==='team'?3.10:2.13);
  if(f==='team') build(scene,b=>{
    for(const x of [-2.60,1.66]) ledge(b,x,ground,-.88,1.57,1.21,false,1.13);
  });
  if(f==='tilt') {
    const deck=track(scene,0,ground+.09,-.52,2.81);
    let turn=0;
    return frame=>{
      const {left=0,right=0}=frame.game?.state.values ?? {};
      const lean=frame.game?.state.lean ?? (right>left?1:0);
      turn=follow(turn,(lean?.19:-.19)*(1-frame.run),frame);
      deck.rotation.z=turn;
      return {x:-2.59,y:ground,z:.33,start:.25};
    };
  }
  return ()=>({x:-2.61,y:ground,start:.24});
}

const highFields=new Set(['ramp','twin','lift']);
const waterThreats=new Set(['water','wave','jet','foam','melt']);
const chaseThreats=new Set(['dog','crab','brush','cart','plow','search','insects']);

export function createLevelWorld(stage) {
  const {theme,hazard,field,props}=stage.world;
  const palette=colors[theme];
  const scene=new THREE.Scene();
  backdrop(scene,theme,palette);
  const place=grounds(scene,stage,palette);
  const chase=chaseThreats.has(hazard);
  const exitY=highFields.has(field)?upper:ground;
  const open=field==='dock' ? null : gate(scene,exitX,exitY,-.28,.90);
  const water=waterThreats.has(hazard);
  build(scene,b=>{
    if(theme==='garden'||theme==='forest'||theme==='mill'||theme==='beach') {
      for(const x of [-3.76,3.91]){
        fern(b,x,x>0?exitY:ground,-.57,.72);
        flowers(b,x+.24,x>0?exitY:ground,.67,.70);
      }
    } else {
      lantern(b,-3.72,field==='dock'?dockRoom:ground,-.52,.88);
      lantern(b,3.98,exitY,-.64,.88);
    }
  });
  const hazardStep=stageHazard(scene,hazard,{field,dockRoom});
  const moveProp=props.map((prop,i)=>{
    const x=stage.id==='33' ? [0,-1.8,-.63,.63,1.8][i] : field==='dock' ? (prop[0]==='rope' ? .86 : -2.93) : props.length===1 ? .35 : mix(-2.93,2.72,i/(props.length-1));
    const y=field==='dock'&&x<0 ? dockRoom : highFields.has(field)&&x>1 ? exitY : ground;
    return stageProp(scene,prop,x,y,stage.id==='33' && i===0?-.94:-1.14-(i%2)*.17);
  });
  const char=createChameleon(scene);
  const perform=createPerformer(char);
  const companion=field==='team'?createPerformer(createChameleon(scene)):null;
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,60);
  camera.position.set(.94,4.25,12.6);
  camera.lookAt(0,.91,0);
  const action=chase?'depot':water?'drain':field==='lift'?'well':hazard==='roof'?'hall':'canyon';
  let teamX=1.10;
  let firstX=-2.58;
  return {
    scene,camera,
    animate(frame) {
      const f=frame.reduced?{...frame,time:0,response:0}:frame;
      const v=f.game?.state.values ?? {};
      const {x,y,z=.04,rideX=0,rideZ=0,exitX:destination=exitX,exitZ=-.27,start=.24,
        step=walkProgress(f.run,start,.925)}=place(f);
      open?.(ease(f.run*3.25));
      hazardStep(f,ground);
      for(const move of moveProp) move(f);
      const pace=field==='boat'||field==='rooms'?0:field==='lift'||field==='gondola'?.17:-.36;
      if(companion) firstX=follow(firstX,v.left?-1.71:-2.59,f,4);
      perform(f,{
        x:companion?firstX:x,y,z,size:.86,action,pace,rideX,rideZ,
        exitX:companion?3.59:destination,exitZ:companion?.54:exitZ,
        retreat:field==='boat'||field==='rooms'?null:[-.20,.13],
        step,
      });
      if(companion) {
        teamX=follow(teamX,v.right?1.68:1.01,f,3.8);
        companion(f,{x:teamX,y:ground,z:-.93,size:.67,exitX:3.15,exitZ:-1.13,angle:-.28,
          action:'hall',pace:-.21,step:walkProgress(f.run,.32,.97)});
      }
    },
    resize(aspect) {
      const height=Math.max(4.13,9.12/aspect);
      Object.assign(camera,{top:height/2,bottom:-height/2,left:-height*aspect/2,right:height*aspect/2});
      camera.updateProjectionMatrix();
    },
  };
}
