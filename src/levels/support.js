import { area, at, byColumn, byRow, collect, duet, finish, makeStage, puzzle, sequence } from './rules.js';

export const supportLevels = [
  sequence({
    id:'11',title:'凍った水路の飛び石',place:'氷のはこび水路',turns:8,
    desc:'水上で氷がずれないよう、入口に近い①から②③の順で飛び石を置こう。',
    win:'3つの氷が水路をつなぎ、右岸へ渡れた！',
    boards:[puzzle(1111,7,5)],controls:[at('ice1','①',1,2),at('ice2','②',3,2),at('ice3','③',5,2)],
    steps:['ice1','ice2','ice3'],
    world:{theme:'snow',hazard:'water',field:'crossing',props:[['ice','ice1'],['ice','ice2'],['ice','ice3']]},
  }),
  makeStage({
    id:'13',title:'砂袋で水門を守る',place:'川の中の小島',turns:7,
    desc:'左と右で2回ずつ消して砂袋を積もう。左の波は3手目、右の波は5手目、両方積んだら7手目までに「結」を消そう。',
    boards:[puzzle(1313,6,5)],
    controls:[at('tie','結',3,2),area('left','左半分',0,byColumn(0,2)),area('right','右半分',0,byColumn(3,5))],
    labels:['左3列・左の袋','右3列・右の袋'],
    hand(g,fire) {
      const v=g.state.values;
      if (v.left===2 && v.right===2 && fire.has('tie')) {
        v.tie=1;
        finish(g,'左右の砂袋を結んで波をしのぎ、救助艇が着いた！');
      }
      for(const key of ['left','right']) if(fire.has(key)) v[key]=Math.min(2,(v[key] ?? 0)+1);
    },
    advance(g) {
      const {left=0,right=0}=g.state.values;
      if ((g.turn===3 && left<2) || (g.turn===5 && right<2)) {
        g.end({won:false,reason:'砂袋が足りず、波が小島まで届いた。'});
      }
    },
    status:(g,clock,p)=>[g.state.values.left===2 && g.state.values.right===2?'「結」で左右の袋をつなごう':`砂袋 左 ${g.state.values.left ?? 0}/2　右 ${g.state.values.right ?? 0}/2`,clock,p],
    world:{theme:'harbor',hazard:'wave',props:[['sandbags','left',2],['boat'],['sandbags','right',2]]},
  }),
  sequence({
    id:'14',title:'木の梁で屋根を支える',place:'雪の木造小屋',limit:36_000,
    desc:'左で横梁を送り、右で柱を立てる。最後に左の「留」で梁と柱を固定しよう。',
    win:'梁と柱を固定して屋根を支え、出口までのすき間ができた！',
    boards:[puzzle(1414,4,4),puzzle(1415,4,4,{x:5})],
    controls:[area('beam','左の横梁',0),area('post','右の柱',1),at('brace','留',1,2)],
    labels:['横梁・留め具','柱'],steps:['beam','post','brace'],
    world:{theme:'snow',hazard:'roof',props:[['beam','beam'],['pins','brace'],['post','post']]},
  }),
  sequence({
    id:'15',title:'布で強風を受ける',place:'風の強い屋上',turns:9,
    desc:'「左柱」と「右柱」を立て、最後に「布」を含めて2種類の絵柄を同時に消そう。',
    win:'布が風を受け止め、屋上の扉へ歩けた！',
    boards:[puzzle(1515,6,4)],
    controls:[at('left','左柱',0,2),at('cloth','布',2,1),at('right','右柱',5,2)],
    steps:['left','right',duet('cloth','「布」を含めて2種類同時に消そう')],
    world:{theme:'tower',hazard:'wind',props:[['post','left'],['curtain','cloth'],['post','right']]},
  }),
  collect({
    id:'16',title:'浮き樽で桟橋を戻す',place:'波立つ小港',turns:10,
    desc:'左右の「樽」をそれぞれ2回消し、浮き樽を両端に入れて桟橋を水平にしよう。',
    win:'両端がそろい、水平になった桟橋を渡れた！',
    boards:[puzzle(1616,3,4),puzzle(1617,3,4,{x:4})],
    controls:[at('left','左樽',1,1),at('right','右樽',1,2,1)],
    needs:{left:2,right:2},labels:['左端','右端'],
    world:{theme:'harbor',hazard:'wave',field:'crossing',props:[['barrels','left',2],['balance'],['barrels','right',2]]},
  }),
  makeStage({
    id:'17',title:'羊毛で落下を受け止める',place:'ロープウェイの終点',turns:9,
    desc:'中央の2列で3回消して羊毛を積もう。最後に左右の籠を同じ手で消し、ロープを両側から引こう。',
    boards:[puzzle(1717,6,5)],labels:['左籠','中央籠','右籠'],
    controls:[area('left','左',0,byColumn(0,1)),area('middle','中',0,byColumn(2,3)),area('right','右',0,byColumn(4,5))],
    hand(g,fire) {
      if (g.state.values.middle===3 && fire.has('left') && fire.has('right')) {
        finish(g,'両端のロープが外れ、中央の羊毛が落下を受け止めた！');
      }
      for(const key of fire) g.state.values[key]=Math.min(3,(g.state.values[key] ?? 0)+1);
    },
    advance(g) {
      if (g.turn!==g.stage.turns) return;
      if (g.state.values.middle>=3) g.end({won:false,reason:'ロープを両側から引くのが間に合わなかった。'});
      else g.end({won:false,reason:'ゴンドラの真下に羊毛が足りなかった。'});
    },
    status:(g,clock,p)=>[g.state.values.middle===3?'左と右の籠を同じ手で消そう':`中央の羊毛 ${g.state.values.middle ?? 0}/3 束`,clock,p],
    world:{theme:'mountain',hazard:'wind',field:'gondola',props:[['wool','left',3],['wool','middle',3],['wool','right',3]]},
  }),
  sequence({
    id:'18',title:'石板の坂を低い順に作る',place:'霧の石切り場',turns:10,
    desc:'低い「短」から「中」「長」の順に石板を置き、避難窓への坂をつなごう。',
    boards:[puzzle(1818,4,6)],controls:[at('short','短',1,4),at('middle','中',2,2),at('long','長',1,0)],
    steps:['short','middle','long'],win:'3枚の石板が支え合い、坂を登って避難窓へ出られた！',
    world:{theme:'mine',hazard:'mist',field:'ramp',props:[['slab','short'],['slab','middle'],['slab','long']]},
  }),
  makeStage({
    id:'19',title:'足場を作りながら水車を渡る',place:'板を運ぶ水車小屋',turns:10,
    desc:'ピースを消した手で、指を離した列から板を送る。左2列・中央1列・右2列から1枚ずつ水車に乗せよう。',
    boards:[puzzle(1919,5,5)],labels:['左2列','中央1列','右2列'],
    hand(g,_,groups,move) {
      if (!groups[0].length) return;
      const key=move.x<2?'left':move.x===2?'middle':'right';
      const v=g.state.values;
      v[key]=1;
      if(v.left && v.middle && v.right) finish(g,'3つの溝に板がそろい、水車を渡れた！');
    },
    status:(g,clock,p)=>[`水車の板　左 ${g.state.values.left ?? 0}　中 ${g.state.values.middle ?? 0}　右 ${g.state.values.right ?? 0}`,clock,p],
    world:{theme:'mill',hazard:'water',field:'crossing',props:[['supply','left'],['wheel'],['supply','middle'],['supply','right']]},
  }),
  makeStage({
    id:'20',title:'重りをそろえて床を水平にする',place:'凍った天びんの間',turns:10,
    desc:'中央の「外」で直前の重りを外せる。左右で消した数をそろえ、両方を5以上にしよう。そろえた次の手で「外」を消して固定しよう。',
    boards:[puzzle(2020,9,4)],labels:['左4列・左の皿','中央・外す','右4列・右の皿'],
    controls:[at('undo','外',4,1)],
    initial:()=>({history:[],values:{left:0,right:0}}),
    hand(g,fire,groups) {
      const {values,history}=g.state;
      if (values.left>=5 && values.left===values.right && fire.has('undo')) {
        finish(g,'左右の重さをそろえて床を固定できた！');
        return;
      }
      if (fire.has('undo') && history.length) values[history.pop()]--;
      for (const {x,y} of groups[0]) {
        if (x===4) continue;
        const key=x<4?'left':'right';
        values[key]++;
        history.push(key);
      }
    },
    status:(g,clock,p)=>[g.state.values.left>=5 && g.state.values.left===g.state.values.right?'「外」で床を固定しよう':`各5以上　左 ${g.state.values.left}　右 ${g.state.values.right}`,clock,p],
    world:{theme:'snow',hazard:'melt',field:'tilt',props:[['weights','left',8],['balance'],['weights','right',8]]},
  }),
];
