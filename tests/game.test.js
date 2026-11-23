import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { clearGroups, createBoards, hasWaterPath, refill } from '../src/board.js';
import { traceCells } from '../src/input.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';
import { solutions, robotCollision } from './solutions.js';

const center = (x, y) => ({ x: x + .5, y: y + .5 });
const make = id => {
  const game = new Session(stages.find(stage => stage.id === id));
  game.start(0);
  return game;
};
function drag(game, [x, y, nx, ny], time = 100) {
  assert.equal(game.begin(center(x, y)), true);
  game.move(center(nx, ny));
  return game.commit(time);
}

test('T01–T03 fast, diagonal and curved drags follow cells in order', () => {
  const path = [];
  traceCells(center(0, 0), center(3, 3), p => path.push(p));
  traceCells(center(3, 3), center(0, 3), p => path.push(p));
  assert.deepEqual(path, [
    { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 },
    { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 0, y: 3 },
  ]);
  const nearCorner = [];
  traceCells({ x: 0.51, y: 0.49 }, { x: 1.50, y: 1.51 }, p => nearCorner.push(p));
  assert.deepEqual(nearCorner, [{ x: 1, y: 1 }]);
  const game = make('12');
  game.begin(center(0, 0));
  game.move(center(3, 0));
  game.move(center(3, 1));
  assert.deepEqual(game.drag.cells[0][0], [...'ABCDD']);
  assert.equal(game.drag.cells[0][1][3], 'A');
  assert.equal(game.drag.moves, 4);
  assert.deepEqual(game.boards[0].cells[0], [...'AABCD']);
});

test('T03 split gutter, walls, holes, and return to the held cell', () => {
  const split = make('31');
  split.begin(center(1, 0));
  split.move(center(6, 0));
  assert.equal(split.drag.moves, 1);
  assert.deepEqual(split.drag.cell, { x: 2, y: 0 });
  split.move(center(1, 0));
  split.move(center(1, 1));
  assert.equal(split.drag.moves, 3);
  const drain = make('01');
  drain.begin(center(3, 0));
  drain.move(center(-1, 0));
  assert.equal(drain.drag.moves, 1);
  assert.deepEqual(drain.drag.cell, { x: 2, y: 0 });
  assert.ok(drain.commit(1));
  assert.equal(drain.turn, 1);
});

test('T04 a match reached and undone during the drag does not clear', () => {
  const game = make('01');
  game.begin(center(2, 2));
  game.move(center(1, 2));
  assert.equal(clearGroups(game.drag.cells[0]).length, 3);
  assert.equal(game.turn, 0);
  game.move(center(2, 2));
  assert.deepEqual(game.commit(1), [[]]);
  assert.equal(game.turn, 1);
});

test('T05–T06 cardinal groups include branches and count a tile once', () => {
  const groups = clearGroups(['AA.BBC', '.A.B.C', 'AA...C', '..D.D.', '.D....']);
  assert.deepEqual(Object.fromEntries(['A','B','C','D'].map(value =>
    [value, groups.filter(cell => cell.value === value).length])), { A: 5, B: 3, C: 3, D: 0 });
  assert.equal(new Set(groups.map(({ x, y }) => `${x},${y}`)).size, 11);
});

test('T07, T11 refill keeps matches for the next release and respects regions', () => {
  const [board] = createBoards([{ x: 0, rows: ['AA', 'BA', 'DA', '#.', 'BC', 'DC'], feed: 'CCCC',
    regions: [[null,'top'],[null,'top'],[null,'top'],[null,null],['bottom','bottom'],['bottom','bottom']] }]);
  for (const [x,y] of [[0,1],[1,0],[1,1],[1,2],[0,4]]) board.cells[y][x] = '.';
  refill(board);
  assert.deepEqual(board.cells.map(row => row.join('')), ['AC','.C','DC','#.','CC','DC']);
  assert.equal(clearGroups(board.cells).length, 6);
  const game = make('42');
  drag(game, solutions['42'][0]);
  assert.ok(clearGroups(game.boards[0].cells).length >= 3);
  assert.equal(game.state.valves, 1);
  const groups = drag(game, [6, 0, 6, 1]);
  assert.ok(groups.every(group => group.length >= 3));
  assert.equal(game.state.valves, 2);
  assert.equal(game.result, null);
});

test('T08–T09 unchanged placement can cost a turn, tap and cancellation do not', () => {
  const game = make('12');
  game.begin(center(0, 0));
  assert.equal(game.commit(20), null);
  game.begin(center(0, 0));
  game.move(center(2, 0));
  game.cancel();
  assert.equal(game.commit(30), null);
  assert.equal(game.turn, 0);
  assert.deepEqual(game.boards[0].cells[0], [...'AABCD']);
  assert.deepEqual(drag(game, [0,0,1,0]), [[]]);
  assert.equal(game.turn, 1);
});

test('T12–T14 any number of matches adds one balloon, and rescue precedes a turn hazard', () => {
  const game = make('12');
  drag(game, [0,0,1,0]);
  drag(game, [0,0,1,0], 200);
  assert.equal(game.state.balloons, 0);
  solutions['12'].forEach((move, i) => drag(game, move, (i + 3) * 100));
  assert.equal(game.turn, 6);
  assert.equal(game.result.won, true);
});

test('T15, T20 opening the drain wins just before the deadline, loses at and after it', () => {
  for (const time of [29_999, 30_000, 30_001]) {
    const game = make('01');
    solutions['01'].slice(0, 2).forEach((move, i) => drag(game, move, (i + 1) * 100));
    assert.equal(game.result, null);
    drag(game, solutions['01'][2], time);
    assert.equal(game.result.won, time === 29_999);
    assert.equal(game.turn, time === 29_999 ? 3 : 2);
  }
  const game = make('01');
  game.begin(center(2, 2));
  game.move(center(1, 2));
  game.tick(30_000);
  assert.equal(game.drag, null);
  assert.equal(game.turn, 0);
  assert.equal(game.result.won, false);
  assert.equal(hasWaterPath(['.A','B.'], {x:0,y:0}, {x:1,y:1}), false);
});

test('T16–T18 stopping keeps time and cells, a finished attempt cannot receive another hand', () => {
  const game = make('01');
  game.begin(center(2, 2));
  game.move(center(1, 2));
  game.pause(1_200);
  assert.equal(game.drag, null);
  assert.equal(game.phase, 'paused');
  assert.equal(game.elapsed, 1_200);
  assert.equal(game.commit(90_000), null);
  game.start(90_000);
  game.tick(118_799);
  assert.equal(game.elapsed, 29_999);
  game.tick(118_800);
  assert.equal(game.result.won, false);
  const result = game.result;
  game.pause(125_000);
  game.start(128_000);
  assert.equal(game.commit(132_000), null);
  assert.equal(game.result, result);
  assert.equal(make('01').turn, 0);
});

for (const stage of stages.filter(stage=>!stage.world)) {
  test(`T20–T24 stage ${stage.id} starts without matches and has a reproducible rescue and failure`, () => {
    const game = make(stage.id);
    assert.ok(game.boards.every(board => clearGroups(board.cells).length === 0));
    for (const [i, move] of solutions[stage.id].entries()) {
      assert.equal(game.result, null);
      drag(game, move, 100 + i * 100);
    }
    assert.equal(game.result?.won, true);
    const failure = make(stage.id);
    if (stage.limit) failure.tick(stage.limit);
    else for (let turn = 1; !failure.result && turn <= stage.turns; turn++) {
      failure.begin(center(0, 0));
      failure.move(center(1, 0));
      failure.move(center(0, 0));
      failure.commit(turn * 100);
    }
    assert.equal(failure.result?.won, false);
  });
}

test('T22 wrong switch causes contact, and charging on turn 12 still counts', () => {
  const game = make('25');
  robotCollision.forEach((move, i) => drag(game, move, (i + 1) * 100));
  assert.match(game.result.reason, /足場に入った/);
  const late = make('25');
  const wait = [0,0,1,0];
  for (let i = 0; i < 7; i++) {
    late.begin(center(wait[0], wait[1]));
    late.move(center(wait[2], wait[3]));
    late.move(center(wait[0], wait[1]));
    late.commit(i * 100);
  }
  // Test the last-turn priority with the robot at the final branch and the correct direction.
  late.state.robot = [3, 2];
  late.state.switches[2] = 1;
  late.turn = 11;
  late.begin(center(0, 0));
  late.move(center(1, 0));
  late.move(center(0, 0));
  late.commit(1100);
  assert.equal(late.turn, 12);
  assert.equal(late.result.won, true);
});

test('T24 using the bridge before extinguishing the fire cannot win', () => {
  const game = make('42');
  const groups = drag(game, [6, 0, 6, 1]);
  assert.ok(groups[1].length > 0);
  assert.equal(game.state.valves, 0);
  assert.equal(game.result, null);
  const after = make('42');
  drag(after, solutions['42'][0]);
  drag(after, solutions['42'][1]);
  after.tick(60_000);
  assert.equal(after.result, null);
  drag(after, solutions['42'][2], 65_000);
  assert.equal(after.result.won, true);
});

test('T32 clearing the last reachable pair gives a retry result', () => {
  const stage = { boards: [{ x:0, rows:['AA','BA'] }], initial: () => ({}), clear() {} };
  const game = new Session(stage);
  game.start(0);
  drag(game, [0,0,1,0]);
  assert.equal(game.result.reason, '動かせる場所がありません。');
});
