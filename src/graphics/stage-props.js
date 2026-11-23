import { THREE, TAU, build, clamp, ease, enamel, group, luminous, mix } from './mesh.js';
import { fern, lantern } from './scenery.js';

const brass='#d2a965', iron='#526a70', timber='#9d684a', light='#f0d37a';
const ring = new THREE.TorusGeometry(.38,.058,7,24);
const flatCylinder = [Math.PI/2,0,0];

export function makeBoat(parent,x,y,z) {
  const hull=group(parent,[x,y,z]);
  build(hull,b=>{
    b.cylinder('#8d483c',[0,-.20,0],1,.78,.35,undefined,12);
    b.box('#b6724a',[0,-.065,0],[1.91,.14,.92]);
    for(const side of [-1,1]) b.box('#e0a265',[0,.015,side*.47],[1.63,.13,.08]);
    b.box(timber,[-.14,.065,0],[.19,.1,.89]);
  });
  hull.children[0].geometry.scale(.91,1,.57);
  return hull;
}

function wheel(root,kind) {
  const size=kind==='windmill'?.70:.44;
  build(root,b=>{
    b.cylinder(iron,[0,0,0],size*.25,size*.25,.25,flatCylinder);
    for(let i=0;i<(kind==='windmill'?4:8);i++){
      const a=i*TAU/(kind==='windmill'?4:8);
      const x=Math.cos(a),y=Math.sin(a);
      b.rod(brass,[0,0,.03],[x*size,y*size,.03],.043);
      b.box(kind==='fan'?iron:timber,[x*size*.89,y*size*.89,.04],[size*.35,.16,.19],[0,0,a]);
    }
    if(kind!=='windmill') b.add(ring,brass,[0,0,.13],[size/.38,size/.38,.8]);
  },enamel);
}

function pile(root,kind,max) {
  const jobs=[];
  if(kind==='tray'){
    build(root,b=>{
      b.box('#84afb9',[0,.06,0],[.92,.12,.72]);
      for(const side of [-1,1]) {
        b.box('#9cbec5',[0,.14,side*.32],[.92,.12,.08]);
        b.box('#9cbec5',[side*.43,.14,0],[.08,.12,.70]);
      }
    });
    const balls=[-.21,.21].map(x=>{
      const ball=group(root,[x,.24,0]);
      build(ball,b=>b.ball('#eef6ef',[0,0,0],[.17,.17,.17]));
      return ball;
    });
    return (amount)=>{
      balls.forEach((ball,i)=>{
        const step=ease(amount*2-i);
        ball.visible=step>.025;
        ball.scale.setScalar(Math.max(.001,step));
      });
    };
  }
  const color={ice:'#9ee5ee',wool:'#f4e3bb',sandbags:'#caad7c',barrels:'#a6643e',
    weights:'#9fa8a4',pins:'#e7ab59',supply:'#c7955e'}[kind];
  build(root,b=>b.box(kind==='ice'?'#548391':iron,[0,.025,0],[.93,.05,.69]));
  for(let i=0;i<max;i++){
    const part=group(root,[(i%2-.5)*.24,.14+Math.floor(i/2)*.18,(i%2)*.045]);
    build(part,b=>{
      if(kind==='wool' || kind==='sandbags') {
        b.ball(color,[0,.01,0],[.25,.13,.22]);
        if(kind==='wool') for(let j=0;j<4;j++){
          const a=j*TAU/4;
          b.ball(j%2?color:'#fff1d4',[Math.cos(a)*.15,.065,Math.sin(a)*.12],[.12,.09,.14]);
        }
      } else if(kind==='barrels' || kind==='weights') {
        b.cylinder(color,[0,0,0],.17,.17,.27);
        for(const h of [-.085,.085]) b.cylinder(iron,[0,h,0],.181,.181,.038);
      } else {
        b.box(color,[0,0,0],kind==='ice'?[.66,.23,.48]:[.72,.10,.32]);
      }
    });
    jobs.push({part,y:part.position.y});
  }
  return (amount,f)=>{
    for(const [i,{part,y}] of jobs.entries()){
      const step=ease(amount*max-i);
      part.visible=step>.025;
      part.position.y=y+(1-step)*(kind==='pins'?.8:.62);
      part.scale.setScalar(Math.max(.04,step));
    }
  };
}

export function stageProp(parent,[kind,key,max=1],x,y,z) {
  const pedestal=group(parent,[x,y,z]);
  pedestal.name=key ? kind+':'+key : kind;
  const root=group(pedestal);
  let motion;
  if(['ice','wool','sandbags','barrels','weights','pins','supply','tray'].includes(kind)) {
    motion=pile(root,kind,max);
  } else if(['wheel','valve','windmill','gear','fan','rotor','winch','gauge'].includes(kind)) {
    root.position.y=kind==='windmill'?1.40:.68;
    build(pedestal,b=>{
      b.box(iron,[0,.27,-.04],[.2,.54,.25]);
      b.box(timber,[0,.04,0],[.75,.08,.56]);
      if(kind==='windmill') b.box('#997d65',[0,.67,-.30],[.58,1.34,.43]);
    });
    wheel(root,kind);
    let spin=0;
    motion=(amount,f)=>{
      const idle=kind==='wheel'||kind==='fan';
      if(idle) spin+=f.reduced?0:f.dt*(.42+amount*1.9)*(1-.8*f.run);
      let target=-amount*1.8-spin;
      if(kind==='gauge') target=-2.25*amount;
      if(kind==='windmill') target=-(f.game?.turn??0)*Math.PI*.5-f.time*.10*(1-f.run);
      if(kind==='rotor') {
        const facing=-(f.game?.state.door??0)*Math.PI*.5;
        target=root.rotation.z+Math.atan2(Math.sin(facing-root.rotation.z),Math.cos(facing-root.rotation.z));
      }
      root.rotation.z=f.snap?target:mix(root.rotation.z,target,1-Math.exp(-9*f.dt));
    };
  } else if(['curtain','screen','shutter','hatch','sluice','vent','lattice','net','ladder','rail','belt','bridge','balance','beam','post','slab','lift'].includes(kind)) {
    const vertical=['curtain','screen','shutter','vent','lattice','net','ladder','post'].includes(kind);
    root.position.y=vertical?.04:.24;
    build(pedestal,b=>{
      b.box(iron,[0,.035,0],[.97,.07,.53]);
      if(vertical && kind!=='post') for(const side of [-1,1]) b.rod(brass,[side*.47,0,-.01],[side*.47,1.14,-.01],.028);
    });
    build(root,b=>{
      if(['lattice','net','ladder','rail','belt','vent'].includes(kind)){
        for(let i=0;i<6;i++){
          const u=.12+i*.145;
          if(vertical) b.box(kind==='net'?light:iron,[0,u,.04],[.87,.045,.087]);
          else b.box(timber,[(i-2.5)*.15,0,0],[.078,.075,.61]);
        }
        if(vertical) for(const side of [-1,1]) b.box(brass,[side*.36,.50,.07],[.044,1.02,.09]);
        else for(const side of [-1,1]) b.box(iron,[0,.04,side*.22],[1,.05,.047]);
      } else if(kind==='curtain' || kind==='screen') {
        const colors=kind==='curtain'?['#af6554','#c97b61']:['#5c8992','#79a1a1'];
        for(let i=0;i<8;i++) b.box(colors[i%2],[(i-3.5)*.105,.49,Math.sin(i*1.5)*.055],[.121,.97,.06]);
      } else {
        const color=kind==='slab'?'#a1a8a0':kind==='sluice'||kind==='lift'?iron:timber;
        b.box(color,[0,vertical?.48:0,0],kind==='post'?[.13,.97,.14]:vertical?[.83,.94,.105]:[1.02,.16,.59]);
        if(kind!=='post') for(const side of [-1,1]) b.box(brass,[side*.32,vertical?.48:.08,.07],vertical?[.058,.89,.09]:[.065,.06,.45]);
      }
    });
    motion=(amount,f)=>{
      if(kind==='balance') {
        const {left=0,right=0}=f.game?.state.values ?? {};
        root.rotation.z=clamp((left-right)*.125,-.38,.38)*(1-f.run);
      } else if(kind==='curtain'||kind==='screen') root.scale.x=.13+.87*amount;
      else if(['sluice','shutter','ladder','post','lift'].includes(kind)) root.position.y=(kind==='sluice'?.12:.04)+amount*.62;
      else if(['belt','rail','vent'].includes(kind)) root.rotation.x=amount*.85+Math.sin(f.time*3)*.025;
      else root.rotation.z=(vertical?0:-.45)*(1-amount)+amount*(kind==='hatch'?.88:.02);
    };
  } else if(kind==='boat') {
    const boat=makeBoat(root,0,.22,0);
    boat.scale.setScalar(.6);
    motion=(amount,f)=>{
      boat.position.x=.38*(amount+f.run);
      boat.rotation.z=.085*Math.sin(f.time*3.6)*(1-f.run);
    };
  } else {
    build(root,b=>{
      switch(kind){
        case 'fork': case 'pipe':
          b.rod(iron,[-.51,.26,0],[.12,.26,0],.13);
          b.rod(iron,[.07,.26,0],[.47,.58,0],.11);
          b.rod(brass,[.07,.26,0],[.52,.08,0],.105);
          break;
        case 'vat': case 'hourglass': case 'glass':
          b.cylinder(brass,[0,.05,0],.40,.42,.12);
          b.cylinder(kind==='hourglass'?'#dac78c':'#75b7b7',[0,.28,0],.27,.37,.38);
          b.cylinder(brass,[0,.50,0],.36,.34,.12);
          if(kind==='hourglass') b.cylinder('#dfba7c',[0,.72,0],.37,.18,.35);
          break;
        case 'mirror': case 'receiver': case 'porthole': case 'gong':
          b.rod(timber,[0,0,0],[0,.54,0],.063);
          b.cylinder(kind==='gong'?light:'#8bced0',[0,.60,0],.39,.39,.075,flatCylinder);
          b.add(ring,brass,[0,.60,.07]);
          break;
        case 'plant':
          b.cylinder(timber,[0,.16,0],.26,.20,.32);
          fern(b,0,.33,0,.87);
          break;
        case 'shell':
          for(let i=0;i<6;i++) b.ball(['#f0ba9a','#e5a284'][i%2],[(i-2.5)*.10,.22,0],[.16,.29,.24],[0,0,(i-2.5)*.17]);
          break;
        case 'crate': case 'trolley':
          b.box(timber,[0,.31,0],[.77,.58,.71]);
          for(const side of [-1,1]) b.box(brass,[side*.27,.32,.36],[.12,.61,.086]);
          if(kind==='trolley') for(const side of [-1,1]) b.cylinder(iron,[side*.27,.10,.39],.13,.13,.10,flatCylinder);
          break;
        case 'rope': case 'ring': case 'key':
          b.add(ring,kind==='ring'?'#df7764':brass,[0,.39,.02],[.80,.80,.80]);
          if(kind==='rope') b.tube(timber,[[-.28,.39,.02],[-.44,.71,.03],[-.18,.89,.03],[.14,.96,0]],.036,10,7);
          if(kind==='key') b.box(light,[.29,.15,.02],[.49,.09,.09],[0,0,-.50]);
          break;
        case 'lamps':
          lantern(b,0,0,0,1.3);
          break;
        case 'magnet': case 'switch': case 'brake':
          b.box(iron,[0,.09,0],[.74,.18,.54]);
          b.rod(kind==='magnet'?iron:brass,[-.14,.12,0],[.04,.53,0],.062);
          b.ball('#e28169',[.06,.54,0],[.13,.11,.13]);
          break;
        default:
          b.box(timber,[0,.20,0],[.90,.18,.54],[0,0,-.19]);
      }
    });
    const indicator=group(pedestal,[0,.13,.40]);
    build(indicator,b=>b.ball(light,[0,0,0],[.066,.066,.066]),luminous);
    motion=(amount,f)=>{
      indicator.visible=!!key && amount>.15;
      indicator.scale.setScalar(.70+.30*amount+.12*Math.sin(f.time*4));
      if(kind==='plant') root.scale.y=.53+amount*.91;
      else if(kind==='key') root.position.x=-1.47+(f.game?.state.step ?? 0)*.62;
      else if(kind==='ring'||kind==='trolley') root.position.x=(amount+f.run)*.57;
      else if(kind==='glass'||kind==='vat') root.position.y=amount*.27;
      else root.rotation.y=amount*.74+(.055+.028*amount)*Math.sin(f.time*2.1);
    };
  }
  let amount=0;
  return (f)=>{
    const s=f.game?.state ?? {};
    const v=s.values ?? {};
    let value=v[key] ?? 0;
    if(kind==='gauge') value=s.pressure?.[Number(key.slice(-1))] ?? value;
    if(kind==='tray') value=(s.baskets?.[Number(key.slice(-1))-1] ?? 0)/2;
    const target=clamp(value/max);
    amount=f.snap?target:mix(amount,target,1-Math.exp(-8*f.dt));
    motion(amount,f);
  };
}
