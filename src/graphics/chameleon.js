import { THREE, TAU, build, group, clamp, ease, mix, enamel } from './mesh.js';

const skin = '#79d339';
const leaf = '#37aa59';
const lightSkin = '#fff09a';
const palm = '#9fcd65';
const gold = '#efb444';
const leather = '#824828';

// Asymmetric cross-sections form the raised casque, the cheeks and a tapering muzzle.
function headShape() {
  const sections = [
    [-.56, .20, .42, .025], [-.53, .025, .72, .12], [-.44, -.09, .78, .25],
    [-.27, -.16, .65, .35], [-.08, -.18, .49, .395], [.13, -.17, .39, .385],
    [.32, -.14, .28, .31], [.49, -.10, .18, .22], [.61, -.04, .115, .11],
    [.65, .015, .075, .02],
  ];
  const points = [];
  const indices = [];
  const count = 28;
  for (const [x, low, high, width] of sections) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count;
      points.push(x, mix(low, high, .5 + Math.cos(a) * .5), Math.sin(a) * width);
    }
  }
  for (let j = 0; j < sections.length - 1; j++) {
    for (let i = 0; i < count; i++) {
      const a = j * count + i;
      const b = j * count + (i + 1) % count;
      indices.push(a, b, a + count, b, b + count, a + count);
    }
  }
  for (let i = 1; i < count - 1; i++) {
    const end = (sections.length - 1) * count;
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const sculptedHead = headShape();

function makeEye(head, side) {
  const turret = group(head, [-.025, .235, side * .329]);
  turret.name = side > 0 ? 'left eye' : 'right eye';
  turret.rotation.y = side > 0 ? .93 : Math.PI - .93;
  build(turret, b => {
    b.ball('#589847', [0,0,0], [.28,.28,.235], undefined, true);
    b.ball('#9ad757', [0,.007,.079], [.253,.254,.22], undefined, true);
    b.cylinder('#4d813c', [0,0,.247], .147,.181,.066,[Math.PI/2,0,0],28);
    b.cylinder(gold, [0,0,.282], .137,.154,.037,[Math.PI/2,0,0],28);
    for (let i = 0; i < 13; i++) {
      const a = TAU * i / 13;
      b.ball(i % 2 ? '#cae57b' : '#75af43',
        [.195*Math.cos(a),.195*Math.sin(a),.208], [.018,.018,.009]);
    }
  });
  const lid = group(turret, [0, 0, .302]);
  build(lid, b => {
    b.ball('#fff7d7',[0,0,0],[.196,.202,.065],undefined,true);
    b.ball('#b37732',[.008,0,.052],[.155,.162,.053],undefined,true);
    b.ball('#142435',[.013,.007,.082],[.128,.135,.046],undefined,true);
    b.ball('#fffbea',[-.033,.066,.122],[.046,.046,.015]);
    b.ball('#ffffff',[.072,-.027,.122],[.017,.017,.009]);
  }, enamel);
  return { turret, lid, side };
}

function makeHead(torso) {
  const head = group(torso, [.105, .79, 0]);
  head.name = 'head';
  head.scale.setScalar(1.066);
  build(head, b => {
    b.add(sculptedHead, skin);
    b.tube(gold, [[-.55,.32,0],[-.53,.7,0],[-.44,.785,0],[-.26,.65,0],[-.08,.50,0],[.13,.4,0]],
      t=>.026 * (1-.6*t), 21);
    for (const side of [-1,1]) {
      b.tube('#294430', [[-.31,.06,side*.33],[-.15,-.026,side*.378],
        [.12,-.056,side*.351],[.34,-.053,side*.271],[.52,-.007,side*.175],[.64,.035,side*.043]], .019,22);
      b.ball('#3a5337',[.47,.133,side*.199],[.034,.022,.016]);
      b.tube('#c5de67', [[-.50,.32,side*.147],[-.44,.48,side*.200],[-.43,.66,side*.152]], .023,12);
      for (let i = 0; i < 9; i++) {
        const x = .07 + (i%5)*.085;
        const y = -.006 + Math.floor(i/5)*.051;
        b.ball(i%3===0 ? '#edd977' : '#a7d55f', [x,y,side*(.38-(x-.04)*.44)],
          [.021,.017,.011]);
      }
    }
  });
  return { head, eyes: [-1,1].map(side=>makeEye(head,side)) };
}

function makeTail(torso) {
  const tail = group(torso, [-.21, -.02, -.035]);
  tail.name = 'curled tail';
  const points = [[0,0,0],[-.30,-.09,-.025],[-.48,-.22,-.045]];
  for (let i=0; i<=24; i++) {
    const t = i/24;
    const a = -1.11 - t*TAU*1.13;
    const r = mix(.54,.045,t);
    points.push([-.79 + r*Math.cos(a), .115 + r*Math.sin(a), -.03 + .085*t]);
  }
  build(tail,b=>{
    b.tube(leaf,points,t=>.145*(1-t)**.72+.015,56,12);
    // Small transverse scutes follow the outside of the coil.
    for (let i=4;i<points.length-2;i+=2) {
      const [x,y,z] = points[i];
      const size = .079*(1-i/points.length)+.015;
      b.ball(i%4===0 ? '#bacf63' : '#77b94e',[x,y,z+size*.92],[size*.61,size*.72,size*.23]);
    }
  });
  return tail;
}

function makeArm(torso, side) {
  const arm = group(torso, [.065,.48,side*.252]);
  arm.name = side > 0 ? 'left arm' : 'right arm';
  build(arm,b=>{
    b.rod(leaf,[0,0,0],[-.075,-.245,side*.09],.115,.087);
    b.ball(leaf,[-.075,-.245,side*.09],[.09,.09,.09]);
    b.rod(skin,[-.075,-.245,side*.09],[.125,-.34,side*.16],.088,.068);
    b.ball(palm,[.16,-.33,side*.17],[.105,.070,.08]);
    for (const digit of [-1,1]) {
      b.tube(lightSkin,[[.18,-.32,side*(.17+digit*.027)],
        [.25,-.3,side*(.17+digit*.056)],[.271,-.25,side*(.17+digit*.05)]],
      t=>.034-.018*t,9,7);
    }
  });
  return arm;
}

function makeLeg(root, side) {
  const leg = group(root, [-.04,.71,side*.16]);
  leg.name = side > 0 ? 'left leg' : 'right leg';
  build(leg,b=>{
    b.ball(leaf,[.036,-.142,side*.028],[.151,.232,.135],[0,0,.29],true);
    b.ball(skin,[.10,-.298,side*.045],[.095,.111,.10]);
  });
  const shin = group(leg,[.10,-.30,side*.045]);
  build(shin,b=>{
    b.rod(skin,[0,0,0],[-.093,-.282,side*.045],.089,.065);
    b.ball(skin,[-.09,-.274,side*.045],[.067,.073,.07]);
  });
  const foot = group(shin,[-.09,-.286,side*.045]);
  foot.name = side > 0 ? 'left foot' : 'right foot';
  build(foot,b=>{
    b.ball(palm,[.043,-.055,0],[.135,.065,.095]);
    for (const toe of [-1,1]) {
      b.tube(lightSkin,[[.035,-.07,toe*.038],[.131,-.093,toe*.09],
        [.203,-.089,toe*.103],[.224,-.073,toe*.094]],t=>.038-.018*t,11,8);
    }
    b.ball(palm,[-.084,-.055,-.013],[.083,.044,.05]);
  });
  return {leg,shin,foot,side};
}

export const strideLength = .98;
const stanceLength = .61;

// Keep the sole level. The back sweep cancels ground travel while the foot is planted.
function createFootPlacement() {
  const goal = new THREE.Vector3(), axis = new THREE.Vector3(), bend = new THREE.Vector3();
  const knee = new THREE.Vector3(), lowerDirection = new THREE.Vector3();
  return ({leg,shin,foot,side},walk,stride,directionX,directionZ,duck) => {
    const cycle = stride/strideLength+side*.25;
    const phase = cycle-Math.floor(cycle);
    const swing = clamp((phase-stanceLength)/(1-stanceLength));
    const sweep = clamp(phase/stanceLength)-ease(swing);
    const plantedTravel = strideLength*stanceLength*(.5-sweep)*walk;
    const lift = Math.sin(swing*Math.PI)**2*.18*walk;
    leg.position.y = .704-.16*duck-.087*walk;
    goal.set(-.03+directionX*plantedTravel,.121+lift,side*.25+directionZ*plantedTravel);
    axis.copy(goal).sub(leg.position);
    const distance = Math.min(axis.length(),upperLength+lowerLength-.001);
    axis.normalize();
    const along = (upperLength**2-lowerLength**2+distance**2)/(2*distance);
    const offset = Math.sqrt(Math.max(0,upperLength**2-along**2));
    bend.set(1,0,0).addScaledVector(axis,-axis.x).normalize();
    knee.copy(axis).multiplyScalar(along).addScaledVector(bend,offset);
    leg.quaternion.setFromUnitVectors(upperRest[side],lowerDirection.copy(knee).normalize());
    lowerDirection.copy(axis).multiplyScalar(distance).sub(knee).normalize();
    foot.quaternion.copy(leg.quaternion).invert();
    lowerDirection.applyQuaternion(foot.quaternion);
    shin.quaternion.setFromUnitVectors(lowerRest[side],lowerDirection);
    foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert();
  };
}

const upperLength = Math.hypot(.10,.30,.045);
const lowerLength = Math.hypot(.09,.286,.045);
const upperRest = Object.fromEntries([-1,1].map(side=>[side,new THREE.Vector3(.10,-.30,side*.045).normalize()]));
const lowerRest = Object.fromEntries([-1,1].map(side=>[side,new THREE.Vector3(-.09,-.286,side*.045).normalize()]));

export function createChameleon(parent) {
  const root = group(parent);
  root.name = 'chameleon';
  const torso = group(root,[0,.81,0]);
  torso.name = 'torso';
  build(torso,b=>{
    b.ball(leaf,[-.049,.24,0],[.325,.525,.258],[0,0,-.16],true);
    b.ball(lightSkin,[.108,.235,.008],[.225,.422,.227],[0,0,-.16],true);
    b.ball(skin,[.064,.575,0],[.193,.24,.198]);
    // Flank markings, two rows on each side of the pear-shaped body.
    for(const side of [-1,1]) for(let i=0;i<7;i++) {
      const y=.05+i*.058;
      b.ball(i%2 ? '#9fcf52' : '#e2d670',[-.10+.035*Math.sin(i),y,side*(.244+.013*Math.sin(i*.55))],
        [.039,.025,.014],[0,0,-.55]);
    }
    for(let i=0;i<6;i++) {
      const y=.06+i*.085;
      b.rod(i%2?gold:'#b6ce69',[-.31+.035*i,y,0],[-.397+.035*i,y+.046,0],.048,.006,7);
    }
    b.tube(leather,[[.02,.62,-.18],[.174,.53,.11],[.25,.39,.09],[.223,.25,.145],
      [.119,.13,.212],[-.06,.003,.24]],.034,22);
    b.box('#724124',[-.12,.025,.277],[.294,.269,.108],[0,.05,-.09]);
    b.box('#ae713b',[-.118,.102,.332],[.29,.136,.044],[0,.05,-.09]);
    b.box(gold,[-.117,.067,.361],[.056,.067,.022],[0,.05,-.09]);
    b.ball('#ff5724',[.038,.649,0],[.26,.112,.259],[0,0,-.14],true);
    b.tube('#fc6225',[[.025,.66,.188],[-.17,.63,.264],[-.35,.70,.295],[-.56,.78,.27],[-.74,.73,.24]],
      t=>.087*(1-t*.73),17,8);
    b.ball('#ff9d41',[.082,.623,.239],[.084,.078,.069]);
    b.tube('#ff5c24',[[.058,.615,.244],[.09,.526,.29],[.026,.442,.316],[-.016,.42,.323]],
      t=>.054*(1-t*.73),14,6);
  });
  const {head,eyes}=makeHead(torso);
  const tail=makeTail(torso);
  const legs=[-1,1].map(side=>makeLeg(root,side));
  const arms=[-1,1].map(side=>makeArm(torso,side));
  const placeFoot = createFootPlacement();
  return {
    root,
    pose({time=0, walk=0, stride=0, directionX=1, directionZ=0, danger=0, look=0, tilt=0, gesture=0, guard=0, crouch=0,
      response=0, reactAge=0, attention=0, celebration=0, defeat=0}) {
      const breath = Math.sin(time*2.7);
      const flinch = Math.max(0,-response);
      const cheers = Math.max(0,response)*.50 + celebration;
      const shake = Math.sin(reactAge*25)*flinch;
      const nod = Math.sin(Math.min(1,reactAge/.58)*Math.PI)*Math.max(0,response);
      const lean = attention*(1-.68*walk);
      const recoil = Math.sin(defeat*Math.PI);
      const fear = danger*.50 + flinch*.37;
      const duck = clamp(crouch + defeat*.66 + flinch*.25);
      const gaitPhase = stride/strideLength*TAU;
      torso.position.y = .81+.040*breath + .039*walk*Math.cos(gaitPhase*2)-duck*.33 + .15*cheers-.055*lean;
      torso.rotation.z = .075*breath - walk*.14 + fear*.16 - duck*.48 + recoil*.22-.13*lean;
      torso.rotation.y = -.14*Math.sin(time*1.76)*(1-walk);
      head.rotation.z = tilt + .083*Math.sin(time*2.0) + fear*.16 + cheers*.28 - defeat*.29 - .22*nod;
      head.rotation.y = -.16 + look + .17*Math.sin(time*1.45)*(1-.80*lean)+.25*shake;
      head.rotation.x = .10*Math.sin(time*1.9) + recoil*.14-.19*lean;
      tail.rotation.z = .21*Math.sin(time*3.0) + walk*.19*Math.cos(gaitPhase) + cheers*.24 - defeat*.26;
      tail.rotation.y = .28*Math.sin(time*1.65) + .20*recoil - .27*shake;
      for (const {turret,lid,side} of eyes) {
        turret.rotation.y = (side>0?.93:Math.PI-.93)+.15*Math.sin(time*1.8+side*.9)-.19*look*lean;
        const blink = clamp((time%3.7-3.39)/.07);
        const reopen = clamp((time%3.7-3.46)/.13);
        lid.scale.y = Math.max(.08,1-.90*(ease(blink)-ease(reopen))-.32*defeat);
      }
      for (let i=0;i<2;i++) {
        const swing = Math.sin(gaitPhase+i*Math.PI);
        const nearArm = i===1 ? gesture : -gesture*.21;
        placeFoot(legs[i],walk,stride,directionX,directionZ,duck);
        arms[i].rotation.z = -walk*.70*swing + nearArm + guard + fear*.74 + cheers*1.49 + recoil*.38;
        arms[i].rotation.x = (i===0?1:-1)*(.12+.14*Math.sin(time*2.1)+guard*.48+cheers*.34+lean*.21);
      }
    },
  };
}
