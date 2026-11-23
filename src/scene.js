import { THREE, disposeScene } from './graphics/mesh.js';
import { createWorld } from './graphics/stage-worlds.js';
import { createPuzzleBoard } from './graphics/puzzle-board.js';

// One graphics context serves both cameras. Input always stays on the DOM grid.
export function createPresentation({cover,layout,stageArea,boardArea,motion,availability}) {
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
  let response = {at:0,strength:0};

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

  function draw(now,force = false) {
    if (!world || !renderer || lost || document.hidden) return;
    if (!force && !dirty && !pendingLayout && lastDraw !== null && now-lastDraw < 1000/30) return;
    if (pendingLayout && !refreshLayout()) return;
    const phase = game?.phase ?? 'home';
    const stopped = lastDraw === null || phase === 'paused' || lastPhase === 'paused';
    const dt = stopped ? 0 : Math.min(.10,Math.max(0,(now-lastDraw)/1000));
    lastDraw = now;
    lastPhase = phase;
    const reduced = motion.matches;
    if (!reduced) visualTime += dt;
    const won = game?.result?.won === true;
    const timeSinceHand = visualTime-response.at;
    const hit = Math.min(1,timeSinceHand/.14)*Math.max(0,1-timeSinceHand/.83);
    world.animate({game,progress,outcome,run:won ? outcome : 0,time:visualTime,dt,
      snap:initial || reduced || outcome === 1,reduced,won,failed:game?.result?.won === false,
      response:reduced ? 0 : hit*response.strength});
    initial = false;
    board?.animate(visualTime);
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
      response = {at:0,strength:0};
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
  function onRestore(event) {
    const restored = event.target;
    // Let the renderer finish restoring its internal WebGL state first.
    setTimeout(() => {
      if (canvas !== restored) return;
      lost = false;
      if (mode !== 'off') mount(game,true);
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
        lost = false;
      }
      mount(game,true);
    },
    layoutChanged,
    drawGame(value,now,resultProgress) {
      if (mode !== 'stage') return;
      const complete = resultProgress === 1 && outcome < 1;
      progress = value;
      outcome = resultProgress;
      draw(now,complete);
    },
    syncBoard(cursor) {
      board?.sync(cursor);
      dirty = true;
    },
    react(groups,count) {
      if (motion.matches) return;
      response = {at:visualTime,strength:count ? 1 : -.55};
      if (count) board?.burst(groups,visualTime);
      dirty = true;
    },
  };
}
