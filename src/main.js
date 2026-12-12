import { medal } from './medals.js';
import { preview, targetKeys, waterCells } from './guide.js';
import { readBest, saveBest, getMix, saveMix, affectsMix } from './storage.js';
import { createAudio } from './audio.js';
import { isPiece, pieceAt } from './board.js';
import { connectInput } from './input.js';
import { deviceState, footstep, handFeedback } from './feedback.js';
import { stageScore } from './music.js';
import { createPresentation } from './scene.js';
import { Session } from './session.js';
import { arrows, stages } from './stages.js';
import { affectsClears, affectsSound, getClear, getSound, saveClear, saveSound } from './storage.js';

const $ = id => document.getElementById(id);
const names = { A: '葉', B: 'しずく', C: '星', D: 'ひし形', E: '花', F: '輪' };
const chapterNames = ['流れを変える','足場を作る','追手をかわす','装置を動かす','仕掛けをつなぐ'];
const screens = ['home', 'help', 'select', 'play'];
const audio = createAudio();
const board = $('board');
const overlay = $('overlay');
let graphicsAvailable = true;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let game;
let stageIndex;
let chapter = 0;
let cells = [];
let keyboard = null;
let keyHeld = false;
let frame = 0;
let shownPhase;
let savedResult = true;
let sound = getSound();
let lastDevices = [];
let warned = false;
const localClears = new Set();
const localRecords = new Map();
let mix = getMix();
let water = 0;
let nextIndex = 0;
let lastMessage = '';
let targetSignature;
let previousBest;

function record(id) {
  const saved=readBest(id);
  const local=localRecords.get(id);
  if(!local || !saved) return local??saved;
  return {turns:Math.min(local.turns,saved.turns),gold:local.gold||saved.gold};
}

function journey() {
  const saved=stages.map(stage=>getClear(stage.id)||localClears.has(stage.id));
  const gold=stages.filter(stage=>record(stage.id)?.gold).length;
  const done=saved.filter(Boolean).length;
  nextIndex=saved.indexOf(false);
  $('quick-title').textContent=nextIndex<0?'冒険をふりかえる':done?'つづきから':'冒険をはじめる';
  $('quick-stage').textContent=nextIndex<0?'全50面を救出！':`${stages[nextIndex].id}　${stages[nextIndex].title}`;
  for (const el of [$('journey'),$('progress')]) {
    el.textContent=`救出　${done} / 50`;
    const reward=document.createElement('span');
    reward.textContent=`★　金メダル　${gold} / 50`;
    el.append(reward);
  }
  return saved;
}

function updateMix() {
  audio.setMix(mix);
  for(const key of ['music','effects']){
    $(key).value=mix[key];
    $(key+'-value').textContent=mix[key]+'%';
  }
  $('mix-note').textContent=sound?'':'全体を消音中です。音量を動かすと音が出ます。';
}

function button(label, action, css) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.dataset.action = action;
  el.className = css;
  return el;
}

function updateSound() {
  audio.setEnabled(sound);
  $('sound').setAttribute('aria-label',sound?'音を消す':'音を出す');
  $('sound').setAttribute('aria-pressed', String(sound));
  const pauseToggle=overlay.querySelector('[data-action="sound"]');
  if(pauseToggle) pauseToggle.textContent=sound?'消音にする':'音を出す';
  $('mix-note').textContent=sound?'':'全体を消音中です。音量を動かすと音が出ます。';
}

function renderStageList() {
  const saved=journey();
  const tips=['消した穴をつなぎ、水や光の道を作ろう。','消す場所や順番を考えて、足場を組み立てよう。','追手の動きを読んで、安全な道を作ろう。','印の順番と、装置を動かすタイミングが大切。','いくつもの仕掛けを動かして、救助艇を目指そう。'];
  $('chapter-tip').textContent=tips[chapter];
  $('select').dataset.chapter=chapter;
  const first = chapter*10;
  $('chapters').replaceChildren(...chapterNames.map((name,index)=>{
    const tab=button(['水路','足場','追手','装置','連携'][index],'chapter','quiet');
    tab.setAttribute('aria-label',`第${index+1}章　${name}`);
    tab.dataset.index=index;
    tab.setAttribute('aria-pressed',String(chapter===index));
    return tab;
  }));
  $('chapter-title').textContent =  `第${chapter+1}章　${chapterNames[chapter]}　${saved.slice(first,first+10).filter(Boolean).length} / 10`;
  $('stage-list').replaceChildren(...stages.slice(first,first+10).map((stage, offset) => {
    const index=first+offset;
    const card = button('', 'stage', 'stage-card');
    card.dataset.index = index;
    const icon = document.createElement('span');
    icon.className = 'stage-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = stage.id;
    const copy = document.createElement('span');
    const title = document.createElement('strong');
    title.className = 'stage-title';
    title.textContent = stage.title;
    const best=record(stage.id);
    card.dataset.done=!!saved[index];
    card.dataset.gold=!!best?.gold;
    card.setAttribute('aria-label',stage.id+' '+stage.title+'。'+stage.instructions);
    const desc = document.createElement('span');
    desc.className = 'stage-sub';
    desc.textContent = stage.id==='50'?'47秒 ＋ 桟橋':stage.id==='35'?'27秒で制動':stage.limit?`${stage.limit/1000}秒`:`${stage.turns}手`;
    if(best) desc.textContent+=' ・ 最少 '+best.turns+'手';
    copy.append(title, desc);
    const meta = document.createElement('span');
    meta.className = 'stage-meta';
    meta.textContent=best?.gold?'★':saved[index]?'✓':'';
    if(saved[index]) card.setAttribute('aria-label',card.getAttribute('aria-label')+(best?.gold?' 金メダル':' 救出済み'));
    card.append(icon, copy, meta);
    return card;
  }));
}

function show(screen) {
  document.body.dataset.screen=screen;
  if(screen==='home') journey();
  for (const id of screens) $(id).hidden = id !== screen;
  if (screen === 'select') renderStageList();
  const title = $(screen).querySelector('h1');
  title.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function dismiss() {
  if (overlay.open) overlay.close();
}

function stopFrame() {
  cancelAnimationFrame(frame);
  frame = 0;
}

function leave(screen) {
  dismiss();
  stopFrame();
  cancelInput();
  audio.stop();
  game = null;
  presentation.hide();
  $('graphics-note').hidden = true;
  show(screen);
  if (screen === 'home') presentation.home();
  audio.music('home');
}

function openStage(index) {
  if (!stages[index]) return;
  dismiss();
  stopFrame();
  cancelInput();
  audio.stop();
  stageIndex = index;
  chapter = Math.floor(index/10);
  game = new Session(stages[index]);
  lastDevices = deviceState(game);
  water=waterCells(game);
  previousBest=record(game.stage.id);
  targetSignature=null;
  warned = false;
  audio.music('home');
  shownPhase = undefined;
  keyboard = null;
  keyHeld = false;
  savedResult = true;
  $('level-number').textContent = `ステージ ${game.stage.id} / ${stages.length}`;
  $('level-title').textContent = game.stage.title;
  $('scene-chip').textContent = game.stage.place;
  $('ready-text').textContent = game.stage.instructions;
  $('medal').textContent='★ '+medal(game).label;
  $('medal').classList.remove('met');
  board.dataset.stage=game.stage.id;
  lastMessage=game.stage.id==='01'?'3段目の葉を左へ動かして離そう':game.stage.waters?.length?'入口から出口へ、穴を上下左右につなごう':game.stage.marks.some(m=>m.kind==='amber')?'印のあるマスを含めて3個以上消そう':'同じ絵柄を上下左右に3個つなごう';
  $('feedback').textContent=lastMessage;
  buildBoard();
  show('play');
  presentation.stage(game);
  refreshBoard();
  update(performance.now());
}

function buildBoard() {
  board.style.setProperty('--cols', game.width);
  board.style.setProperty('--rows', game.height);
  const marks = new Map(game.stage.marks.map(mark => [`${mark.x},${mark.y}`, mark]));
  const labels = (game.stage.labels ?? []).map(label => {
    const el = document.createElement('span');
    el.textContent = label;
    return el;
  });
  $('board-labels').replaceChildren(...labels);
  cells = game.boards.flatMap((area, index) => area.cells.flatMap((row, y) =>
    row.flatMap((value, x) => {
      if (value === '-') return [];
      const globalY = area.y+y;
      const el = document.createElement('div');
      el.className = 'cell';
      el.style.gridColumn = area.x + x + 1;
      el.style.gridRow = globalY+1;
      el.setAttribute('aria-hidden', 'true');
      const mark = marks.get(`${area.x + x},${globalY}`);
      if (mark) {
        const label = document.createElement('span');
        label.className = 'tile-mark';
        label.dataset.kind = mark.kind;
        label.textContent = mark.text;
        el.append(label);
      }
      const control=game.stage.controls?.find(c=>c.board===index&&c.x===x&&c.y===y);
      return { el, index, x, y, globalY, key:control?.key, globalX: area.x + x, value: null };
    })));
  board.replaceChildren(...cells.map(cell => cell.el));
}

function refreshTargets() {
  const keys=targetKeys(game);
  const signature=keys.join('/')+'|'+game.turn;
  if(signature===targetSignature) return;
  targetSignature=signature;
  for(const cell of cells) {
    const {el,key,x,y}=cell;
    el.classList.toggle('target',keys.includes(key) ||
      (game.stage.id==='31' && cell.index===1 && x===1 && y===2 && game.state.supports[0]===2 && game.state.supports[1]>=1));
    el.classList.toggle('demo',game.stage.id==='01' && game.turn===0 && x===2 && y===2);
    el.classList.toggle('goal',game.stage.id==='01' && game.turn===0 && x===1 && y===2);
    el.classList.toggle('divider',(game.stage.id==='41'&&cell.index===1&&y===0)||(game.stage.id==='50'&&y===4));
  }
}

function refreshBoard() {
  if (!game) return;
  const prediction=preview(game);
  board.classList.toggle('moving',!!game.drag);
  setText($('feedback'),game.drag?prediction.message:lastMessage);
  for (const cell of cells) {
    const { el, index, x, y, globalX, globalY } = cell;
    const value = (game.drag?.cells[index] ?? game.boards[index].cells)[y][x];
    if (value !== cell.value) {
      cell.value = value;
      el.dataset.piece = value;
    }
    const dragged = game.drag?.cell.x === globalX && game.drag?.cell.y === globalY;
    const selected = keyboard?.x === globalX && keyboard?.y === globalY;
    el.classList.toggle('hit',prediction.hits.has(globalY*game.width+globalX));
    el.dataset.drag = String(dragged);
    el.dataset.key = String(selected);
  }
  presentation.syncBoard(keyboard);
}

function status() {
  const { stage, state, elapsed, turn } = game;
  const remaining = stage.limit ? Math.max(0, Math.ceil((stage.limit - elapsed) / 1000)) : 0;
  if (stage.status) return stage.status(game);
  switch (stage.id) {
    case '12':
      return [`風船 ${state.balloons} / 4 個`, `水位 ${turn} / 6 段`, turn / 6];
    case '25':
      return [`① ${arrows[state.switches[0]]}　② ${arrows[state.switches[1]]}　③ ${arrows[state.switches[2]]}`, `残り ${stage.turns - turn} 手`, turn / stage.turns];
    case '31':
      return [state.supports.every(n=>n===2)?'右の「継」を含めて消そう':`支柱 左${state.supports[0]} / 右${state.supports[1]} 段`, `残り ${stage.turns-turn} 手`,turn/stage.turns];
    case '42':
      return state.valves === 2 ? ['消火完了 · 右の盤面を消そう', '火の粉停止', 0] :
        [`消火弁 ${state.valves} / 2 回`, `残り ${remaining} 秒`, elapsed / stage.limit];
  }
}

function setText(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

function showOverlay(phase) {
  const result = game.result;
  overlay.dataset.phase = phase;
  overlay.dataset.won=!!result?.won;
  $('report-card').replaceChildren();
  const buttons = $('overlay-buttons');
  $('save-status').textContent = '';
  if (phase === 'paused') {
    $('overlay-label').textContent = game.stage.title;
    $('overlay-title').textContent = '一時停止';
    $('overlay-text').textContent = game.stage.instructions;
    buttons.replaceChildren(button('再開', 'resume', 'primary'),
      button('やり直す', 'retry', 'quiet'),button('音量の設定','mix','quiet'),button(sound?'消音にする':'音を出す','sound','quiet'),button('一覧へ','select','quiet'));
  } else {
    $('overlay-label').textContent = game.stage.title;
    $('overlay-title').textContent = result.won ? '救出成功！' : '救出できなかった';
    $('overlay-text').textContent = result.reason;
    const best=record(game.stage.id);
    const goal=medal(game);
    const stats=document.createElement('strong');
    stats.textContent=`今回 ${game.turn}手　最多同時 ${game.largest}個`+(best?'　最少 '+best.turns+'手':'');
    const reward=document.createElement('span');
    reward.className=goal.earned?'gold':'';
    reward.textContent=goal.earned?'★ 金メダル獲得！　'+goal.label:'★ 金メダルの条件　'+goal.label;
    $('report-card').append(stats,reward);
    if(result.won && previousBest && game.turn<previousBest.turns) $('overlay-label').textContent+='　自己記録更新！';
    const hasNext = result.won && stageIndex + 1 < stages.length;
    const first = hasNext ? button('次のステージへ →', 'next', 'primary') :
      result.won ? button('ステージ一覧', 'select', 'primary') : button('もう一度', 'retry', 'primary');
    const second = result.won ? button('もう一度', 'retry', 'quiet') : button('ステージ一覧', 'select', 'quiet');
    buttons.replaceChildren(first, second);
    if (hasNext) buttons.append(button('ステージ一覧', 'select', 'quiet'));
    if (!savedResult) $('save-status').textContent = 'この端末に記録できませんでした。';
  }
  if (!overlay.open) overlay.showModal();
  $('overlay-title').focus({ preventScroll: true });
}

function phaseChanged() {
  const { phase } = game;
  shownPhase = phase;
  $('pause').disabled = phase !== 'playing';
  $('ready-panel').hidden = phase !== 'ready';
  $('status').hidden = phase === 'ready';
  presentation.layoutChanged();
  if (phase === 'result') {
    lastMessage=game.result.won?'救出成功！':'もう一度挑戦しよう';
    if (game.result.won) {
      localClears.add(game.stage.id);
      const id=game.stage.id;
      const old=record(id);
      const best={turns:Math.min(game.turn,old?.turns??Infinity),gold:medal(game).earned||!!old?.gold};
      localRecords.set(id,best);
      savedResult = saveClear(id) && saveBest(id,best.turns,best.gold);
    }
    cancelInput();
    keyHeld = false;
    refreshBoard();
    audio.music(null);
    audio.play(game.result.won ? 'win' : 'lose');
    if (graphicsAvailable) showOverlay(phase);
  } else if (phase === 'paused') {
    cancelInput();
    keyHeld = false;
    refreshBoard();
    audio.stop();
    if (graphicsAvailable) showOverlay(phase);
  }
}

function update(now) {
  if (!game) return;
  game.tick(now);
  if (shownPhase !== game.phase) phaseChanged();
  refreshTargets();
  setText($('turn-count'),'手数 '+game.turn);
  const challenge=medal(game);
  $('medal').classList.toggle('met',challenge.matched && game.turn<=challenge.turns);
  $('medal').classList.toggle('past',game.turn>challenge.turns);
  const [objective, danger, raw] = status();
  const progress = Math.max(0,Math.min(1,raw));
  $('status').classList.toggle('urgent',progress>=.78);
  if(game.phase==='playing'){
    audio.pressure(progress);
    if(progress>=.78 && !warned){
      warned=true;
      audio.play('alarm');
      presentation.react(null,{alarm:true});
    } else if(progress<.61) warned=false;
  }
  const percent = String(Math.round(progress * 100));
  setText($('objective'), objective);
  setText($('danger'), danger);
  if ($('hazard').getAttribute('aria-valuenow') !== percent) {
    $('hazard').setAttribute('aria-valuenow', percent);
    $('hazard').firstElementChild.style.width = percent + '%';
  }
  const sceneLabel = `救出場面。 ${objective}。 ${danger}`;
  if ($('scene').getAttribute('aria-label') !== sceneLabel) $('scene').setAttribute('aria-label', sceneLabel);
  const showingResult = presentation.drawGame(progress,now);
  const moving = game.phase === 'playing' || showingResult ||
    (!motion.matches && (game.phase === 'ready' || game.phase === 'result'));
  if (moving) scheduleUpdate();
}

function scheduleUpdate() {
  if (frame || !graphicsAvailable || document.hidden) return;
  frame = requestAnimationFrame(time => {
    frame = 0;
    update(time);
  });
}

function onCommit(groups) {
  keyHeld = false;
  refreshBoard();
  if (groups) {
    const devices=deviceState(game);
    const feedback=handFeedback(game,lastDevices,devices,groups);
    lastDevices=devices;
    const {count,tone}=feedback;
    const flowed=waterCells(game);
    const newPath=flowed>water;
    water=flowed;
    presentation.react(groups,feedback);
    if(!game.result){
      const kinds=new Set(groups.flat().map(c=>c.value)).size;
      audio.play(count ? (kinds>=2?'combo':'clear') : 'miss',count);
      if(tone || newPath) audio.play(tone??'water',0,.16);
      const prefix=(kinds>1?`${kinds}種類・`:'')+count+'個消去';
      lastMessage=!count?'消えなかったよ。上下左右で3個つなごう':
        newPath?`${prefix}　通り道が伸びた！`:tone?`${prefix}　仕掛けが動いた！`:
        game.stage.waters?.length && !game.state.step && !game.state.drainAt?`${prefix}　穴を入口からつなごう`:
        game.stage.marks.length?`${prefix}　印や順番を確認しよう`:`${prefix}　次の目標を確認しよう`;
      if(game.stage.id==='42' && groups[1].length) {
        lastMessage=game.state.valves===2?'消火完了。次の手で橋を下ろそう。':'火の粉が先。左の消火弁を動かそう。';
      }
      setText($('feedback'),lastMessage);
    }
  } else if(game.phase==='playing') audio.play('release');
  update(performance.now());
}

const cancelInput = connectInput(board, () => game, refreshBoard, onCommit, audio.play);

function pause() {
  if (game?.phase !== 'playing') return;
  game.pause(performance.now());
  update(performance.now());
}

function begin() {
  if (!graphicsAvailable || document.hidden || !game || !['ready', 'paused'].includes(game.phase)) return;
  dismiss();
  audio.unlock();
  audio.play(game.phase==='paused'?'resume':'start');
  if(game.phase==='ready') presentation.react(null,{begin:true});
  audio.music(stageScore(game.stage.id),game.phase==='ready'?.34:.19);
  game.start(performance.now());
  update(performance.now());
}

document.addEventListener('click', event => {
  const element = event.target.closest('button[data-action]');
  if (!element) return;
  const {action}=element.dataset;
  if(action!=='sound') audio.unlock();
  switch (action) {
    case 'continue':
      if(nextIndex<0) leave('select');
      else openStage(nextIndex);
      audio.play('menu');
      break;
    case 'mix':
      updateMix();
      $('mixer').showModal();
      break;
    case 'home':
    case 'help':
    case 'select':
      leave(action);
      audio.play('menu');
      break;
    case 'graphics-retry': presentation.retry(); break;
    case 'chapter':
      chapter = Number(element.dataset.index);
      renderStageList();
      $('chapters').children[chapter].focus({preventScroll:true});
      audio.play('menu');
      break;
    case 'stage':
      openStage(Number(element.dataset.index));
      audio.play('menu');
      break;
    case 'start':
    case 'resume':
      begin();
      break;
    case 'pause': pause(); break;
    case 'retry': openStage(stageIndex); break;
    case 'next': openStage(stageIndex + 1); break;
    case 'sound':
      sound = !sound;
      updateSound();
      if (sound) {
        audio.unlock();
        audio.play('menu');
      }
      $('settings-note').hidden = saveSound(sound);
      $('settings-note').textContent = $('settings-note').hidden ? '' : '音の設定をこの端末に記録できませんでした。';
      break;
  }
});

for(const key of ['music','effects']){
  $(key).addEventListener('input',()=>{
    mix[key]=Number($(key).value);
    let saved=true;
    if(!sound) {
      sound=true;
      saved=saveSound(sound);
      updateSound();
    }
    updateMix();
    if(!saveMix(mix)||!saved) $('mix-note').textContent='この端末に設定を保存できませんでした。';
    audio.unlock();
  });
  $(key).addEventListener('change',()=>audio.play(key==='music'?'sample':'menu'));
}

overlay.addEventListener('cancel', event => {
  event.preventDefault();
  if (game?.phase === 'paused') begin();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.stop();
    stopFrame();
  } else if (game?.phase === 'ready' || game?.phase === 'result') {
    if(game.phase==='ready') audio.music('home');
    scheduleUpdate();
  } else if(!game) audio.music('home');
});
motion.addEventListener('change', () => {
  if (game && !document.hidden) update(performance.now());
});
window.addEventListener('pagehide', () => {
  pause();
  stopFrame();
  audio.stop();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  if (!$('select').hidden) renderStageList();
  if (game?.phase === 'ready' || game?.phase === 'result') {
    if(game.phase==='ready') audio.music('home');
    scheduleUpdate();
  } else if (!game) audio.music('home');
  if (!game && !$('home').hidden) presentation.resumeHome();
});
window.addEventListener('storage', event => {
  if (affectsClears(event.key) && !$('select').hidden) renderStageList();
  if (affectsClears(event.key) && !$('home').hidden) journey();
  if (affectsMix(event.key)) {mix=getMix(); updateMix();}
  if (affectsSound(event.key)) {
    sound = getSound();
    updateSound();
  }
});

board.addEventListener('pointerdown', () => {
  if (keyHeld) cancelInput();
  keyboard = null;
  keyHeld = false;
  refreshBoard();
}, { capture: true });

board.addEventListener('keydown', event => {
  const deltas = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (game?.phase !== 'playing' || (game.drag && !keyHeld) ||
    ![...Object.keys(deltas), ' ', 'Enter', 'Escape'].includes(event.key)) return;
  event.preventDefault();
  if (!keyboard || pieceAt(game.boards, keyboard.x, keyboard.y) === -1) {
    const first = cells.find(cell => isPiece(cell.value));
    if (!first) return;
    keyboard = { x: first.globalX, y: first.globalY };
  }
  if (event.key in deltas) {
    const [dx, dy] = deltas[event.key];
    const next = { x: keyboard.x + dx, y: keyboard.y + dy };
    if (keyHeld && game.drag) {
      if (pieceAt(game.boards, next.x, next.y) === game.drag.boardIndex) {
        game.move({ x: next.x + .5, y: next.y + .5 });
        keyboard = next;
        audio.play('slide',game.drag.moves);
      } else audio.play('blocked');
    } else {
      keyHeld = false;
      while (next.x >= 0 && next.x < game.width && next.y >= 0 && next.y < game.height) {
        if (pieceAt(game.boards, next.x, next.y) >= 0) {
          keyboard = next;
          break;
        }
        next.x += dx;
        next.y += dy;
      }
    }
  } else if (event.key === 'Escape') {
    cancelInput();
    keyHeld = false;
  } else if (!event.repeat) {
    if (keyHeld && game.drag) onCommit(game.commit(performance.now()));
    else {
      keyHeld = game.begin({ x: keyboard.x + .5, y: keyboard.y + .5 });
      if(keyHeld) audio.play('grab');
    }
  }
  // A final move opens the result dialog, which takes focus and clears the cursor.
  if (!keyboard || game.phase !== 'playing') return;
  const cell = cells.find(cell => cell.globalX === keyboard.x && cell.globalY === keyboard.y);
  board.setAttribute('aria-description', `左から ${keyboard.x + 1}、上から ${keyboard.y + 1}、${names[cell?.value] ?? '穴'}`);
  refreshBoard();
});
board.addEventListener('blur', () => {
  if (keyHeld) cancelInput();
  keyHeld = false;
  keyboard = null;
  refreshBoard();
});

const presentation = createPresentation({
  cover: $('cover'), layout: $('play-layout'), stageArea: $('scene'), boardArea: board, motion,
  cue(event,accent) {
    if(event==='step') audio.play(footstep(game.stage),accent);
    else audio.play(event);
  },
  availability(ok) {
    const wasAvailable = graphicsAvailable;
    graphicsAvailable = ok;
    $('graphics-note').hidden = ok;
    document.querySelector('[data-action="start"]').disabled = !ok;
    if (!ok) {
      pause();
      stopFrame();
      dismiss();
      if (wasAvailable) $('graphics-note').querySelector('button').focus({preventScroll:true});
    } else if (!wasAvailable && game) {
      update(performance.now());
      if (['paused','result'].includes(game.phase)) showOverlay(game.phase);
    }
  },
});
journey();
updateMix();
updateSound();
audio.music('home');
presentation.home();
