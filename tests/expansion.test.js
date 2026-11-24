import assert from 'node:assert/strict';
import test from 'node:test';
import { clearGroups, isPiece } from '../src/board.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';
import { createWorld } from '../src/graphics/stage-worlds.js';
import { createPuzzleBoard } from '../src/graphics/puzzle-board.js';
import { THREE, disposeScene } from '../src/graphics/mesh.js';
import { expansionSolutions, handInterval } from './expansion-solutions.js';

const expanded = stages.filter(stage => stage.world);
const cell = (x,y) => ({x:x+.5,y:y+.5});
const session = stage => {
  const game = new Session(stage);
  game.start(0);
  return game;
};
const byId = id => expanded.find(stage=>stage.id===id);
function hand(game,points,time) {
  assert.ok(game.begin(cell(points[0],points[1])));
  for(let i=2;i<points.length;i+=2) game.move(cell(points[i],points[i+1]));
  const clear=game.commit(time);
  assert.ok(clear,game.stage.id+' accepts a hand');
  return clear;
}
function waitPath(board) {
  for(const [y,row] of board.cells.entries()){
    for(const [x,piece] of row.entries()){
      if(!isPiece(piece)) continue;
      for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
        if(isPiece(board.cells[y+dy]?.[x+dx])) return [x+board.x,y+board.y,x+dx+board.x,y+dy+board.y,x+board.x,y+board.y];
      }
    }
  }
  throw new Error('No adjacent starting pieces');
}

test('the five chapters contain 50 unique stages in order',()=>{
  assert.deepEqual(stages.map(({id})=>id),Array.from({length:50},(_,i)=>String(i+1).padStart(2,'0')));
  assert.deepEqual(Object.keys(expansionSolutions).map(Number).sort((a,b)=>a-b),expanded.map(({id})=>Number(id)));
});

for(const stage of expanded){
  test(stage.id+' — '+stage.title+' starts clean, can be rescued, and can fail',()=>{
    const game=session(stage);
    assert.ok(game.boards.every(board=>clearGroups(board.cells).length===0));
    assert.ok(stage.marks.every(({x,y})=>game.boards.some(board=>/[A-F.]/.test(board.cells[y-board.y]?.[x-board.x] ?? ''))));
    const interval=handInterval(stage.id);
    for(const [i,points] of expansionSolutions[stage.id].entries()){
      assert.equal(game.result,null);
      hand(game,points,(i+1)*interval);
    }
    assert.equal(game.result?.won,true);
    const failed=session(stage);
    if(stage.limit) failed.tick(stage.limit);
    else {
      const points=waitPath(failed.boards[0]);
      for(let t=1;!failed.result&&t<=stage.turns;t++) hand(failed,points,t*100);
    }
    assert.equal(failed.result?.won,false);
  });
}

test('stage 41 keeps the upper and lower boards independent at the drag boundary',()=>{
  const game=session(byId('41'));
  assert.ok(game.begin(cell(0,6)));
  game.move(cell(0,3));
  assert.equal(game.drag.boardIndex,1);
  assert.deepEqual(game.drag.cell,{x:0,y:5});
  assert.deepEqual(game.drag.cells[0],game.boards[0].cells);
  game.cancel();
  const board=createPuzzleBoard(game);
  board.resize(1.2);
  const tiles=board.scene.getObjectByName('tiles');
  const matrix=new THREE.Matrix4();
  const p=new THREE.Vector3();
  for(const [i,row] of [[0,0],[19,4],[20,5],[35,8]]) {
    tiles.getMatrixAt(i,matrix);
    p.setFromMatrixPosition(matrix).project(board.camera);
    assert.equal(Math.floor((1-p.y)*game.height/2),row);
  }
  disposeScene(board.scene);
});

test('a match across the stage 50 boundary leaves holes above and refills below',()=>{
  const game=session(byId('50'));
  const board=game.boards[0];
  board.cells[3][2]='A';
  board.cells[4][2]='A';
  const before=board.cells.map(row=>row.slice());
  const [cleared]=hand(game,[2,0,3,0,2,0],100);
  assert.ok(cleared.some(({x,y})=>x===2 && y===3));
  assert.ok(cleared.some(({x,y})=>x===2 && y===4));
  for(const {x,y} of cleared) if(y<4) before[y][x]='.';
  assert.deepEqual(board.cells.slice(0,4),before.slice(0,4));
  assert.ok(board.cells.slice(4).flat().every(isPiece));
  assert.ok(board.feedOffset>0);
});

test('stage 50 preserves upper gaps and gives the dock its own deadline',()=>{
  const stage=byId('50');
  const first=session(stage);
  hand(first,[3,3,3,4],100);
  assert.equal(first.state.drainAt,null,'a lower match cannot launch before the drain opens');
  first.tick(47_000);
  assert.match(first.result.reason,/上の部屋/);
  const crossing=session(stage);
  const drain=[1,2,2,2], rope=[3,3,3,4];
  hand(crossing,drain,500);
  assert.equal(crossing.state.drainAt,500);
  assert.ok(crossing.boards[0].cells.slice(0,4).flat().filter(v=>v==='.').length>=5);
  const initialBottom=crossing.boards[0].cells.slice(4).map(row=>row.join(''));
  const clear=hand(crossing,rope,1000)[0];
  assert.ok(clear.some(tile=>tile.y>=4));
  assert.equal(crossing.state.values.release,undefined,'the rope waits for the walk to the dock');
  assert.notDeepEqual(crossing.boards[0].cells.slice(4).map(row=>row.join('')),initialBottom);
  assert.ok(crossing.boards[0].cells.slice(4).flat().every(isPiece));
  crossing.tick(500+crossing.state.dockLimit);
  assert.match(crossing.result.reason,/桟橋/);
});

test('the 45 extra 3D scenes animate continuously through their actual rescue paths',()=>{
  for(const stage of expanded){
    const game=session(stage);
    const world=createWorld(stage.id);
    world.resize(2.1);
    const models=world.scene.children.filter(o=>o.name==='chameleon');
    assert.equal(models.length,stage.id==='30'?2:1);
    const frame={game,time:0,progress:0,outcome:0,run:0,dt:1/30,won:false,failed:false,reduced:false,snap:true};
    function draw(updates) {
      Object.assign(frame,updates);
      frame.time+=frame.dt;
      world.animate(frame);
    }
    draw({});
    draw({snap:false});
    const arm=models[0].getObjectByName('left arm');
    const angle=arm.rotation.z;
    const poses=[angle];
    for(let i=0;i<20;i++){
      draw({});
      poses.push(arm.rotation.z);
    }
    assert.ok(Math.max(...poses)-Math.min(...poses)>.15,stage.id+' gestures while waiting');
    let before=models.map(m=>m.position.clone());
    const interval=handInterval(stage.id);
    for(const [i,points] of expansionSolutions[stage.id].entries()){
      hand(game,points,(i+1)*interval);
      const [,,progress]=stage.status(game);
      if(game.result) break;
      for(let t=0;t<32;t++){
        draw({progress,response:1-t/32});
        models.forEach((m,j)=>assert.ok(m.position.distanceTo(before[j])<.52,stage.id+' moves between hands'));
        before=models.map(m=>m.position.clone());
      }
    }
    const start=models[0].position.clone();
    draw({won:true});
    assert.ok(models[0].position.distanceTo(start)<.22,stage.id+' starts from the last visible position');
    const frames=180;
    for(let i=1;i<=frames;i++){
      const run=i/frames;
      draw({outcome:run,run,response:0});
      models.forEach((m,j)=>assert.ok(m.position.distanceTo(before[j])<.28,stage.id+' follows a continuous route'));
      before=models.map(m=>m.position.clone());
    }
    assert.ok(models.every(m=>m.position.x>3.1),stage.id+' reaches the exit');
    if(models.length===2) assert.ok(models[0].position.distanceTo(models[1].position)>1);
    assert.ok(Math.abs(arm.rotation.z-angle)>.02);
    world.scene.traverse(o=>{
      assert.ok([...o.position,...o.quaternion,...o.scale].every(Number.isFinite),stage.id+' has a finite figure '+o.name);
    });
    disposeScene(world.scene);
  }
});
