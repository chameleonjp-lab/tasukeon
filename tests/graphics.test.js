import assert from 'node:assert/strict';
import test from 'node:test';
import { THREE, disposeScene } from '../src/graphics/mesh.js';
import { createChameleon } from '../src/graphics/chameleon.js';
import { createWorld } from '../src/graphics/stage-worlds.js';
import { createPuzzleBoard } from '../src/graphics/puzzle-board.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';

const makeGame = id => new Session(stages.find(s => s.id === id));
const pose = (game,changes={}) => ({game,progress:0,time:0,dt:1/30,snap:true,
  reduced:false,won:false,failed:false,run:0,...changes});
const matrix = new THREE.Matrix4();
const center = new THREE.Vector3();

test('the chameleon keeps its planted foot still as its body walks and alternates feet',() => {
  const scene = new THREE.Scene();
  const model = createChameleon(scene);
  const left = model.root.getObjectByName('left foot'), right = model.root.getObjectByName('right foot');
  const foot = object => object.getWorldPosition(new THREE.Vector3());
  const angle = -.41;
  model.root.rotation.y = angle;
  function walk(x) {
    model.root.position.x = x;
    model.pose({time:1,walk:1,stride:x,directionX:Math.cos(angle),directionZ:Math.sin(angle)});
  }
  walk(.045);
  const planted = foot(left);
  assert.ok(foot(right).y>planted.y+.08);
  walk(.19);
  assert.ok(foot(left).distanceTo(planted)<.001,'the planted sole holds its world position even with the body turned');
  walk(.47);
  assert.ok(foot(left).y>foot(right).y+.07);

  const eye = model.root.getObjectByName('left eye');
  const angleBefore = eye.rotation.y;
  model.pose({time:2.5});
  assert.notEqual(eye.rotation.y,angleBefore);
  assert.notEqual(eye.rotation.y,model.root.getObjectByName('right eye').rotation.y);
  for (const part of [model.root,model.root.getObjectByName('curled tail'),eye]) {
    const size = new THREE.Box3().setFromObject(part).getSize(new THREE.Vector3());
    assert.ok(Math.min(size.x,size.y,size.z) > .14);
  }
  disposeScene(scene);
});

test('all five scenes respond to the actual state and model a route to the exit',() => {
  for (const stage of stages.filter(stage=>!stage.world)) {
    const game = makeGame(stage.id);
    const world = createWorld(stage.id);
    world.resize(2.2);
    world.animate(pose(game));
    const model = world.scene.getObjectByName('chameleon');
    const get = name => world.scene.getObjectByName(name);
    const x = model.position.x;
    if (stage.id === '01') {
      const surface = get('liquid surface');
      const start = surface.position.y;
      world.animate(pose(game,{progress:.9}));
      assert.ok(surface.position.y > start+1);
    } else if (stage.id === '12') {
      const startY = world.camera.position.y;
      game.state.balloons = 2;
      world.animate(pose(game));
      assert.ok(get('balloon 1').visible && get('balloon 2').visible);
      assert.equal(get('balloon 3').visible,false);
      game.state.balloons = 4;
      world.animate(pose(game));
      assert.ok(world.camera.position.y > startY && get('balloon 4').visible);
      world.camera.updateMatrixWorld();
      for (let i=1;i<=4;i++) {
        const box = new THREE.Box3().setFromObject(get('balloon '+i));
        assert.ok(box.max.clone().project(world.camera).y < 1,'highest balloon fits in the view');
      }
    } else if (stage.id === '25') {
      const robot = get('cleaning robot');
      const start = robot.position.clone();
      game.state.robot = [1,2];
      game.state.switches[0] = 1;
      world.animate(pose(game));
      assert.ok(robot.position.distanceTo(start)>1);
      assert.equal(get('switch 1').rotation.y,-Math.PI/2);
    } else if (stage.id === '31') {
      const height = get('ceiling 1').position.y;
      const support = get('support 1').scale.y;
      game.state.supports = [2,0];
      game.state.gap = [4,4];
      world.animate(pose(game));
      assert.ok(get('ceiling 1').position.y < height && get('support 1').scale.y > support);
      assert.equal(get('support 2').scale.y,support);
    } else {
      const bridge = get('drawbridge');
      const angle = bridge.rotation.z;
      game.state.valves = 1;
      world.animate(pose(game));
      assert.ok(get('flames').visible);
      game.state.valves = 2;
      world.animate(pose(game));
      assert.equal(get('flames').visible,false);
      assert.equal(bridge.rotation.z,angle);
      world.animate(pose(game,{won:true,run:.29}));
      assert.equal(bridge.rotation.z,0);
      assert.equal(model.position.x,x,'feet move only after the bridge is horizontal');
    }
    world.animate(pose(game,{won:true,run:1}));
    assert.ok(model.position.x > x+1);
    assert.equal(game.phase,'ready','drawing cannot change the outcome');
    disposeScene(world.scene);
    assert.equal(world.scene.children.length,0);
  }
});

test('waiting before the first hand animates the chameleon and one device in every stage',() => {
  const props = {
    '01': 'water droplets', '12': 'well platform', '25': 'sweeper brush',
    '31': 'falling ceiling dust', '42': 'embers',
  };
  const transform = object => {
    if (object.isInstancedMesh) {
      object.getMatrixAt(0,matrix);
      return matrix.toArray();
    }
    return [...object.position.toArray(),...object.rotation.toArray()];
  };
  for (const [id,name] of Object.entries(props)) {
    const game = makeGame(id);
    const world = createWorld(id);
    const actor = world.scene.getObjectByName('chameleon');
    const arm = actor.getObjectByName('left arm');
    const prop = world.scene.getObjectByName(name);
    world.animate(pose(game));
    const before = {x:actor.position.x,arm:arm.rotation.z,device:transform(prop)};
    world.animate(pose(game,{time:1.21}));
    assert.ok(Math.abs(actor.position.x-before.x)>.15,id+' has a visible step');
    assert.notDeepEqual(transform(prop),before.device,id+' device responds to time');
    const armAngles = [before.arm,arm.rotation.z];
    for (const time of [.31,.61,.92,1.53]) {
      world.animate(pose(game,{time}));
      armAngles.push(arm.rotation.z);
    }
    assert.ok(Math.max(...armAngles)-Math.min(...armAngles)>.24,id+' has a visible gesture');
    assert.equal(game.phase,'ready');
    assert.equal(game.turn,0);
    assert.equal(game.elapsed,0);
    world.animate(pose(game,{reduced:true}));
    const quiet = [transform(actor),transform(arm),transform(prop)];
    world.animate(pose(game,{time:1.21,reduced:true,response:1}));
    assert.deepEqual([transform(actor),transform(arm),transform(prop)],quiet,id+' respects reduced motion');
    disposeScene(world.scene);
  }
});

test('walking starts from the visible location and completes each route without a position jump',() => {
  const dt = 1/30;
  for (const stage of stages.filter(stage=>!stage.world)) {
    const game = makeGame(stage.id);
    const world = createWorld(stage.id);
    const actor = world.scene.getObjectByName('chameleon');
    if (stage.id==='12') game.state.balloons=4;
    if (stage.id==='42') game.state.valves=2;
    let time = .85;
    world.animate(pose(game,{time}));
    const start = actor.position.clone();
    const heading = actor.rotation.y;
    world.animate(pose(game,{time:time+dt,won:true,run:0,dt}));
    assert.ok(actor.position.distanceTo(start)<.025,stage.id+' keeps its visible starting place');
    assert.ok(Math.abs(actor.rotation.y-heading)<.035,stage.id+' keeps its initial facing');
    const frames = 154;
    for (let i=1;i<=frames;i++) {
      const previous = actor.position.clone();
      time += dt;
      world.animate(pose(game,{time,won:true,run:i/frames,dt,snap:false}));
      assert.ok(actor.position.distanceTo(previous)<.105,stage.id+' follows the route in small steps');
    }
    assert.ok(actor.position.x>start.x+1);
    const settled = actor.position.clone();
    const arm = actor.getObjectByName('left arm').rotation.z;
    world.animate(pose(game,{time:time+.25,won:true,run:1}));
    assert.ok(actor.position.distanceTo(settled)<.001);
    assert.notEqual(actor.getObjectByName('left arm').rotation.z,arm,'reacts after reaching the exit');
    disposeScene(world.scene);
  }
});

test('the chameleon follows the held tile with its head and eases back on release',() => {
  const game = makeGame('25');
  const world = createWorld('25');
  const head = world.scene.getObjectByName('head');
  const angle = cell => {
    game.drag = cell ? {cell} : null;
    for (let i=0;i<20;i++) world.animate(pose(game,{time:.35,snap:false}));
    return head.rotation.y;
  };
  const before = angle(null);
  const left = angle({x:0,y:3});
  assert.ok(angle({x:5,y:3})>left+.4);
  game.drag = null;
  const heldAngle = head.rotation.y;
  world.animate(pose(game,{time:.35,snap:false}));
  assert.ok(Math.abs(head.rotation.y-heldAngle)<.18);
  assert.ok(Math.abs(angle(null)-before)<.002);
  disposeScene(world.scene);
});

test('positive and missed hands have distinct poses, and a failed rescue settles into a crouch',() => {
  const game = makeGame('31');
  const world = createWorld('31');
  const arm = world.scene.getObjectByName('left arm');
  const torso = world.scene.getObjectByName('torso');
  world.animate(pose(game,{time:.8,response:1}));
  const cheers = arm.rotation.z;
  world.animate(pose(game,{time:.8,response:-.55}));
  assert.ok(cheers>arm.rotation.z+.30);
  world.animate(pose(game,{time:.8,failed:true,outcome:.2}));
  const early = torso.position.y;
  world.animate(pose(game,{time:.8,failed:true,outcome:1}));
  assert.ok(torso.position.y<early-.13);
  assert.equal(game.phase,'ready');
  disposeScene(world.scene);
});

test('3D pieces align to touch cells on both sides of the gutter, including after a drag',() => {
  const game = makeGame('42');
  const board = createPuzzleBoard(game);
  const tile = board.scene.getObjectByName('tiles');
  for (const aspect of [1.18,2.30]) {
    board.resize(aspect);
    const centers = [];
    for (let i=0;i<tile.count;i++) {
      tile.getMatrixAt(i,matrix);
      center.setFromMatrixPosition(matrix).project(board.camera);
      centers.push([Math.floor((center.x+1)*game.width/2),Math.floor((1-center.y)*game.height/2)]);
    }
    assert.equal(tile.count,32);
    assert.ok(centers.every(([x,y])=>x!==4 && y>=0 && y<4));
    assert.deepEqual(centers[16],[5,0]);
    assert.deepEqual(centers[31],[8,3]);
  }
  game.start(0);
  game.begin({x:5.5,y:.5});
  game.move({x:6.5,y:.5});
  board.sync(null);
  const grip = board.scene.getObjectByName('grip');
  assert.equal(grip.count,1);
  grip.getMatrixAt(0,matrix);
  center.setFromMatrixPosition(matrix).project(board.camera);
  assert.equal(Math.floor((center.x+1)*game.width/2),6);
  game.cancel();
  board.sync(null);
  assert.equal(grip.count,0);
  board.burst([[],[{x:1,y:0}]],1);
  assert.equal(board.scene.getObjectByName('fragments').count,3);
  board.animate(1.5);
  assert.equal(board.scene.getObjectByName('fragments').count,0);
  disposeScene(board.scene);
});

test('steps follow ground travel to the dock, and sailing alone stays quiet',()=>{
  const world=createWorld('50');
  const game=makeGame('50');
  game.start(0);
  const cues=[];
  const cue=(name,side)=>cues.push([name,side]);
  world.animate(pose(game,{cue}));
  const dt=1/40;
  for(let i=1;i<21;i++) world.animate(pose(game,{time:i*dt,dt,snap:false,cue}));
  assert.equal(cues.length,0,'waiting steps are quiet');
  game.state.values.drain=1;
  game.state.drainAt=0;
  game.elapsed=1250;
  for(let i=21;i<66;i++) world.animate(pose(game,{time:i*dt,dt,snap:false,cue}));
  assert.ok(cues.length>=3,'walking to the dock produces footfalls');
  const dock=cues.length;
  for(let i=0;i<=138;i++){
    const run=i/200;
    world.animate(pose(game,{time:2+i*dt,dt,won:true,run,outcome:run,snap:false,cue}));
  }
  assert.ok(cues.length>dock,'boarding adds footfalls');
  assert.ok(cues.every(([name,side])=>name==='step'&&(side===0||side===1)));
  const aboard=cues.length;
  for(let i=139;i<=200;i++){
    const run=i/200;
    world.animate(pose(game,{time:2+i*dt,dt,won:true,run,outcome:run,snap:false,cue}));
  }
  assert.equal(cues.length,aboard,'riding the boat does not sound like walking');
  disposeScene(world.scene);
});

test('switching to reduced motion mid-fall immediately restores every playable tile',()=>{
  const g=makeGame('12');
  g.start(0);
  const b=createPuzzleBoard(g);
  b.resize(1);
  const tiles=b.scene.getObjectByName('tiles');
  const all=tiles.count;
  g.begin({x:2.5,y:1.5});
  g.move({x:3.5,y:2.5});
  const groups=g.commit(200);
  assert.ok(g.boards[0].falls.length>0);
  b.sync();
  const expected=tiles.instanceMatrix.array.slice();
  b.burst(groups,1);
  b.animate(1.06);
  assert.ok(tiles.count<all);
  b.animate(1.06,true);
  assert.equal(tiles.count,all);
  assert.deepEqual(tiles.instanceMatrix.array,expected);
  assert.equal(b.scene.getObjectByName('fragments').count,0);
  disposeScene(b.scene);
});
