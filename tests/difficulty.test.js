import assert from 'node:assert/strict';
import test from 'node:test';
import { isPiece } from '../src/board.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';

const directions=[[1,0],[0,1],[1,1],[-1,1],[-1,0],[0,-1],[-1,-1],[1,-1]];
const stage = id => stages.find(s=>s.id===id);
function playing(stage) {
  const game=new Session(stage);
  game.start(0);
  return game;
}

function copy(game){
  const fork=new Session(game.stage);
  Object.assign(fork,game);
  fork.state=structuredClone(game.state);
  fork.boards=game.boards.map(board=>({...board,cells:board.cells.map(row=>row.slice())}));
  return fork;
}

function* neighboringSwaps(game) {
  for(const board of game.boards){
    for(const [y,row] of board.cells.entries()){
      for(const [x,value] of row.entries()){
        if(!isPiece(value)) continue;
        for(const [dx,dy] of directions){
          if(!isPiece(board.cells[y+dy]?.[x+dx])) continue;
          yield [board.x+x,board.y+y,board.x+x+dx,board.y+y+dy];
        }
      }
    }
  }
}

function swipe(game,[x,y,tx,ty],time=100) {
  assert.ok(game.begin({x:x+.5,y:y+.5}));
  game.move({x:tx+.5,y:ty+.5});
  return game.commit(time);
}

test('none of the 50 stages can be won with one or two neighboring swaps',()=>{
  for(const current of stages){
    const initial=playing(current);
    for(const first of neighboringSwaps(initial)){
      const one=copy(initial);
      swipe(one,first,2300);
      assert.notEqual(one.result?.won,true,current.id+' first swap '+first);
      if(one.result) continue;
      for(const second of neighboringSwaps(one)){
        const two=copy(one);
        swipe(two,second,4600);
        assert.notEqual(two.result?.won,true,current.id+' two swaps '+first+' / '+second);
      }
    }
  }
});

test('the first opening of the porthole or greenhouse does not rescue the player',()=>{
  const foam=playing(stage('06'));
  swipe(foam,[1,2,2,2]);
  assert.equal(foam.state.values.left,1);
  assert.equal(foam.state.step,1);
  assert.equal(foam.result,null);

  const sun=playing(stage('08'));
  swipe(sun,[3,1,4,1]);
  assert.equal(sun.state.values.mirror,1);
  assert.equal(sun.state.values.angle,undefined);
  assert.equal(sun.result,null);
});

test('the windmill counts distinct locks and accepts only the displayed position',()=>{
  const mill=playing(stage('33'));
  swipe(mill,[1,1,0,2]);
  assert.deepEqual(mill.state.values,{pin1:1});
  assert.equal(mill.result,null);
  const otherPin=[{x:4,y:4,value:'A'}];
  mill.turn=2;
  mill.stage.clear(mill,[otherPin]);
  assert.deepEqual(mill.state.values,{pin1:1});
  mill.turn=5;
  mill.stage.clear(mill,[[{x:1,y:1,value:'A'}]]);
  assert.deepEqual(mill.state.values,{pin1:1});
  assert.equal(mill.result,null);
});

test('the rescue boat needs an earlier unmooring, even if both controls match in one hand',()=>{
  const game=playing(stage('50'));
  swipe(game,[1,2,2,2],100);
  assert.equal(game.state.drainAt,100);
  game.tick(1200);
  game.stage.clear(game,[[{x:1,y:5,value:'B'}]]);
  assert.equal(game.result,null);
  game.stage.clear(game,[[{x:3,y:4,value:'B'},{x:1,y:5,value:'B'}]]);
  assert.equal(game.state.values.release,1);
  assert.equal(game.result,null);
});
