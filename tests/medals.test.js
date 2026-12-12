import test from 'node:test';
import assert from 'node:assert/strict';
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
