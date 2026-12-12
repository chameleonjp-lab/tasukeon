import test from 'node:test';
import assert from 'node:assert/strict';
import { canStillConnect, createBoards, refill, hasWaterPath } from '../src/board.js';
import { preview, targetKeys } from '../src/guide.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';
import { medal } from '../src/medals.js';
import { saveBest, readBest, getMix, saveMix } from '../src/storage.js';
import { solutions } from './solutions.js';
import { expansionSolutions, handInterval } from './expansion-solutions.js';

test('a real swipe route earns gold on each of the 50 stages, with no blocked steps',()=>{
  const routes={...solutions,...expansionSolutions};
  for (const stage of stages) {
    const game=new Session(stage);
    game.start(0);
    for (const path of routes[stage.id]) {
      assert.equal(medal(game).earned,false);
      for(let i=0;i<path.length;i+=2) {
        const point={x:path[i]+.5,y:path[i+1]+.5};
        if(i===0) assert.ok(game.begin(point));
        else game.move(point);
        assert.equal(game.drag.blocked,false,stage.id);
      }
      game.commit((game.turn+1)*handInterval(stage.id));
    }
    assert.ok(game.result.won && medal(game).earned,stage.id);
    game.turn+=10;
    assert.equal(medal(game).earned,false);
  }
});

test('device requirements reject the right mark without its required companion',()=>{
  for(const [id,step,key,kind] of [['15',2,'cloth','C'],['43',1,'vent','B'],['48',2,'lock','F']]){
    const game=new Session(stages[+id-1]);
    game.start(0);
    game.state.step=step;
    const point=game.stage.controls.find(c=>c.key===key);
    const group=[{...point,value:'A'}];
    game.stage.clear(game,[group]);
    assert.equal(game.state.step,step);
    game.stage.clear(game,[[...group,{x:0,y:0,value:kind}]]);
    assert.equal(game.state.step,step+1);
  }
});

test('a completed pair of supports still needs the joint before the fifth turn ends',()=>{
  const g=new Session(stages[30]);
  g.start(0);
  g.state.supports=[2,2];
  g.turn=5;
  g.stage.advance(g);
  assert.equal(g.result.won,false);
});

test('records preserve independent bests, mute levels and malformed stored data',()=>{
  const store=new Map();
  globalThis.localStorage={getItem:key=>store.get(key)??null,setItem:(key,v)=>store.set(key,v)};
  try {
    assert.ok(saveBest('01',3,false));
    assert.ok(saveBest('01',4,true));
    assert.ok(saveBest('01',9,false));
    assert.deepEqual(readBest('01'),{turns:3,gold:true});
    assert.ok(saveMix({music:0,effects:80}));
    assert.equal(saveMix({music:-1,effects:20}),false);
    assert.deepEqual(getMix(),{music:0,effects:80});
    store.set('tasukeon:best:01','bad');
    assert.equal(saveBest('01',2,true),false);
    assert.equal(store.get('tasukeon:best:01'),'bad');
  } finally {delete globalThis.localStorage;}
  assert.equal(saveBest('01',2,true),false);
});


test('the old long opening swipe no longer rescues the first stage',()=>{
  const g=new Session(stages[0]);
  g.start(0);
  const route=[3,5,3,4,2,4,1,3,1,3,2,3,3,2,3,1,4,1,3,2,2,2,1,3,1,3,1,2,1,3,1,3,2,2,2,2,2,1,3,2,4,2,4,2,3,1,2,0,3,0,4,1];
  const old=new Session({
    boards:[{rows:['.#EDF','AADEF','#FADD','#BDBE','D#BCE','E#CFC','EF.#F']}],
    initial:()=>({}),clear() {},
  });
  old.start(0);
  for(let i=0;i<route.length;i+=2) old[i?'move':'begin']({x:route[i]+.5,y:route[i+1]+.5});
  old.commit(500);
  assert.ok(hasWaterPath(old.boards[0].cells,{x:0,y:0},{x:2,y:6}));
  for(let i=0;i<route.length;i+=2) g[i?'move':'begin']({x:route[i]+.5,y:route[i+1]+.5});
  g.commit(500);
  assert.notEqual(g.result?.won,true);
  assert.equal(g.turn,0); // The old starting square is now a wall.
});

test('a channel with stranded tiles is detected, counting diagonal movement for possible swaps',()=>{
  const from={x:0,y:0},to={x:2,y:2};
  assert.equal(canStillConnect(['.AB','DBA','C#.'],from,to),false);
  assert.equal(canStillConnect(['.AB','DCA','A#.'],from,to),true);
  assert.equal(canStillConnect(['.AB','###','AA.'],from,to),false);
  const g=new Session(stages[1]);
  g.start(0);
  g.begin({x:1.5,y:1.5});
  g.move({x:1.5,y:2.5});
  g.commit(100);
  assert.equal(g.result?.won,false);
  assert.match(g.result.reason,/通り道/);
});

test('the preview matches each real release and does not advance clocks or devices',()=>{
  for(const stage of stages) {
    const g=new Session(stage);
    g.start(0);
    const marks=stage.marks.map(m=>[m.x,m.y].join());
    assert.equal(marks.length,new Set(marks).size,stage.id);
    for (const path of (solutions[stage.id]??expansionSolutions[stage.id])) {
      const before=JSON.stringify([g.state,g.turn,g.elapsed,g.boards]);
      for(let i=0;i<path.length;i+=2) g[i?'move':'begin']({x:path[i]+.5,y:path[i+1]+.5});
      const {hits}=preview(g);
      targetKeys(g);
      assert.equal(JSON.stringify([g.state,g.turn,g.elapsed,g.boards]),before);
      const groups=g.commit((g.turn+1)*handInterval(stage.id));
      const actual=groups.flatMap((list,i)=>list.map(c=>(g.boards[i].y+c.y)*g.width+g.boards[i].x+c.x));
      assert.deepEqual(hits,new Set(actual),stage.id);
      assert.equal(preview(g).hits.size,0);
    }
  }
});

test('fall coordinates come from the real refill and respect region boundaries',()=>{
  const [b]=createBoards([{rows:['A','C','B','D','E'],regions:[[null],[null],['a'],['a'],['a']],feed:'FC'}]);
  b.cells[1][0]=b.cells[3][0]=b.cells[4][0]='.';
  const falls=refill(b);
  assert.deepEqual(falls,[{x:0,y:4,from:2,top:2},{x:0,y:3,from:1,top:2},{x:0,y:2,from:0,top:2}]);
  assert.equal(b.cells.flat().join(''),'A.CFB');
});
