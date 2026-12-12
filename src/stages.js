import { hasWaterPath } from './board.js';
import { expandedLevels } from './levels/index.js';

const refillOrder = 'DBCAABDCACBDBAACDBBDACBCADCABBCDDBAC';
const split = (left, right, columns) => [
  { x: 0, rows: left, feed: refillOrder },
  { x: columns + 1, rows: right, feed: 'BCDA' + refillOrder },
];

export const arrows = ['→', '↓', '←', '↑'];
const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const robotSwitches = [[1, 1], [1, 2], [3, 2]];
export const robotTrack = [
  [[0, 1], [1, 1]], [[1, 1], [2, 1]], [[1, 1], [1, 2]], [[1, 2], [2, 2]],
  [[2, 2], [3, 2]], [[3, 2], [3, 3]], [[3, 2], [4, 2]], [[4, 2], [5, 2]],
];
const robotDefaults = { '0,1': 0, '2,1': 2, '2,2': 0 };
const clearedAt = (groups, board, x, y) => groups[board].some(cell => cell.x === x && cell.y === y);
const won = reason => ({ won: true, reason });
const lost = reason => ({ won: false, reason });

const originalStages = [
  {
    waters: [{ from:[0,0],to:[6,6],board:0 }],
    id: '01', title: '曲がり排水路', place: '苔むした水路', icon: 'water', limit: 30_000,
    short: '穴をつなげて、水を逃がそう。',
    instructions: '葉、しずく、星を3個ずつ消そう。消した穴が上下左右につながると、左上の「入」から右下の「排」へ水が流れるよ。制限は30秒。',
    boards: [{ x: 0, rows: ['.#EDF##', 'AADEF##', '#FADD##', '#..####', 'BDB#EDC', 'CBE#CFC', '#....#.'] }],
    marks: [{ x: 0, y: 0, text: '入', kind: 'water' }, { x: 6, y: 6, text: '排', kind: 'water' }],
    initial: () => ({}),
    status(game) {
      const grid=game.boards[0].cells;
      let goal='「入」から「排」へ水を通そう';
      if(game.result?.won) goal='排水完了！';
      else if(grid[1][0]==='.' && grid[2][1]==='.') {
        goal=grid[4][1]==='.' && grid[5][1]==='.'?'右下の「排」まで水を流そう':'しずくを消して水を下へ';
      }
      const left=Math.max(0,Math.ceil((this.limit-game.elapsed)/1000));
      return [goal,`残り ${left} 秒`,game.elapsed/this.limit];
    },
    clear(game) {
      if (hasWaterPath(game.boards[0].cells, { x: 0, y: 0 }, { x: 6, y: 6 })) {
        game.end(won('排水口まで水が流れ、足場が安全になった！'));
      }
    },
    deadline: '水が足場まで上がった。',
  },
  {
    id: '12', title: '風船で井戸を上がる', place: '月明かりの井戸', icon: 'balloon', turns: 6,
    short: '風船を4個つけて、井戸の外へ。',
    instructions: 'ピースを消すたびに風船が1個付く。4個で脱出！ 水は一手ごとに上がり、6段目で足場に届く。',
    boards: [{ x: 0, rows: ['AABCD', 'BBADC', 'CDDBA', 'BAACA', 'ACCBD'], feed: refillOrder }],
    marks: [],
    initial: () => ({ balloons: 0 }),
    clear(game, groups) {
      if (groups[0].length && ++game.state.balloons === 4) {
        game.end(won('風船4個で井戸の縁まで浮かんだ！'));
      }
    },
    advance(game) {
      if (game.turn === 6) game.end(lost('井戸の水が足場に届いた。'));
    },
  },
  {
    id: '25', title: 'お掃除ロボット', place: '地下の貯蔵庫', icon: 'robot', turns: 12,
    short: '分岐を回し、ロボットを充電台へ。',
    instructions: '①②③の印を含めて消すと、同じ番号の矢印が時計回りに90度回転。ロボットは一手ごとに進む。足場に着く前に充電台へ誘導しよう。',
    boards: [{ x: 0, rows: ['ABCDAB', 'ACABDC', 'CBBDCA', 'BDCADB', 'CABCDA', 'DACBCD'], feed: refillOrder }],
    marks: [
      { x: 1, y: 1, text: '1', kind: 'amber' },
      { x: 3, y: 2, text: '2', kind: 'amber' },
      { x: 4, y: 4, text: '3', kind: 'amber' },
    ],
    initial: () => ({ robot: [0, 1], switches: [0, 3, 0], charged: false }),
    clear(game, groups) {
      this.marks.forEach(({ x, y }, i) => {
        if (clearedAt(groups, 0, x, y)) game.state.switches[i] = (game.state.switches[i] + 1) % 4;
      });
    },
    advance(game) {
      const state = game.state;
      const position = state.robot.toString();
      const i = robotSwitches.findIndex(point => point.toString() === position);
      const [dx, dy] = directions[i >= 0 ? state.switches[i] : robotDefaults[position]] ?? [0, 0];
      const next = [state.robot[0] + dx, state.robot[1] + dy];
      if (robotTrack.some(([a, b]) =>
        (a.toString() === position && b.toString() === next.toString()) ||
        (b.toString() === position && a.toString() === next.toString()))) state.robot = next;

      if (state.robot.toString() === '4,2') {
        game.end(lost('ロボットがカメレオンの足場に入った。'));
      } else if (state.robot.toString() === '3,3') {
        state.charged = true;
        game.end(won('ロボットが充電台で止まり、出口までの道が空いた！'));
      } else if (game.turn === this.turns) {
        game.end(lost('12手のうちにロボットを充電台まで誘導できなかった。'));
      }
    },
  },
  {
    id: '31', title: '沈む天井', place: '古い石造りの回廊', icon: 'beam', turns: 5,
    short: '左右の支柱を伸ばし、継ぎ目を固定。',
    instructions: '消した側の支柱が一手に1段伸びる。左右を2段にそろえ、右の「継」を含めて消そう。5手で天井が落ちる。',
    boards: split(['ABA', 'BAB', 'CCD', 'DDC', 'ABC', 'BCA'],
      ['BCA', 'CBB', 'ADC', 'DCD', 'BDA', 'CAB'], 3),
    marks: [{ x: 5, y: 2, text: '継', kind: 'amber' }],
    labels: ['左の支柱', '右の支柱'],
    initial: () => ({ supports: [0, 0], gap: [6, 6] }),
    clear(game, groups) {
      game.state.supports = game.state.supports.map((support, i) =>
        Math.min(2, support + Number(groups[i].length > 0)));
      if (game.state.supports.every(value => value === 2) && clearedAt(groups, 1, 1, 2)) {
        game.end(won('左右の支柱と継ぎ目が固定され、出口が開いた！'));
      }
    },
    advance(game) {
      game.state.gap = game.state.gap.map((gap, i) => Math.max(game.state.supports[i], gap - 1));
      if (game.turn>=this.turns || game.state.gap.some(gap => gap <= 1)) game.end(lost('支柱が足りず、天井が低くなりすぎた。'));
    },
  },
  {
    id: '42', title: '炎と吊り橋', place: '火の粉が舞う峡谷', icon: 'fire', limit: 35_000,
    short: '火の粉を止めてから、橋を下ろそう。',
    instructions: '左の盤面で異なる2手に消去して消火。火の粉が止まったら、次の手から右の盤面で橋を下ろせる。消火までは35秒。',
    boards: split(['ABCD', 'BABC', 'CDDA', 'DCBA'], ['DCAB', 'CBAD', 'ACDB', 'BBAC'], 4),
    marks: [],
    labels: ['消火弁', '吊り橋'],
    initial: () => ({ valves: 0 }),
    clear(game, groups) {
      const alreadyOut = this.clockStopped(game);
      if (groups[0].length && !alreadyOut) game.state.valves++;
      if (alreadyOut && groups[1].length) game.end(won('火の粉が止まり、カメレオンが橋を渡った！'));
    },
    clockStopped: game => game.state.valves === 2,
    deadline: '消火が間に合わず、火の粉が足場まで届いた。',
  },
];

export const stages = [...originalStages,...expandedLevels].sort((a,b)=>a.id.localeCompare(b.id));
