import { THREE, clamp, ease, mix, disposeScene } from './graphics/mesh.js';
import { createWorld } from './graphics/stage-worlds.js';
import { createPuzzleBoard } from './graphics/puzzle-board.js';

const rescueSeconds = {'01':3.65,'12':4.35,'25':3.75,'31':4.65,'42':5.35};

// One graphics context serves both cameras. Input always stays on the DOM grid.
export function createPresentation({cover,layout,stageArea,boardArea,motion,availability,cue}) {
  function makeCanvas() {
    const el = document.createElement('canvas');
    el.className = 'model-view';
    el.setAttribute('aria-hidden','true');
    el.addEventListener('webglcontextlost',onLoss);
    el.addEventListener('webglcontextrestored',onRestore);
    return el;
  }
  let canvas = makeCanvas();
  let renderer, world, board, host, game;
  let mode = 'off', lost = false, pendingLayout = true, dirty = true;
  let views = [], lastDraw = null, visualTime = 0, homeFrame = 0;
  let progress = 0, outcome = 0, initial = true, lastPhase;
  let shownResult = null;
  let response = {at:0,from:0,to:0,look:0};

  function configure() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.autoClear = false;
  }

  function setup() {
    if (lost) return false;
    if (renderer) return true;
    try {
      const options = {alpha:true,antialias:true,powerPreference:'high-performance'};
      const context = canvas.getContext('webgl2',options);
      if (!context) return false;
      renderer = new THREE.WebGLRenderer({canvas,context,...options});
      configure();
      return true;
    } catch {
      return false;
    }
  }

  function refreshLayout() {
    const bounds = host.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1) return false;
    renderer.setSize(Math.round(bounds.width),Math.round(bounds.height),false);
    views = (board ? [[world,stageArea],[board,boardArea]] : [[world,cover]]).map(([model,el]) => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(1,Math.round(rect.width));
      const h = Math.max(1,Math.round(rect.height));
      model.resize(w/h);
      return {model,x:Math.round(rect.left-bounds.left),y:Math.round(bounds.bottom-rect.bottom),w,h};
    });
    renderer.setScissorTest(false);
    renderer.setClearColor(0,0);
    renderer.clear();
    pendingLayout = false;
    return true;
  }

  function reaction() {
    const age = visualTime-response.at;
    const ramp = .115;
    return age<ramp ? mix(response.from,response.to,ease(age/ramp)) :
      response.to*(1-ease((age-ramp)/.77));
  }

  function draw(now,force = false) {
    if (!world || !renderer || lost || document.hidden) return;
    if (!force && !dirty && !pendingLayout && lastDraw !== null && now-lastDraw < 1000/30) return;
    if (pendingLayout && !refreshLayout()) return;
    const phase = game?.phase ?? 'home';
    const stopped = lastDraw === null || phase === 'paused' || lastPhase === 'paused';
    const dt = stopped ? 0 : clamp((now-lastDraw)/1000,0,.08);
    lastDraw = now;
    lastPhase = phase;
    const reduced = motion.matches;
    if (!reduced) visualTime += dt;
    const result = game?.result ?? null;
    const won = result?.won === true;
    const wasAnimating=outcome<1;
    if (result !== shownResult) {
      shownResult = result;
      outcome = 0;
    } else if (result) {
      const duration = won ? (rescueSeconds[game.stage.id] ?? 4.65) : 1.35;
      outcome = Math.min(1,outcome+dt/duration);
    }
    world.animate({game,progress,outcome,run:won ? outcome : 0,time:visualTime,dt,
      snap:initial,reduced,won,failed:result?.won === false,
      response:reduced ? 0 : reaction(),reactAge:visualTime-response.at,reactLook:response.look,cue});
    if(won && wasAnimating && outcome===1) cue?.('arrive');
    initial = false;
    board?.animate(visualTime,reduced);
    renderer.setScissorTest(true);
    for (const {model,x,y,w,h} of views) {
      renderer.setViewport(x,y,w,h);
      renderer.setScissor(x,y,w,h);
      renderer.setClearColor(model.scene.background,1);
      renderer.clear();
      renderer.render(model.scene,model.camera);
    }
    renderer.setScissorTest(false);
    dirty = false;
  }

  function cancelHome() {
    cancelAnimationFrame(homeFrame);
    homeFrame = 0;
  }

  function homeLoop() {
    cancelHome();
    if (mode !== 'home' || !renderer || lost || document.hidden || motion.matches) return;
    const tick = now => {
      draw(now);
      homeFrame = requestAnimationFrame(tick);
    };
    homeFrame = requestAnimationFrame(tick);
  }

  function layoutChanged() {
    if (mode === 'off') return;
    pendingLayout = true;
    draw(performance.now(),true);
  }
  const observer = new ResizeObserver(layoutChanged);
  window.addEventListener('resize',layoutChanged);

  function leave() {
    observer.disconnect();
    cancelHome();
    if (world) disposeScene(world.scene);
    if (board) disposeScene(board.scene);
    renderer?.renderLists.dispose();
    canvas.remove();
    mode = 'off';
    game = board = world = host = null;
    views = [];
  }

  function mount(session,restore = false) {
    leave();
    game = session;
    mode = game ? 'stage' : 'home';
    host = game ? layout : cover;
    host.prepend(canvas);
    if (!restore) {
      progress = outcome = visualTime = 0;
      shownResult = null;
      response = {at:0,from:0,to:0,look:0};
    }
    lastDraw = null;
    initial = dirty = pendingLayout = true;
    lastPhase = undefined;
    const ok = setup();
    if (ok) {
      world = createWorld(game ? game.stage.id : 'home');
      if (game) board = createPuzzleBoard(game);
      observer.observe(host);
      if (game) {
        observer.observe(stageArea);
        observer.observe(boardArea);
      }
      draw(performance.now(),true);
      homeLoop();
    }
    availability(ok);
  }

  function onLoss(event) {
    event.preventDefault();
    lost = true;
    cancelHome();
    if (mode !== 'off') availability(false);
  }
  function recover() {
    if (!world) {
      mount(game,true);
      return;
    }
    const ok = setup();
    if (ok) {
      lastDraw = null;
      layoutChanged();
      homeLoop();
    }
    availability(ok);
  }

  function onRestore(event) {
    const restored = event.target;
    // Let the renderer finish restoring WebGL before redrawing the same pose.
    setTimeout(() => {
      if (canvas !== restored) return;
      lost = false;
      if (mode !== 'off') recover();
    },0);
  }
  function visibility() {
    lastDraw = null;
    if (!document.hidden) draw(performance.now(),true);
    homeLoop();
  }
  document.addEventListener('visibilitychange',visibility);
  motion.addEventListener('change',visibility);

  return {
    home:() => mount(null),stage:mount,hide:leave,resumeHome:visibility,
    retry() {
      if (mode === 'off') return;
      if (lost) {
        canvas.removeEventListener('webglcontextlost',onLoss);
        canvas.removeEventListener('webglcontextrestored',onRestore);
        canvas.remove();
        renderer?.dispose();
        renderer = null;
        canvas = makeCanvas();
        host.prepend(canvas);
        lost = false;
      }
      recover();
    },
    layoutChanged,
    drawGame(value,now) {
      if (mode !== 'stage') return false;
      progress = value;
      draw(now);
      return !!game.result && outcome<1;
    },
    syncBoard(cursor) {
      board?.sync(cursor);
      dirty = true;
    },
    react(groups,{count=0,tone,at=0,alarm=false,begin=false}) {
      if (motion.matches) return;
      const strength=alarm?-.95:begin?.55:tone?1.26:count?count>=6?1.11:.77:-.64;
      response = {at:visualTime,from:reaction(),to:strength,look:at};
      if (count) board?.burst(groups,visualTime);
      dirty = true;
    },
  };
}
