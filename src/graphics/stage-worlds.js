import { THREE, TAU, build, group, profile, ease, mix, clamp, enamel, luminous } from './mesh.js';
import { brickWall, fern, flowers, gate, grotto, lantern, ledge, lightScene, liquid, mountains } from './scenery.js';
import { createChameleon } from './chameleon.js';
import { robotSwitches, robotTrack } from '../stages.js';

function follow(value,target,dt,snap) {
  return snap ? target : mix(value,target,1-Math.exp(-13*dt));
}

function movingParticles(parent,name,count,color,radius) {
  const geometry = new THREE.IcosahedronGeometry(radius,0);
  const mesh = new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color}),count);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.ownMaterial = true;
  parent.add(mesh);
  const particle = new THREE.Object3D();
  return (visible,move) => {
    mesh.visible = visible;
    if (!visible) return;
    for (let i=0;i<count;i++) {
      move(particle,i);
      particle.updateMatrix();
      mesh.setMatrixAt(i,particle.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// A step stays on the current platform. Gestures turn toward the threat or device.
const gestures = {
  home: t => ({look:-.44, tilt:.14, gesture:.78+.60*Math.sin(t*5.4)}),
  drain: t => ({look:-.41+.31*Math.sin(t*1.35),tilt:-.28+.29*Math.cos(t*1.9),gesture:.55+.41*Math.sin(t*2.3)}),
  well: t => ({look:-.25+.30*Math.sin(t*1.35),tilt:.37+.27*Math.sin(t*2.0),gesture:.66+.43*Math.cos(t*2.6)}),
  depot: t => ({look:-.69+.23*Math.cos(t*1.65),tilt:-.20+.13*Math.sin(t*2.7),gesture:.49+.35*Math.sin(t*2.35)}),
  hall: t => ({look:-.26-.23*Math.sin(t*1.7),tilt:.45+.19*Math.cos(t*2.5),guard:.49+.33*Math.sin(t*2.2)}),
  canyon: t => ({look:-.24+.15*Math.sin(t*1.5),tilt:.17*Math.cos(t*2.6),guard:.45+.37*Math.sin(t*3.6)}),
};

function stand(character,f,{x,y,z=0,size=.80,angle=-.38,distance=0,step=0,crouch=0,action,pace=0}) {
  const t = f.time;
  const cycle = t*.23;
  const turn = cycle%1;
  const excursion = (1-Math.cos(turn*TAU))*.5;
  const failure = f.failed ? (f.outcome ?? 0) : 0;
  const activity = f.reduced ? 0 : (1-ease(f.run*3.2))*(1-ease(failure*2.5));
  const idleWalk = Math.abs(Math.sin(turn*TAU))*.83*activity;
  const travel = (2*Math.floor(cycle)+(turn<.5 ? excursion : 2-excursion))*Math.abs(pace);
  const walk = Math.min(1,Math.sin(Math.PI*step)*3.2);
  const walkingStride = step>0 ? distance*4.3/size : travel*20/size;
  const motion = gestures[action](t);
  const wave = key => (motion[key] ?? 0)*activity*Math.max(.25,1-idleWalk*.6);
  const recoiling = Math.sin(Math.PI*failure)*.12;
  character.root.position.set(x+pace*excursion*activity,y-.015*size,z+recoiling);
  character.root.rotation.y = angle + activity*(-.37*Math.sin(turn*TAU) + .17*Math.sin(t*1.73));
  character.root.scale.setScalar(size);
  character.pose({
    time:t,walk:f.reduced ? 0 : Math.max(walk,idleWalk), stride:walkingStride,
    danger:f.progress, look:wave('look'),tilt:wave('tilt'),gesture:wave('gesture'),guard:wave('guard'),crouch,
    response:f.response ?? 0,defeat:ease(failure),
    celebration:f.won ? ease((f.run-.87)/.13)*(.66+.20*Math.sin(t*5)) : 0,
  });
}

function home(scene,character) {
  const water=grotto(scene);
  return f=>{
    water(-.86,f.time);
    stand(character,f,{x:-.30,y:0,z:.24,size:1.06,angle:-.65,action:'home',pace:.68});
  };
}

function drain(scene,character) {
  mountains(scene);
  build(scene,b=>{
    ledge(b,2.36,.28,-.12,4.60,2.32);
    ledge(b,-3.35,-.56,-1.23,2.90,1.94);
    brickWall(b,-4.10,-.5,-2,4,5,['#81947e','#8ea48d','#758f80'],.6,.42);
    // Flanged outlet, with an open, dark bore facing the chamber.
    b.rod('#537c71',[-4.17,1.84,-1.70],[-2.75,1.84,-.98],.32,.32,18);
    b.tube('#528378',[[-3.06,1.84,-1.14],[-2.68,1.84,-.93],[-2.50,1.61,-.75],
      [-2.48,1.42,-.72]],.307,17,16);
    b.cylinder('#ae9d61',[-2.48,1.42,-.72],.376,.376,.14,undefined,20);
    b.cylinder('#243e39',[-2.48,1.34,-.72],.255,.255,.03);
    for(let i=0;i<8;i++) {
      const a=i*TAU/8;
      b.cylinder('#d3bb7c',[-2.48+Math.cos(a)*.32,1.498,-.72+Math.sin(a)*.32],.034,.034,.03,undefined,6);
    }
    // Float staff, the red top notch is level with the ledge.
    b.box('#d4c998',[-.12,-.61,.68],[.12,2.01,.10]);
    for(let i=0;i<7;i++) b.box(i===6?'#da6346':'#5d6a54',[-.10,-1.45+i*.28,.742],[.10,.032,.018]);
    fern(b,3.93,.28,-.79,.78);
    flowers(b,2.96,.28,.72,.66);
    fern(b,-3.88,-.52,-.50,.65);
    b.box('#6c8076',[.79,-.54,1.04],[.92,.65,.14]);
    for(let i=0;i<5;i++) b.box('#273e3e',[.48+i*.157,-.53,1.127],[.072,.43,.035]);
  });
  const open=gate(scene,3.45,.28,-.25,1.23);
  const surface=liquid(scene,19,9,0,-.24,['#258e98','#63b5ac']);
  const cascade=group(scene,[-2.48,1.36,-.72]);
  build(cascade,b=>{
    for(let i=0;i<6;i++) {
      const a=i*TAU/6;
      const x=Math.cos(a)*.13,z=Math.sin(a)*.13;
      b.tube(i%2?'#78d8cd':'#4cbcb6',[[x,0,z],[x*1.08,-.28,z*1.08],[x*1.30,-.68,z*1.22],
        [x*1.65,-1,z*1.68]],t=>.074+.027*t,12,7);
    }
  },enamel);
  const foam=group(scene);
  build(foam,b=>{
    for(let i=0;i<9;i++) {
      const a=i*TAU/9;
      b.ball('#c1ede0',[Math.cos(a)*.37,0,Math.sin(a)*.31],[.128,.065,.105]);
    }
  });
  const droplets = movingParticles(scene,'water droplets',20,'#b9f4e9',.082);
  return f=>{
    const y=mix(-1.52,.30,f.progress)-f.run*1.34;
    surface(y,f.time);
    cascade.scale.y=1.36-y;
    cascade.rotation.y=f.time*2.9;
    foam.position.set(-2.48,y+.025,-.72);
    foam.rotation.y=f.time*2.3;
    foam.scale.setScalar(1+.21*Math.sin(f.time*5.2));
    droplets(true,(drop,i)=>{
      const t = (f.time*(1.12+i%3*.16)+i*.317)%1;
      const angle = i*2.4;
      const splash = i>=12;
      const spread = splash ? .20+.61*t : .08+.24*t;
      const height = splash ? y+.72*t*(1-t)*4 : mix(1.33,y,t*t);
      drop.position.set(-2.48+Math.cos(angle)*spread,height,-.72+Math.sin(angle)*spread);
      drop.scale.set(1-t*.42,splash ? .90 : 1.65,1-t*.42);
    });
    const step=ease(f.run);
    open(ease(f.run*2.3));
    stand(character,f,{x:.83+step*2.43,y:.285,z:.28-step*.32,size:.82,distance:step*2.43,action:'drain',pace:.57,
      step});
  };
}

function well(scene,character,camera) {
  const baseEyeY=camera.position.y;
  // Section through the masonry leaves the front of the well open.
  build(scene,b=>{
    const tones=['#728195','#83929a','#677585','#94a19b'];
    for(let j=0;j<7;j++) for(let i=0;i<=12;i++) {
      const a=.04+(i+(j%2)*.35)*Math.PI/12.85;
      const x=-.47+2.53*Math.cos(a),z=-2.22*Math.sin(a);
      b.box(tones[(i+j*3)%tones.length],[x,-1.43+j*.42,z],[.64,.406,.35],[0,a-Math.PI/2,0]);
      if(j===6) b.box('#a6ae9b',[x,1.30,z],[.72,.13,.47],[0,a-Math.PI/2,0]);
    }
    ledge(b,2.73,1.28,-.1,3.18,1.65,false,2.95);
    for(const x of [-3.03,.77]) {
      b.box('#81715a',[x,-.02,-.55],[.11,3.52,.11]);
      for(let i=0;i<5;i++) b.box('#b7a17e',[x,-1.32+i*.58,-.55],[.17,.066,.16]);
    }
    fern(b,3.83,1.28,-.38,.72);
    lantern(b,-2.73,.92,-.71,.77);
    lantern(b,1.88,1.82,-.88,.72);
  });
  const open=gate(scene,3.05,1.28,-.37,1.0);
  const surface=liquid(scene,4.79,4.32,-.47,.19,['#306580','#63a9be'],true);
  const platform=group(scene);
  platform.name='well platform';
  build(platform,b=>{
    for(let i=0;i<7;i++) {
      b.box(i%2?'#b58554':'#c19866',[-.84+i*.28,-.072,.06],[.267,.15,1.04]);
    }
    for(const z of [-.31,.41]) b.box('#72553e',[0,-.20,z],[2,.12,.15]);
    for(const x of [-.81,.81]) {
      b.cylinder('#c7ab6d',[x,.05,.46],.069,.083,.11);
      b.cylinder('#c7ab6d',[x,.05,-.34],.069,.083,.11);
    }
  });
  const balloons=[];
  const colors=['#f18b69','#6fc4d1','#e8bf5a','#aa8cc9'];
  for(let i=0;i<4;i++) {
    const x=[-.82,.83,-1.04,1.01][i],z=[.37,-.26,-.28,.34][i];
    const anchor=group(platform,[x,0,z]);
    const length=[1.36,1.55,1.93,1.88][i];
    const spread=[-.14,.15,-.76,.68][i];
    anchor.name='balloon '+(i+1);
    build(anchor,b=>{
      b.tube('#d6c8a0',[[0,0,0],[spread*.57,length*.46,0],[spread,length,0]],.015,10,6);
      b.cylinder(colors[i],[spread,length+.027,0],.04,.078,.08);
      b.ball(colors[i],[spread,length+.36,0],[.242,.36,.242],undefined,true);
      b.ball('#fff0c6',[spread-.071,length+.48,.187],[.047,.082,.014],[0,.1,-.28]);
    },enamel);
    balloons.push(anchor);
  }
  let height=0;
  return f=>{
    const count=f.game.state.balloons;
    height=follow(height,count,f.dt,f.snap || f.run===1);
    const top=-.47+height*.4375;
    const swayWeight = (1-ease(f.run*2.5))*(1-ease(f.outcome ?? 0));
    const bob = .077*Math.sin(f.time*3.8)*swayWeight;
    const sweep = .105*Math.sin(f.time*2.4)*swayWeight;
    camera.position.y=baseEyeY+height*.40;
    const step=ease((f.run-.20)/.76);
    platform.position.set(.03+sweep,top+bob,.15);
    for(const [i,balloon] of balloons.entries()){
      const inflation=clamp(height-i);
      balloon.visible=inflation>.01;
      balloon.scale.setScalar(Math.max(.01,inflation));
      balloon.rotation.z=.15*Math.sin(f.time*2.6+i)+.045*Math.sin(f.time*4.2+i);
      balloon.rotation.x=.10*Math.sin(f.time*2.0+i*.74);
    }
    surface(mix(-1.42,top-.022,f.progress),f.time);
    open(ease(f.run*2));
    stand(character,f,{x:-.15+step*3.0+sweep*(1-step),y:mix(top+bob,1.28,step),z:.31-step*.45,size:.68,
      distance:step*3.0,action:'well',pace:.29,step});
  };
}

const arrow=profile([[.40,0],[.015,.226],[.015,.096],[-.28,.096],[-.28,-.096],[.015,-.096],[.015,-.226]],.075,.02);
const lightning=profile([[.02,.31],[-.21,-.02],[-.045,-.015],[-.10,-.32],[.235,.095],[.04,.072]],.04,.012);
const trackPoint=([x,y])=>[(x-2.5)*1.24,(y-1.72)*1.22];
const numberLines=[
  [[[0,-.13],[0,.13]]],
  [[[-.07,.12],[.08,.12]],[[.08,.12],[.08,0]],[[.08,0],[-.07,0]],[[-.07,0],[-.07,-.12]],[[-.07,-.12],[.08,-.12]]],
  [[[-.07,.12],[.08,.12]],[[.08,.12],[.08,-.12]],[[-.055,0],[.08,0]],[[-.07,-.12],[.08,-.12]]],
];

function depot(scene,character) {
  build(scene,b=>{
    ledge(b,0,-.02,0,8.5,4.98,false,.58);
    brickWall(b,0,-.1,-2.6,9,4,['#a59b84','#918f80','#a5a390']);
    for(const [x,z] of [[-3.6,-2.08],[2.4,-2.01],[3.46,-2.00],[-3.74,1.65]]) {
      b.box('#ac8057',[x,.32,z],[.72,.68,.63]);
      b.box('#d5ab79',[x,.33,z+.324],[.58,.078,.04],[0,0,.63]);
      for(const dx of [-.29,.29]) b.box('#886747',[x+dx,.32,z+.32],[.058,.62,.055]);
    }
    lantern(b,3.5,1.34,-2.20,1);
    for(const [a,n] of robotTrack) {
      const [x,z]=trackPoint(a),[nx,nz]=trackPoint(n);
      const horizontal=z===nz;
      const length=Math.hypot(nx-x,nz-z);
      for(const side of [-1,1]) {
        b.box('#596c69',[(x+nx)/2+(horizontal?0:side*.13),.045,(z+nz)/2+(horizontal?side*.13:0)],
          horizontal?[length+.04,.071,.064]:[.064,.071,length+.04]);
      }
      for(let j=1;j<=3;j++) b.box('#846b50',[mix(x,nx,j/4),.012,mix(z,nz,j/4)],
        horizontal?[.10,.055,.41]:[.41,.055,.10]);
    }
  });
  const open=gate(scene,3.48,0,-.20,.81);
  const signs=robotSwitches.map((cell,i)=>{
    const [x,z]=trackPoint(cell);
    build(scene,b=>{
      b.cylinder('#735b41',[x,.083,z],.33,.37,.12,undefined,20);
      b.cylinder('#dfb75e',[x,.157,z],.278,.31,.05);
      const nx=x-.34,nz=z-.30;
      b.box('#5f5447',[nx,.12,nz],[.32,.32,.09],[-.36,0,0]);
      for(const [a,stop] of numberLines[i]) {
        b.rod('#ffdf96',[nx+a[0],.14+a[1],nz+.075],[nx+stop[0],.14+stop[1],nz+.075],.024,.024,7);
      }
    });
    const pivot=group(scene,[x,.215,z]);
    pivot.name='switch '+(i+1);
    build(pivot,b=>b.add(arrow,'#4c443d',[0,0,0],[.64,.64,.65],[-Math.PI/2,0,0]));
    return pivot;
  });
  const [chargeX,chargeZ]=trackPoint([3,3]);
  build(scene,b=>{
    b.box('#4a7566',[chargeX,.067,chargeZ],[.94,.17,.86]);
    b.add(lightning,'#ffdc76',[chargeX,.167,chargeZ],[1.12,1.12,1],[-Math.PI/2,0,0]);
  });
  const robot=group(scene);
  robot.name='cleaning robot';
  build(robot,b=>{
    b.cylinder('#37464b',[0,.17,0],.34,.31,.20);
    b.cylinder('#b8c4b2',[0,.32,0],.286,.33,.19);
    b.ball('#cfcbc0',[0,.41,0],[.27,.13,.25]);
    b.box('#405657',[.03,.35,.271],[.32,.105,.063]);
    for(const x of [-.052,.105]) b.ball('#f6cf62',[x,.359,.309],[.033,.029,.015]);
  },enamel);
  const brush=group(robot,[0,.13,.36]);
  brush.name='sweeper brush';
  build(brush,b=>{
    b.cylinder('#dc9864',[0,0,0],.087,.092,.13);
    for(let i=0;i<5;i++) {
      const a=i*TAU/5;
      b.rod('#f7ca83',[Math.cos(a)*.048,-.04,Math.sin(a)*.048],
        [Math.cos(a)*.238,-.075,Math.sin(a)*.238],.024);
    }
  });
  const scanner=group(robot,[0,.55,0]);
  scanner.name='robot scanner';
  build(scanner,b=>{
    b.cylinder('#5f7e78',[0,.043,0],.132,.146,.086);
    b.ball('#70fff1',[.106,.062,0],[.068,.053,.053]);
    b.rod('#b4f6e0',[.045,.105,0],[.194,.105,0],.021);
  },luminous);
  let [robotX,robotZ]=trackPoint([0,1]);
  const turns=[0,3,0];
  const previous=turns.slice();
  return f=>{
    const state=f.game.state;
    const [tx,tz]=trackPoint(state.robot);
    robotX=follow(robotX,tx,f.dt,f.snap);
    robotZ=follow(robotZ,tz,f.dt,f.snap);
    const active = state.charged ? 1-ease(f.run*2.5) : 1;
    robot.position.set(robotX,.04+Math.abs(Math.sin(f.time*7.5))*.043*active,robotZ);
    robot.rotation.z = Math.sin(f.time*8.2)*.082*active;
    brush.rotation.y = f.reduced ? 0 : (brush.rotation.y+f.dt*18*active)%TAU;
    scanner.rotation.y = f.reduced ? 0 : (scanner.rotation.y+f.dt*4.2*active)%TAU;
    scanner.scale.setScalar(.92+.12*Math.sin(f.time*6)*active);
    signs.forEach((pivot,i)=>{
      if (previous[i]!==state.switches[i]) {
        turns[i]+=(state.switches[i]-previous[i]+4)%4;
        previous[i]=state.switches[i];
      }
      pivot.rotation.y=follow(pivot.rotation.y,-turns[i]*Math.PI/2,f.dt,f.snap);
    });
    open(f.run);
    const step=ease((f.run-.14)/.80);
    stand(character,f,{x:1.90+step*1.44,y:.045,z:.39-step*.42,size:.61,
      distance:step*1.44,action:'depot',pace:.35,step});
  };
}

function hall(scene,character) {
  build(scene,b=>{
    ledge(b,0,0,.02,8.8,3.2,false,1.14);
    brickWall(b,0,0,-1.86,9,7,['#909b8a','#a1a792','#899988']);
    for(const x of [-3.56,-.64,2.65]) {
      b.box('#7f897d',[x,1.39,-1.5],[.26,2.78,.36]);
      b.box('#a69e79',[x,2.6,-1.5],[.50,.24,.51]);
    }
    for(const x of [-3.31,2.19]) lantern(b,x,1.02,-1.20,.79);
    for(const x of [-2.47,2.45]) {
      b.cylinder('#655f50',[x,.12,.56],.32,.38,.24,undefined,12);
      b.cylinder('#a08d5d',[x,.255,.56],.255,.29,.11,undefined,12);
    }
  });
  const open=gate(scene,3.70,.02,-.42,.96);
  const halves=[-1.53,1.52].map((x,i)=>{
    const slab=group(scene,[x,0,0]);
    slab.name='ceiling '+(i+1);
    build(slab,b=>{
      b.box('#68756c',[0,.15,-.05],[3.02,.30,2.35]);
      b.box('#a7a887',[0,.035,-.05],[3.06,.082,2.40]);
      for(let j=0;j<4;j++) b.box(j%2?'#89927e':'#949780',[-1.13+j*.75,.20,1.12],[.735,.24,.105]);
      b.box('#c0a76e',[i===0?1.35:-1.35,.12,1.19],[.18,.23,.10]);
    });
    const post=group(scene,[i===0?-2.47:2.45,.26,.56]);
    post.name='support '+(i+1);
    build(post,b=>{
      b.cylinder('#ad804b',[0,.5,0],.172,.217,1,undefined,12);
      for(const y of [.11,.52,.92]) b.cylinder('#e1bc71',[0,y,0],.23,.23,.052,undefined,12);
    });
    return {slab,post};
  });
  const latch=group(scene,[.34,0,1.20]);
  build(latch,b=>{
    b.box('#ce9f56',[0,0,0],[.72,.102,.12]);
    b.box('#f5cd76',[.24,.014,.063],[.14,.17,.062]);
  },enamel);
  const grit = movingParticles(scene,'falling ceiling dust',19,'#dfc499',.043);
  return f=>{
    const {supports,gap}=f.game.state;
    const wobble = f.won ? 0 : .022 + .043*Math.abs(f.response ?? 0);
    const heights=halves.map(({slab,post},i)=>{
      const current=gap[i]*.45+.22;
      const secured=mix(current,1.30,ease(f.run*2.2));
      slab.position.y=follow(slab.position.y,secured,f.dt,f.snap);
      slab.rotation.z = wobble*Math.sin(f.time*7.2+i*.84);
      post.scale.y=follow(post.scale.y,Math.max(.065,supports[i]*.52),f.dt,f.snap);
      return slab.position.y;
    });
    grit(!f.won,(rock,i)=>{
      const side = i%2;
      const age = (f.time*(.82+i%3*.12)+i*.337)%1;
      const x = (side===0?-1:1)*( .20+(i*.47)%2.45);
      rock.position.set(x+.18*Math.sin(age*6+i),mix(heights[side]+.095,.09,age*age),1.01+(i%4)*.095);
      rock.rotation.set(age*4+i,age*6,age*5);
      rock.scale.setScalar((.55+(i%4)*.24)*(1-age*.54)*(1+Math.abs(f.response ?? 0)));
    });
    latch.position.y=heights[1]+.13;
    latch.position.x=mix(.40,.04,ease(f.run*3));
    open(ease(f.run*2));
    const step=ease((f.run-.16)/.82);
    const crouch=clamp((1.70-Math.min(...heights))/.48);
    stand(character,f,{x:-.48+step*4.12,y:.015,z:.27-step*.19 + (f.failed ? ease(f.outcome ?? 0) : 0),size:.68,distance:step*4.12,action:'hall',pace:.57,
      step,crouch});
  };
}

function canyon(scene,character) {
  mountains(scene,true);
  build(scene,b=>{
    ledge(b,-2.77,.20,-.08,3.28,2.62,false,2.46);
    ledge(b,2.84,.20,-.08,3.38,2.62,false,2.46);
    for(const x of [-3.75,3.83]) for(let i=0;i<4;i++) {
      b.rock(i%2?'#975d53':'#ac7262',[x+.30*Math.sin(i*3),.24+i*.41,-1.76],
        [.47-i*.045,.54,.48-i*.04],[0,i*.54,0]);
    }
    for(const x of [-1.18,1.19]) for(const z of [-.46,.56]) {
      b.box('#8e6643',[x,.44,z],[.13,.70,.13]);
      b.ball('#cba46c',[x,.80,z],[.087,.074,.087]);
    }
    b.rod('#637d75',[-4.32,.45,.56],[-2.88,.45,.56],.112);
  });
  const open=gate(scene,3.30,.20,-.30,1.02);
  const lava=liquid(scene,14,8,0,-1,['#df633c','#ffac4d']);
  const wheels=[-3.87,-3.21].map(x=>{
    const pivot=group(scene,[x,.70,.61]);
    pivot.name='valve '+x;
    build(pivot,b=>{
      b.add(new THREE.TorusGeometry(.195,.038,7,18),'#c57648');
      for(let i=0;i<3;i++) {
        const a=i*TAU/3;
        b.rod('#e4ac64',[0,0,0],[.18*Math.cos(a),.18*Math.sin(a),0],.026);
      }
      b.cylinder('#746655',[0,0,-.061],.066,.066,.18,[Math.PI/2,0,0]);
    },enamel);
    return pivot;
  });
  const bridge=group(scene,[-1.16,.19,.03]);
  bridge.name='drawbridge';
  build(bridge,b=>{
    for(let i=0;i<10;i++) {
      b.box(i%2?'#ae7e4f':'#c69b60',[(i+.5)*.237,.018,0],[.22,.11,.97]);
    }
    for(const z of [-.42,.42]) {
      b.rod('#715139',[0,-.052,z],[2.37,-.052,z],.045);
      b.tube('#c3a277',[[0,.38,z],[.67,.24,z],[1.47,.22,z],[2.37,.38,z]],.031,16);
      for(const x of [0,1.18,2.37]) b.rod('#8b6843',[x,0,z],[x,x===1.18?.22:.38,z],.032);
    }
  });
  const flames=group(scene,[.10,-1.48,-.20]);
  flames.name='flames';
  const licks=[];
  for(let i=0;i<8;i++) {
    const a=i*2.4;
    const base=group(flames,[Math.cos(a)*.60,0,Math.sin(a)*.37]);
    build(base,b=>{
      const points=[[0,0,0],[.072,.25,0],[-.07,.57,.005],[.13,.92,-.016],[.15,1.15,0]];
      b.tube('#f28141',points,t=>.156*(1-t)**.86+.005,15,9);
      b.tube('#ffd274',[[.016,0,.118],[.045,.23,.11],[-.006,.43,.075],[.046,.62,.063]],
        t=>.096*(1-t)+.003,10,8);
    },luminous);
    licks.push(base);
  }
  const sparks = movingParticles(scene,'embers',24,'#ffce72',.05);
  const vapor = movingParticles(scene,'extinguishing vapor',12,'#c4ece5',.14);
  let lastValves = 0, cooledAt = -Infinity;
  return f=>{
    const count=f.game.state.valves;
    wheels.forEach((wheel,i)=>{
      wheel.rotation.z=follow(wheel.rotation.z,i<count?Math.PI*.80:0,f.dt,f.snap);
    });
    if (count===2 && lastValves<2 && !f.snap) cooledAt=f.time;
    lastValves=count;
    const burn=count<2;
    flames.visible=burn;
    if (burn) {
      licks.forEach((lick,i)=>{
        const flicker = Math.sin(f.time*7.4+i*1.6);
        const reach = Math.sin(f.time*4.2+i);
        lick.scale.y=(1.39+f.progress*1.10)*(1+.23*flicker+.13*reach);
        lick.scale.x=1+.20*reach;
        lick.rotation.z=.26*Math.sin(f.time*4.5+i);
        lick.position.x=Math.cos(i*2.4)*.60+.15*reach;
      });
    }
    sparks(burn,(spark,i)=>{
      const phase=(f.time*(.51+i%3*.11)+i*.137)%1;
      spark.position.set(Math.sin(i*3.6+phase*3)*(.47+.73*phase),-1.03+phase*(2.3+f.progress),
        -.15+Math.cos(i*2.3)*.45);
      spark.rotation.z=phase*6+i;
      spark.scale.setScalar(.32+Math.sin(phase*Math.PI)*.77);
    });
    const cooling = f.time-cooledAt;
    vapor(!f.reduced && cooling<1.1,(puff,i)=>{
      const age=clamp(cooling/1.1);
      const angle=i*2.4;
      puff.position.set(Math.sin(angle)*(.35+age*.71),-1.12+age*(1.48+i%4*.14),Math.cos(angle)*(.25+age*.24));
      puff.scale.setScalar((1-age)*(.31+.63*Math.sin(age*Math.PI*.86))*(.7+i%3*.28));
    });
    lava(-1.52,f.time);
    bridge.rotation.z=mix(1.31+(burn ? .037*Math.sin(f.time*3.7) : 0),0,ease(f.run/.35));
    open(ease(f.run*1.7));
    const step=ease((f.run-.35)/.65);
    stand(character,f,{x:-2.16+step*5.16,y:.22,z:.13-step*.15,size:.76,distance:step*5.16,action:'canyon',pace:-.65,
      step});
  };
}

const layouts={
  home:{build:home,width:5.6,height:3.05,target:[0,1.13,0],eye:[2.9,3.12,12]},
  '01':{build:drain,width:8.8,height:3.72,target:[0,.48,0],eye:[1.32,2.65,12]},
  '12':{build:well,width:9.15,height:4.5,target:[0,.49,0],eye:[1.22,2.50,12]},
  '25':{build:depot,width:8.9,height:3.92,target:[0,.34,0],eye:[.87,8.6,10.0]},
  '31':{build:hall,width:8.95,height:4.04,target:[0,1.15,0],eye:[.98,2.70,12]},
  '42':{build:canyon,width:8.9,height:3.72,target:[0,.58,0],eye:[1.12,2.95,12]},
};

export function createWorld(id) {
  const layout=layouts[id];
  const scene=new THREE.Scene();
  lightScene(scene,id);
  const character=createChameleon(scene);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,60);
  camera.position.set(...layout.eye);
  camera.lookAt(...layout.target);
  const animate=layout.build(scene,character,camera);
  return {
    scene,camera,
    animate(frame) { animate(frame.reduced ? {...frame,time:0,response:0} : frame); },
    resize(aspect) {
      const height=Math.max(layout.height,layout.width/aspect);
      camera.top=height/2;
      camera.bottom=-height/2;
      camera.left=-height*aspect/2;
      camera.right=height*aspect/2;
      camera.updateProjectionMatrix();
    },
  };
}
