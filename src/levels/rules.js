import { hasWaterPath } from '../board.js';

const pieces = 'ABCDEF';
const coord = ([x,y]) => ({x,y});
export const clamp = (value, min=0, max=1) => Math.max(min,Math.min(max,value));

// Use a fixed seed per board so retrying preserves the puzzle and the refill order.
export function puzzle(seed,width=6,height=5,{mask,feed=true,x=0,y=0,regions}={}) {
  let random = seed;
  function next() {
    random = (Math.imul(random,1664525)+1013904223)>>>0;
    return random>>>16;
  }
  const rows = [];
  for (let row=0;row<height;row++) {
    const cells = [];
    for (let col=0;col<width;col++) {
      const shape = mask?.[row]?.[col];
      if (shape && shape!=='*') {
        cells.push(shape);
        continue;
      }
      const choices = [...pieces].filter(value => value!==cells[col-1] && value!==rows[row-1]?.[col]);
      cells.push(choices[next()%choices.length]);
    }
    rows.push(cells.join(''));
  }
  return {x,y,rows,regions,feed:feed ? Array.from({length:137},()=>pieces[next()%pieces.length]).join('') : undefined};
}

export const at = (key,text,x,y,board=0) => ({key,text,x,y,board});
export const area = (key,text,board,includes=()=>true) => ({key,text,board,includes});
export const byRow = (from,to=from) => cell => cell.y>=from && cell.y<=to;
export const byColumn = (from,to=from) => cell => cell.x>=from && cell.x<=to;
export const either = (...keys) => ({keys});

function signals(groups,controls) {
  const received = new Set();
  for (const control of controls) {
    const cleared = groups[control.board] ?? [];
    const matches = control.includes ?? (cell => cell.x===control.x && cell.y===control.y);
    if (cleared.some(matches)) received.add(control.key);
  }
  return received;
}

export function makeStage(spec) {
  const {id,title,place,desc,world,controls=[],boards,limit,turns=12,labels,waters=[]} = spec;
  const marks = controls.filter(c=>c.x!==undefined).map(({x,y,text,board})=>({
    x:x+(boards[board].x ?? 0),y:y+(boards[board].y ?? 0),text,kind:'amber',
  }));
  for (const {board=0,from,to} of waters) {
    for (const [point,text] of [[from,'入'],[to,'出']]) {
      const x=point[0]+(boards[board].x ?? 0), y=point[1]+(boards[board].y ?? 0);
      if (!marks.some(m=>m.x===x && m.y===y)) marks.push({x,y,text,kind:'water'});
    }
  }
  return {
    id,title,place,boards,limit,turns,marks,labels,waters,world,controls,
    short:spec.short ?? desc,targets:spec.targets,anyRoute:spec.any,
    instructions:desc,
    deadline:spec.deadline ?? '危険が足場まで届いた。',
    initial:()=>({values:{},...spec.initial?.()}),
    clear(game,groups,move) {
      spec.hand(game,signals(groups,controls),groups,move);
    },
    advance(game) {
      spec.advance?.(game);
      if (!limit && game.turn>=turns && !game.result) game.end({won:false,reason:spec.deadline ?? '支えきれず、危険が足場まで届いた。'});
    },
    onTick:spec.onTick,
    status(game) {
      const remaining = limit ? Math.ceil(Math.max(0,limit-game.elapsed)/1000) : Math.max(0,turns-game.turn);
      const phrase = limit ? `残り ${remaining} 秒` : `残り ${remaining} 手`;
      const pressure = clamp(limit ? game.elapsed/limit : game.turn/turns);
      return spec.status ? spec.status(game,phrase,pressure) : [desc,phrase,pressure];
    },
  };
}

export function finish(game,reason) {
  game.end({won:true,reason});
}

export function sequence(spec) {
  const {steps,controls} = spec;
  const texts = new Map(controls.map(c=>[c.key,c.text]));
  const getKeys = step => typeof step==='string' ? [step] : step.keys;
  return makeStage({...spec,
    targets:g=>steps[g.state.step] ? getKeys(steps[g.state.step]) : [],
    initial:()=>({step:0,...spec.initial?.()}),
    hand(game,fire,groups,move) {
      const s = game.state;
      const step = steps[s.step];
      spec.beforeHand?.(game,fire,groups,move);
      if (!step || game.result || (step.when && !step.when(game))) return;
      const key = getKeys(step).find(id=>fire.has(id));
      if (!key || (step.accept && !step.accept(groups))) return;
      s.step++;
      s.values[key]=(s.values[key] ?? 0)+1;
      spec.onStep?.(game,key);
      if (s.step===steps.length) finish(game,spec.win);
    },
    status(game,phrase,pressure) {
      const step=steps[game.state.step];
      const hint=typeof step?.hint==='function' ? step.hint(game) : step?.hint;
      return [step ? (hint || `${getKeys(step).map(k=>texts.get(k)).join(' または ')} を消そう（${game.state.step+1}/${steps.length}）`) : '出口が開いた！',phrase,pressure];
    },
  });
}

// Keep the normal matching rule. A device can require a particular shape or
// a second colour in the same release. Never count a later cascade here.
export function duet(key,hint) {
  return {keys:[key],hint,accept:groups=>new Set(groups.flat().map(c=>c.value)).size>=2};
}

export function shaped(key,hint,kind) {
  return {keys:[key],hint,accept:groups=>groups.some(group=>group.some(c=>c.value===kind))};
}

export function collect(spec) {
  const {needs,controls} = spec;
  const texts = new Map(controls.map(c=>[c.key,c.text]));
  return makeStage({...spec,hand(game,fire,groups,move) {
    spec.beforeHand?.(game,fire,groups,move);
    if (game.result) return;
    const values = game.state.values;
    for (const [key,target] of Object.entries(needs)) {
      if (fire.has(key)) values[key] = Math.min(target,(values[key] ?? 0)+1);
    }
    if (Object.entries(needs).every(([key,target])=>values[key]===target) && (!spec.when || spec.when(game))) {
      finish(game,spec.win);
    }
  },
  status(game,phrase,pressure) {
    return [Object.entries(needs).map(([key,total])=>`${texts.get(key)} ${game.state.values[key] ?? 0}/${total}`).join('　'),phrase,pressure];
  },
  });
}

export function channelIsOpen(game, {board=0,from,to}) {
  return hasWaterPath(game.boards[board].cells,coord(from),coord(to));
}

export function readChannels(game, waters) {
  for (const route of waters) game.state.values[route.key]=Number(channelIsOpen(game,route));
}

export function channels(spec) {
  const test=game=>{
    readChannels(game,spec.waters);
    if (spec.onChannel?.(game)===false) return;
    const unlocked = !spec.when || spec.when(game);
    const values = spec.waters.map(({key})=>game.state.values[key]);
    if (unlocked && (spec.any ? values.some(Boolean) : values.every(Boolean))) finish(game,spec.win);
  };
  return makeStage({...spec,hand:test,
    status(game,phrase,pressure) {
      const count = spec.waters.filter(({key})=>game.state.values[key]).length;
      const hint = spec.hint?.(game);
      return [hint ?? `通り道 ${Math.min(spec.any?1:Infinity,count)}/${spec.any?1:spec.waters.length}`,phrase,pressure];
    },
  });
}
