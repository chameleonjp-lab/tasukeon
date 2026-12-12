import { clearGroups, hasWaterPath } from './board.js';

// The preview uses the same matching function as commit, without changing the
// clock, board, device state, or refill cursor.
export function preview(game) {
  const hits=new Set();
  const kinds=new Set();
  if(game.drag?.moves) game.drag.cells.forEach((grid,i)=>{
    const area=game.boards[i];
    for(const cell of clearGroups(grid)){
      hits.add((area.y+cell.y)*game.width+area.x+cell.x);
      kinds.add(cell.value);
    }
  });
  const message=game.drag?.blocked ? '壁や穴は通れないよ。持ったマスに戻ろう' :
    !game.drag?.moves ? '押したまま、となりのマスへ' :
    !hits.size ? 'まだ消えないよ。指を離さず動かそう' :
    `離すと ${hits.size}個消える`+(kinds.size>1?` ・ ${kinds.size}種類同時！`:'');
  return {hits,message};
}

export function waterCells(game) {
  let n=0;
  for(const {from,board=0} of game.stage.waters??[]){
    const grid=game.boards[board].cells;
    grid.forEach((row,y)=>row.forEach((value,x)=>{
      if(value==='.' && hasWaterPath(grid,{x:from[0],y:from[1]},{x,y})) n++;
    }));
  }
  return n;
}

export function targetKeys({stage,state:s,turn,elapsed}) {
  const v=s.values??{};
  switch(stage.id) {
    case '04': return ['rim1','rim2','rim3'].filter(k=>!v[k]);
    case '05': return v.left && v.right?['purge']:[];
    case '10': return v.left && v.right?['pump']:[s.lean?'right':'left'];
    case '13': return v.left===2 && v.right===2?['tie']:[];
    case '16': return ['left','right'].filter(k=>!(v[k]>=2));
    case '20': return v.left>=5 && v.left===v.right?['undo']:[];
    case '21': return s.lure==='left'?(s.separation>=2?['gate']:[]):[s.attention?'left':'middle'];
    case '23': return [s.distracted?(v.key?'door':'key'):'left'];
    case '29': return s.last==='left' && s.leftAge>=2 && v.left===2?['dock']:[];
    case '32': if(s.step===3 && elapsed-s.offAt<2100) return []; break;
    case '33': return v['pin'+(turn%4+1)]?[]:['pin'+(turn%4+1)];
    case '34': return v.stop?['lock']:!v.brake?['brake']:s.rise>=.72&&s.rise<=1.65?['stop']:[];
    case '35': return v.brake?['a','b','c','d'].filter(k=>!v[k]):['brake'];
    case '38': return s.stable===2?['lock']:s.pressure.flatMap((p,i)=>p>3?['down'+i]:p<2?['up'+i]:[]);
    case '39': return v.upper===2 && v.lower===2?['plug']:['upper','lower'].filter(k=>v[k]!==2);
    case '49': if(s.step===2 && turn<4) return []; break;
    case '50': return s.drainAt===null || elapsed-s.drainAt<950?[]:[v.release?'boat':'release'];
  }
  return stage.targets?.({state:s})??[];
}
