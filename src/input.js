// Positions are in cell units. Crossings within 6% of a cell share the corner.
const CORNER_TOLERANCE = .06;
export function traceCells(from, to, accept) {
  let x = Math.floor(from.x);
  let y = Math.floor(from.y);
  const endX = Math.floor(to.x);
  const endY = Math.floor(to.y);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const distance = Math.max(Math.abs(dx), Math.abs(dy));
  while (x !== endX || y !== endY) {
    const tx = x === endX ? Infinity : (x + (stepX > 0 ? 1 : 0) - from.x) / dx;
    const ty = y === endY ? Infinity : (y + (stepY > 0 ? 1 : 0) - from.y) / dy;
    const corner = Math.abs(tx - ty) * distance <= CORNER_TOLERANCE;
    if (corner || tx < ty) x += stepX;
    if (corner || ty < tx) y += stepY;
    if (!accept({ x, y })) break;
  }
}

export function connectInput(element, currentGame, refresh, onCommit, onGesture=()=>{}) {
  let pointer = null;
  const pointFor = event => {
    const game = currentGame();
    const rect = element.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * game.width / rect.width,
      y: (event.clientY - rect.top) * game.height / rect.height,
    };
  };
  const move = event => {
    if (event.pointerId !== pointer) return;
    const game = currentGame();
    const {moves,blocked}=game.drag;
    for (const sample of event.getCoalescedEvents?.() ?? []) game.move(pointFor(sample));
    game.move(pointFor(event));
    if(game.drag.blocked && !blocked) onGesture('blocked');
    else if(game.drag.moves>moves) onGesture('slide',game.drag.moves);
    refresh();
  };
  const release = () => {
    const id = pointer;
    pointer = null;
    if (id !== null && element.hasPointerCapture(id)) element.releasePointerCapture(id);
  };
  const cancel = () => {
    const game = currentGame();
    if (pointer === null && !game?.drag) return;
    release();
    game?.cancel();
    refresh();
  };

  element.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0 || !event.isPrimary) return;
    const game = currentGame();
    if (!game || !game.begin(pointFor(event))) return;
    try {
      element.setPointerCapture(event.pointerId);
      pointer = event.pointerId;
      onGesture('grab');
      refresh();
    } catch {
      cancel();
    }
  });
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    const now = performance.now();
    const game = currentGame();
    if (document.hidden) {
      cancel();
      return;
    }
    game.move(pointFor(event));
    release();
    onCommit(game.commit(now));
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, event => {
      if (event.pointerId === pointer) cancel();
    });
  }
  window.addEventListener('resize', cancel);
  window.addEventListener('blur', cancel);
  window.visualViewport?.addEventListener('resize', cancel);
  return cancel;
}
