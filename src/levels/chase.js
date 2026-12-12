import { area, at, byColumn, byRow, duet, finish, makeStage, puzzle, sequence } from './rules.js';

export const chaseLevels = [
  makeStage({
    id:'21',title:'かにを貝殻で誘導する',place:'貝殻の砂浜',turns:11,
    desc:'「中」でかにの注意を引き、次の手から「左」で誘導する。離れたら「門」へ。「右」を鳴らすとかにが戻る。',
    boards:[puzzle(2121,5,5)],
    controls:[at('left','左',0,2),at('middle','中',2,4),at('right','右',4,2),at('gate','門',4,0)],
    initial:()=>({lure:'middle',attention:false,separation:0}),
    hand(g,fire) {
      const s=g.state;
      if(fire.has('right')){
        s.lure='right';
        s.attention=false;
      } else if(s.lure==='left' && s.separation>=2 && fire.has('gate')){
        s.values.gate=1;
        finish(g,'かにが左の貝殻に気を取られている間に、右の門を開けた！');
      } else if(s.attention && fire.has('left')) s.lure='left';
      else if(fire.has('middle')){
        s.lure='middle';
        s.attention=true;
      }
    },
    advance(g) {
      const s=g.state;
      s.values={left:Number(s.lure==='left'),right:Number(s.lure==='right'),middle:Number(s.attention&&s.lure==='middle')};
      s.separation=s.lure==='left'?Math.min(2,s.separation+1):0;
      if(s.lure==='right' && g.turn>=3) g.end({won:false,reason:'かにが右の出口へ来てしまった。'});
    },
    status:(g,clock,p)=>{
      const s=g.state;
      return [s.lure==='left'?s.separation>=2?'離れた今のうちに「門」':'かにが左へ移動中':s.attention?'「左」で出口から遠ざけよう':'「中」でかにの注意を引こう',clock,p];
    },
    world:{theme:'beach',hazard:'crab',props:[['shell','left'],['shell','middle'],['shell','right'],['shutter','gate']]},
  }),
  sequence({
    id:'22',title:'二つの通路を行き来する見張り',place:'照明のある地下通路',turns:10,
    desc:'「左」の遮蔽板を下ろして連絡路へ。「右」で2枚目を下ろしたら、中央の「鍵」を含めて2種類同時に消そう。',
    boards:[puzzle(2222,6,4)],controls:[at('left','左',1,1),at('right','右',4,2),at('key','鍵',2,2)],
    steps:['left','right',duet('key','「鍵」を含めて2種類同時に消そう')],win:'2本の通路を影で隠し、見張りをかわして通れた！',
    world:{theme:'dusk',hazard:'search',props:[['screen','left'],['screen','right']]},
  }),
  makeStage({
    id:'23',title:'足音で番犬を遠ざける',place:'番犬の倉庫',turns:10,
    desc:'「左」で番犬をそらしたあと、3手のうちに「鍵」→「戸」と消そう。「右」を鳴らすと番犬が戻る。',
    boards:[puzzle(2323,5,5)],controls:[at('left','左',0,2),at('key','鍵',2,4),at('door','戸',2,2),at('right','右',4,2)],
    initial:()=>({distracted:0,approach:0}),
    hand(g,fire) {
      const s=g.state;
      const hadTime=s.distracted>0;
      if (fire.has('right')) s.distracted=0;
      else if (fire.has('left')) {s.distracted=4;s.approach=Math.max(0,s.approach-1);}
      else if (fire.has('key') && hadTime && !s.values.key) s.values.key=1;
      else if (fire.has('door') && hadTime && s.values.key) {
        s.values.door=1;
        finish(g,'番犬が鳴り板へ向かっている間に、引き戸を通れた！');
      }
    },
    advance(g) {
      const s=g.state;
      if (s.distracted) s.distracted--;
      else if (++s.approach>=4) g.end({won:false,reason:'番犬が引き戸の前まで戻ってきた。'});
      s.values.left=s.distracted>0?1:0;
      s.values.right=s.distracted>0?0:1;
    },
    status:(g,clock)=>[g.state.distracted ? `${g.state.values.key?'「戸」を開く':'「鍵」を取る'}・あと ${g.state.distracted} 手` : '左の鳴り板を使おう',clock,g.state.approach/4],
    world:{theme:'workshop',hazard:'dog',props:[['gong','left'],['shutter','door'],['gong','right']]},
  }),
  sequence({
    id:'24',title:'影をつないで見つからずに渡る',place:'見張り灯の裏通り',limit:44_000,
    desc:'相手の近い①から②③の順で布を下ろし、影を出口までつなごう。',
    boards:[puzzle(2424,6,5)],controls:[at('shade1','①',1,3),at('shade2','②',3,2),at('shade3','③',5,1)],
    steps:['shade1','shade2','shade3'],win:'3枚の布の影をつなぎ、灯りに見つからず出口へ着いた！',
    world:{theme:'dusk',hazard:'search',props:[['curtain','shade1'],['curtain','shade2'],['curtain','shade3']]},
  }),
  makeStage({
    id:'26',title:'動く歩道の向きを変える',place:'自動歩道の整備室',turns:9,
    desc:'3本の帯は手を離して消すたび向きが反転。中央を←にして待避し、4手目に点検車が通った後で→に戻そう。',
    boards:[puzzle(2626,5,6)],labels:['上・中央・下の各2段'],
    controls:[area('upper','上',0,byRow(0,1)),area('main','中央',0,byRow(2,3)),area('lower','下',0,byRow(4,5))],
    initial:()=>({sheltered:false,values:{upper:0,main:0,lower:0}}),
    hand(g,fire) {
      const s=g.state;
      for(const key of fire) s.values[key]=1-s.values[key];
      if (s.values.main && !s.sheltered) s.sheltered=true;
      if (s.sheltered && g.turn>4 && fire.has('main') && !s.values.main) finish(g,'点検車を先に通し、動く歩道で出口に着いた！');
    },
    advance(g) {
      if (g.turn===4 && !g.state.values.main) g.end({won:false,reason:'歩道が同じ方向を向き、点検車と鉢合わせした。'});
    },
    status:(g,clock,p)=>[`歩道 ${Object.values(g.state.values).map(n=>n?'←':'→').join(' ')}　${g.turn<4?'点検車が接近':'通過済み'}`,clock,p],
    world:{theme:'workshop',hazard:'cart',props:[['belt','upper'],['belt','main'],['belt','lower']]},
  }),
  sequence({
    id:'27',title:'鉱山の台車をかわす',place:'鉱山の待避線',turns:10,
    desc:'Aで待避線へ入り、もう一度Aで後続車を本線に通す。次の手でBを切り替えて出口へ。',
    boards:[puzzle(2727,7,4)],controls:[at('a','A',1,2),at('b','B',5,1)],
    steps:['a','a','b'],win:'後ろの台車をかわし、待避線から出口へ戻れた！',
    world:{theme:'mine',hazard:'cart',props:[['rail','a',2],['trolley'],['rail','b']]},
  }),
  sequence({
    id:'28',title:'回転扉で道をずらす',place:'十字路の回転室',turns:9,
    desc:'先に下腕でブラシを下へ流す。次は右腕で待避し、最後は上腕で出口につなごう。',
    boards:[puzzle(2828,7,7,{mask:['--***--','--***--','*******','*******','*******','--***--','--***--']})],
    controls:[area('down','下腕',0,byRow(5,6)),area('right','右腕',0,byColumn(5,6)),area('up','上腕',0,byRow(0,1))],
    steps:['down','right','up'],
    initial:()=>({door:2}),
    onStep(g,key) { g.state.door={down:1,right:0,up:3}[key]; },
    win:'ブラシの通り道をずらし、上の出口へ着いた！',
    world:{theme:'tower',hazard:'brush',props:[['rotor','right'],['rail','down'],['shutter','up']]},
  }),
  makeStage({
    id:'29',title:'ランタンで虫の群れをそらす',place:'夕暮れの池と小舟',turns:10,
    desc:'虫は最後につけた明かりへ集まる。左に2灯ともして1手待ち、右の「岸」で接岸。先に右で消すと虫が戻るよ。',
    boards:[puzzle(2929,4,4),puzzle(2930,4,4,{x:5})],labels:['左岸','右岸'],
    controls:[at('dock','岸',1,1,1),area('left','左岸',0),area('right','右岸',1)],
    initial:()=>({last:'boat',leftAge:0}),
    hand(g,fire) {
      const s=g.state;
      if(s.last==='left' && s.leftAge>=2 && s.values.left===2 && fire.has('dock')) {
        finish(g,'虫の群れが左岸へ移り、小舟を右の桟橋につけられた！');
        return;
      }
      for(const key of fire) {
        if(key==='dock') continue;
        s.values[key]=Math.min(2,(s.values[key] ?? 0)+1);
        s.last=key;
        s.leftAge=0;
      }
    },
    advance(g) {
      const s=g.state;
      if(s.last==='left') s.leftAge++;
    },
    status:(g,clock,p)=>[g.state.last==='left' && g.state.values.left===2 ? (g.state.leftAge>=2?'今だ！右の「岸」で接岸':'あと1手、両岸の灯りを避けよう'):`左岸 ${g.state.values.left ?? 0}/2灯　虫は${{left:'左岸',right:'右岸',boat:'小舟'}[g.state.last]}へ`,clock,p],
    world:{theme:'dusk',hazard:'insects',field:'boat',props:[['lamps','left',2],['lamps','right',2]]},
  }),
  sequence({
    id:'30',title:'2体を別々の見張り台へ運ぶ',place:'ふたつの塔の連絡橋',limit:54_000,
    desc:'先に危ない「左」のはしご、次に「右」のはしごを下ろす。最後は「橋」を含めて2種類同時に消そう。',
    boards:[puzzle(3030,6,6)],controls:[at('left','左',0,3),at('right','右',5,3),at('join','橋',3,1)],
    steps:['left','right',duet('join','「橋」を含めて2種類同時に消そう')],win:'2体ともそれぞれの台に避難し、連絡橋から出られた！',
    world:{theme:'tower',hazard:'brush',field:'team',props:[['ladder','left'],['bridge','join'],['ladder','right']]},
  }),
];
