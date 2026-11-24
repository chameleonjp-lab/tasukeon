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
  $('sound').textContent = sound ? '♪ 音あり' : '♪ 消音';
  $('sound').setAttribute('aria-pressed', String(sound));
}

function renderStageList() {
  const saved = stages.map(stage => getClear(stage.id) || localClears.has(stage.id));
  $('progress').textContent = `救出済み ${saved.filter(Boolean).length} / ${stages.length}`;
  const first = chapter*10;
  $('chapters').replaceChildren(...chapterNames.map((name,index)=>{
    const tab=button(name,'chapter','quiet');
    tab.dataset.index=index;
    tab.setAttribute('aria-pressed',String(chapter===index));
    return tab;
  }));
  $('chapter-title').textContent = `${first+1}〜${Math.min(first+10,stages.length)}　${chapterNames[chapter]}`;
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
    const desc = document.createElement('span');
    desc.className = 'stage-sub';
    desc.textContent = stage.short;
    copy.append(title, desc);
    const meta = document.createElement('span');
    meta.className = 'stage-meta';
    meta.textContent = stage.limit ? '時間で進む' : '一手で進む';
    if (saved[index]) {
      const complete = document.createElement('b');
      complete.textContent = '✓ 救出済み';
      meta.append(complete);
    }
    card.append(icon, copy, meta);
    return card;
  }));
}

function show(screen) {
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
  $('feedback').textContent = '同じ絵柄を3個つないで、指を離そう。';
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
      return { el, index, x, y, globalY, globalX: area.x + x, value: null };
    })));
  board.replaceChildren(...cells.map(cell => cell.el));
}

function refreshBoard() {
  if (!game) return;
  for (const cell of cells) {
    const { el, index, x, y, globalX, globalY } = cell;
    const value = (game.drag?.cells[index] ?? game.boards[index].cells)[y][x];
    if (value !== cell.value) {
      cell.value = value;
      el.dataset.piece = value;
    }
    const dragged = game.drag?.cell.x === globalX && game.drag?.cell.y === globalY;
    const selected = keyboard?.x === globalX && keyboard?.y === globalY;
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
    case '01':
      return ['入口「入」から排水口「排」へ', `残り ${remaining} 秒`, elapsed / stage.limit];
    case '12':
      return [`風船 ${state.balloons} / 4 個`, `水位 ${turn} / 6 段`, turn / 6];
    case '25':
      return [`① ${arrows[state.switches[0]]}　② ${arrows[state.switches[1]]}　③ ${arrows[state.switches[2]]}`, `残り ${stage.turns - turn} 手`, turn / stage.turns];
    case '31':
      return [`支柱 左${state.supports[0]} / 右${state.supports[1]} 段`, `すき間 ${Math.min(...state.gap)} 段`,
        (6 - Math.min(...state.gap)) / 5];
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
  const buttons = $('overlay-buttons');
  $('save-status').textContent = '';
  if (phase === 'paused') {
    $('overlay-label').textContent = game.stage.title;
    $('overlay-title').textContent = '一時停止';
    $('overlay-text').textContent = '「再開」を押すと続きから遊べます。';
    buttons.replaceChildren(button('再開', 'resume', 'primary'),
      button('やり直す', 'retry', 'quiet'), button('ステージ一覧', 'select', 'quiet'));
  } else {
    $('overlay-label').textContent = game.stage.title;
    $('overlay-title').textContent = result.won ? '救出成功！' : '救出できなかった';
    $('overlay-text').textContent = result.reason;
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
    if (game.result.won) {
      localClears.add(game.stage.id);
      savedResult = saveClear(game.stage.id);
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
  const [objective, danger, raw] = status();
  const progress = Math.max(0,Math.min(1,raw));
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
    presentation.react(groups,feedback);
    if(tone) audio.play(tone);
    if(!game.result){
      audio.play(count ? 'clear' : 'miss',count);
      let message = count ? `${count} 個消えた！` : '消えなかった。次の手でつなごう。';
      if (game.stage.id === '42' && groups[1].length) {
        message = game.state.valves === 2 ? '消火完了。次の手で橋を下ろそう。' : '火の粉が先。左の消火弁を動かそう。';
      }
      setText($('feedback'), message);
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
updateSound();
audio.music('home');
presentation.home();
