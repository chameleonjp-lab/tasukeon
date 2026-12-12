import { canStillConnect, clearGroups, cloneCells, createBoards, hasAdjacentPair, pieceAt, refill, sameCell, swap } from './board.js';
import { traceCells } from './input.js';

export class Session {
  constructor(stage) {
    this.stage = stage;
    this.state = stage.initial();
    this.boards = createBoards(stage.boards);
    this.width = Math.max(...this.boards.map(board => board.x + board.width));
    this.height = Math.max(...this.boards.map(board => board.y + board.height));
    this.phase = 'ready';
    this.turn = 0;
    this.largest = 0;
    this.mostKinds = 0;
    this.elapsed = 0;
    this.startedAt = null;
    this.drag = null;
    this.result = null;
  }

  start(now) {
    if (this.phase !== 'ready' && this.phase !== 'paused') return;
    this.startedAt = now;
    this.phase = 'playing';
  }

  pause(now) {
    if (this.phase !== 'playing') return;
    this.tick(now);
    if (this.phase !== 'playing') return;
    this.cancel();
    this.startedAt = null;
    this.phase = 'paused';
  }

  tick(now) {
    if (this.phase !== 'playing' || !this.stage.limit || this.stage.clockStopped?.(this)) return;
    this.elapsed += Math.max(0, now - this.startedAt);
    this.startedAt = now;
    this.stage.onTick?.(this);
    if (!this.result && this.elapsed >= this.stage.limit) this.end({ won: false, reason: this.stage.deadline });
  }

  end(result) {
    if (this.phase !== 'playing') return;
    this.cancel();
    this.result = result;
    this.phase = 'result';
  }

  begin(point) {
    if (this.phase !== 'playing' || this.drag || !Number.isFinite(point.x + point.y)) return false;
    const cell = { x: Math.floor(point.x), y: Math.floor(point.y) };
    const boardIndex = pieceAt(this.boards, cell.x, cell.y);
    if (boardIndex < 0) return false;
    this.drag = { boardIndex, cell, point, blocked: false, moves: 0, cells: cloneCells(this.boards) };
    return true;
  }

  move(point) {
    const drag = this.drag;
    if (!drag || !Number.isFinite(point.x + point.y)) return;
    const board = this.boards[drag.boardIndex];
    traceCells(drag.point, point, next => {
      if (drag.blocked) {
        if (sameCell(next, drag.cell)) drag.blocked = false;
        return true;
      }
      if (pieceAt(this.boards, next.x, next.y) !== drag.boardIndex) {
        drag.blocked = true;
        return true;
      }
      swap(drag.cells[drag.boardIndex], drag.cell, next, board);
      drag.cell = next;
      drag.moves++;
      return true;
    });
    drag.point = point;
  }

  cancel() {
    this.drag = null;
  }

  commit(now) {
    this.tick(now);
    const drag = this.drag;
    this.cancel();
    if (this.phase !== 'playing' || !drag?.moves) return null;
    const groups = drag.cells.map(clearGroups);
    for (const [i, board] of this.boards.entries()) {
      board.cells = drag.cells[i];
      for (const { x, y } of groups[i]) board.cells[y][x] = '.';
      board.falls = groups[i].length ? refill(board) : [];
    }
    const hits=groups.flat();
    this.largest=Math.max(this.largest,hits.length);
    this.mostKinds=Math.max(this.mostKinds,new Set(hits.map(cell=>cell.value)).size);
    this.turn++;
    this.stage.clear(this, groups, drag.cell);
    if (!this.result) this.stage.advance?.(this);
    if (!this.result && hits.length && this.stage.waters?.length) {
      const possible=this.stage.waters.map(({board=0,from,to})=>{
        const area=this.boards[board];
        return !!area.feed || canStillConnect(area.cells,{x:from[0],y:from[1]},{x:to[0],y:to[1]});
      });
      if (this.stage.anyRoute ? !possible.some(Boolean) : !possible.every(Boolean)) {
        this.end({won:false,reason:'残った絵柄では通り道が作れないよ。入口と出口のすぐ隣を空けよう。'});
      }
    }
    if (!this.result && !this.boards.some(hasAdjacentPair)) {
      this.end({ won: false, reason: '動かせる場所がありません。' });
    }
    return groups;
  }
}
