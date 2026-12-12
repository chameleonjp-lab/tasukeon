import { area, at, duet, makeStage, finish, puzzle, sequence } from './rules.js';

export const machineLevels = [
  sequence({
    id:'32',title:'オーブンの熱を切る',place:'過熱する調理室',limit:44_000,
    desc:'「冷」で冷却。「電」は別の手で2回。温度が下がってから「扉」を消す。',
    boards:[puzzle(3232,6,4)],controls:[at('cool','冷',1,1),at('power','電',2,2),at('door','扉',4,1)],
    steps:['cool','power','power',{keys:['door'],when:g=>g.elapsed-g.state.offAt>=2100,hint:g=>g.elapsed-g.state.offAt<2100?`冷却中　あと ${Math.ceil((2100-g.elapsed+g.state.offAt)/1000)} 秒`:'「扉」を消そう'}],
    onStep(g,key) { if(key==='power' && g.state.values.power===2) g.state.offAt=g.elapsed; },
    win:'冷却と電源停止で温度が下がり、扉が開いた！',
    world:{theme:'forge',hazard:'heat',props:[['fan','cool'],['switch','power',2],['shutter','door']]},
  }),
  makeStage({
    id:'33',title:'風車の羽根を順に止める',place:'山風の風車通路',turns:16,
    desc:'一手ごとに風車が90度回る。表示中の番号の印を消し、違う位置に留め具を3つ掛けよう。',
    boards:[puzzle(3333,6,6,{mask:['-****-','******','******','******','******','-****-']})],
    controls:[at('pin1','①',1,1),at('pin2','②',4,1),at('pin3','③',4,4),at('pin4','④',1,4)],
    hand(g,fire) {
      const key='pin'+((g.turn-1)%4+1);
      if(!fire.has(key) || g.state.values[key]) return;
      g.state.values[key]=1;
      if(Object.keys(g.state.values).length===3) finish(g,'3つの留め具で風車が止まり、通路を渡れた！');
    },
    status(g,clock,p) {
      const position=g.turn%4;
      const fixed=g.state.values['pin'+(position+1)];
      return [`留め具 ${Object.keys(g.state.values).length}/3　今は${['①','②','③','④'][position]}${fixed?'（済）':''}`,clock,p];
    },
    world:{theme:'mill',hazard:'wind',props:[['windmill'],['pins','pin1'],['pins','pin2'],['pins','pin3'],['pins','pin4']]},
  }),
  makeStage({
    id:'34',title:'上昇リフトを出口の高さで止める',place:'3つの乗り場がある昇降路',turns:11,
    desc:'「減」で減速し、高さが安全範囲になったら「止」。止めた次の手で「固」を消そう。',
    boards:[puzzle(3434,3,7)],controls:[at('brake','減',1,5),at('stop','止',1,3),at('lock','固',1,1)],
    initial:()=>({rise:0,speed:.94}),
    hand(g,fire) {
      const s=g.state;
      if (s.values.stop && fire.has('lock')) {
        s.values.lock=1;
        finish(g,'乗り場で固定爪が掛かり、リフトから降りられた！');
      } else if (!s.values.stop && fire.has('stop') && s.values.brake && s.rise>=.72 && s.rise<=1.65) {
        s.values.stop=1;
        s.speed=0;
      } else if (fire.has('brake') && !s.values.brake) {
        s.values.brake=1;
        s.speed=.37;
      }
    },
    advance(g) {
      const s=g.state;
      s.rise+=s.speed;
      if (s.rise>=3.05) g.end({won:false,reason:'リフトが安全な乗り場を通り過ぎ、天井まで届いた。'});
    },
    status:(g,clock)=>[g.state.values.stop ? '「固」で乗り場に固定' : g.state.values.brake ?
      (g.state.rise>=.72 && g.state.rise<=1.65?'安全範囲・「止」を消そう':`高さ ${g.state.rise.toFixed(1)}・安全 0.7〜1.6`) : 'まず「減」でスピードを落とす',
      clock,g.state.rise/3.1],
    world:{theme:'mine',hazard:'roof',field:'lift',props:[['brake','brake'],['rail','stop'],['pins','lock']]},
  }),
  makeStage({
    id:'35',title:'開きすぎる水門を閉める',place:'激流の取水門',limit:45_000,
    desc:'27秒以内に中央の「止」で門を止める。開始から45秒以内に四隅の違う2カ所から別々の手で動力を送ろう。',
    boards:[puzzle(3535,5,5)],
    controls:[at('brake','止',2,2),at('a','①',0,0),at('b','②',4,0),at('c','③',0,4),at('d','④',4,4)],
    hand(g,fire) {
      const values=g.state.values;
      if (!values.brake) {
        if (fire.has('brake')) values.brake=1;
        return;
      }
      const corner=['a','b','c','d'].find(key=>fire.has(key) && !values[key]);
      if(corner) values[corner]=1;
      if (Object.keys(values).length>=3) finish(g,'四隅の2カ所から力が届き、水門が閉じて船は岸へ戻った！');
    },
    onTick(g) {
      if (g.elapsed>=27_000 && !g.state.values.brake) g.end({won:false,reason:'開き続けた水門に船が引き込まれた。'});
    },
    status:(g,clock,p)=>[g.state.values.brake ? `動力 ${Object.keys(g.state.values).length-1}/2` : '中央のブレーキ「止」へ',g.state.values.brake?clock:`残り ${Math.ceil(Math.max(0,27000-g.elapsed)/1000)} 秒`,
      g.state.values.brake?p:Math.min(1,g.elapsed/27_000)],
    world:{theme:'canal',hazard:'wave',field:'boat',props:[['brake','brake'],['sluice'],['winch','a'],['winch','d']]},
  }),
  sequence({
    id:'36',title:'切れかけの吊りかごを巻き上げる',place:'断崖の滑車台',turns:12,
    desc:'右の留め金を2回、左の巻き上げを2回。最後は左を含めて2種類同時に消そう。',
    boards:[puzzle(3636,4,5),puzzle(3637,4,5,{x:5})],labels:['巻き上げ','留め金'],
    controls:[area('winch','左の巻き上げ',0),area('clip','右の留め金',1)],
    steps:['clip','clip','winch',duet('winch','左を含めて2種類同時に消そう')],win:'補助ロープがかごを支え、足場と同じ高さに上がった！',
    world:{theme:'mountain',hazard:'wind',field:'lift',props:[['winch','winch',2],['rope','clip',2]]},
  }),
  sequence({
    id:'37',title:'雪かき車の順路を変える',place:'雪に閉ざされた通路',turns:11,
    desc:'「止」で分岐前に止め、「向」で空き地側へ向けてから「進」で再発進させよう。',
    boards:[puzzle(3737,6,5)],controls:[at('stop','止',0,2),at('turn','向',3,2),at('start','進',5,1)],
    steps:['stop','turn','start'],win:'雪かき車が空き地へ雪を運び、扉の前が空いた！',
    world:{theme:'snow',hazard:'plow',props:[['brake','stop'],['rail','turn'],['switch','start']]},
  }),
  makeStage({
    id:'38',title:'3本の管で圧力をそろえる',place:'圧力計の並ぶ機関室',turns:14,
    desc:'各列の＋で圧力を上げ、－で逃がす。3本を2〜3の範囲に入れて2手保ったら、次に「固」を消そう。',
    boards:[puzzle(3838,6,5)],labels:['左管','中央管','右管'],
    controls:[at('lock','固',3,2),...Array.from({length:3},(_,i)=>[at('up'+i,'＋',2*i,1),at('down'+i,'－',2*i+1,3)]).flat()],
    initial:()=>({pressure:[4,1,3],stable:0}),
    hand(g,fire) {
      const s=g.state;
      if(s.stable>=2 && fire.has('lock')) {
        finish(g,'3本の管を固定し、機関室の扉が開いた！');
        return;
      }
      s.pressure=s.pressure.map((p,i)=>Math.max(0,p+Number(fire.has('up'+i))-Number(fire.has('down'+i))));
      s.pressure.forEach((n,i)=>s.values['pipe'+i]=n);
      if(s.pressure.some(p=>p>5)) g.end({won:false,reason:'圧力が上限を超え、扉が閉まった。'});
      else if(s.pressure.every(p=>p>=2 && p<=3)) {
        s.stable=Math.min(2,s.stable+1);
      } else s.stable=0;
    },
    status:(g,clock,p)=>[g.state.stable>=2?'「固」で3本の管を固定しよう':`圧力 ${g.state.pressure.join('・')}　維持 ${g.state.stable}/2`,clock,p],
    world:{theme:'workshop',hazard:'steam',props:[['gauge','pipe0',6],['gauge','pipe1',6],['gauge','pipe2',6]]},
  }),
  makeStage({
    id:'39',title:'洗浄水をガラス戸で止める',place:'横噴射の洗浄室',turns:10,
    desc:'左で上、右で下の戸を閉める。次に狙われる段を見て、上下を2段ずつ閉めよう。最後に「栓」を消して水を止める。',
    boards:[puzzle(3939,7,4)],controls:[at('upper','上',1,1),at('lower','下',5,2),at('plug','栓',3,1)],
    initial:()=>({splashed:0}),
    hand(g,fire) {
      const s=g.state;
      if(s.values.upper===2 && s.values.lower===2 && fire.has('plug')) finish(g,'上下の戸がかみ合い、洗浄水を遮ることができた！');
      for(const key of ['upper','lower']) if(fire.has(key)) s.values[key]=Math.min(2,(s.values[key] ?? 0)+1);
    },
    advance(g) {
      const s=g.state, key=g.turn%2?'upper':'lower';
      if (!(s.values[key]>0) && ++s.splashed>=4) g.end({won:false,reason:'狙われた段が開いていて、水が避難口まで届いた。'});
    },
    status:(g,clock,p)=>[g.state.values.lower===2 && g.state.values.upper===2?'「栓」で水を止めよう':`次は${g.turn%2?'下':'上'}　戸 ${g.state.values.upper ?? 0}/2・${g.state.values.lower ?? 0}/2`,clock,Math.max(p,g.state.splashed/4)],
    world:{theme:'canal',hazard:'jet',props:[['glass','upper',2],['glass','lower',2]]},
  }),
  sequence({
    id:'40',title:'磁石で鍵を渡す',place:'磁石レールの鍵室',limit:40_000,
    desc:'左・中央・右の①②③の順で磁石を動かそう。②の手では2種類同時に消そう。',
    boards:[puzzle(4040,6,5)],controls:[at('left','①',0,2),at('mid','②',2,3),at('right','③',5,1)],
    steps:['left',duet('mid','②を含めて2種類同時に消そう'),'right'],win:'磁石で受け渡した鍵が届き、出口を開けられた！',
    world:{theme:'mine',hazard:'sand',props:[['magnet','left'],['magnet','mid'],['magnet','right'],['key']]},
  }),
];
