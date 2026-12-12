import { hasWaterPath } from '../board.js';
import { area, at, byColumn, clamp, duet, either, shaped, finish, makeStage, puzzle, sequence } from './rules.js';

export const combinedLevels = [
  sequence({
    id:'41',title:'雨水で回した水車で門を開ける',place:'雨の水車門',limit:48_000,
    desc:'下の盤面で「歯」をつなぎ、上の水路で2種類同時に消そう。下の「門」を消すと開くよ。',
    boards:[puzzle(4141,4,5),puzzle(4142,4,4,{y:5})],labels:['上5段・水路／下4段・歯車'],
    controls:[area('water','上の水路',0),at('gears','歯',2,1,1),at('door','門',1,2,1)],
    steps:['gears',duet('water','上の水路を含めて2種類同時に消そう'),'door'],win:'歯車を通して水車の力が伝わり、門が開いた！',
    world:{theme:'mill',hazard:'water',props:[['fork','water'],['wheel','water'],['gear','gears']]},
  }),
  sequence({
    id:'43',title:'配管を閉じて霧を晴らす',place:'温風と冷風の実験室',limit:40_000,
    desc:'「温」か「冷」の片方を閉じて新しい霧を止める。次は「換」としずくを同じ手で消して、最後に「戸」を開けよう。',
    boards:[puzzle(4343,6,6)],controls:[at('hot','温',0,2),at('cold','冷',5,3),at('vent','換',2,2),at('door','戸',4,1)],
    steps:[either('hot','cold'),shaped('vent','「換」としずくを同じ手で消そう','B'),'door'],win:'新しい霧が止まり、換気すると道が見えた！',
    world:{theme:'workshop',hazard:'mist',props:[['pipe','hot'],['vent','vent'],['pipe','cold']]},
  }),
  sequence({
    id:'44',title:'流れを利用して救命輪を届ける',place:'流木が流れる分岐川',limit:42_000,
    desc:'右で仕切りを動かしてから、左で救命輪を流す。右の「綱」で輪を岸へ引き寄せよう。',
    boards:[puzzle(4444,3,4),puzzle(4445,3,4,{x:4})],labels:['上流・輪','下流・仕切りと綱'],
    controls:[area('ring','左の救命輪',0),area('fork','右の仕切り',1),at('rope','綱',1,2,1)],
    steps:['fork','ring','rope'],win:'救命輪が流木に届き、綱を引いて岸に上がれた！',
    world:{theme:'canal',hazard:'wave',field:'boat',props:[['ring','ring'],['fork','fork'],['rope','rope']]},
  }),
  sequence({
    id:'45',title:'2部屋の水を移してから抜く',place:'連絡窓のある二つの水槽',turns:11,
    desc:'「連」で右へ水を送り、もう一度「連」で浮き台を右へ。渡ったあとに「排」を含めて2種類同時に消そう。',
    boards:[puzzle(4545,4,5),puzzle(4546,4,5,{x:5})],labels:['左の水槽','右の水槽'],
    controls:[at('transfer','連',3,2),at('drain','排',2,4,1)],
    steps:['transfer','transfer',duet('drain','「排」を含めて2種類同時に消そう')],win:'浮き台を右へ運び、水を抜いて出口の高さへ着いた！',
    world:{theme:'canal',hazard:'water',field:'rooms',props:[['valve','transfer',2],['sluice','drain']]},
  }),
  makeStage({
    id:'46',title:'光で種を育てて逃げ道を作る',place:'砂に埋もれる温室',limit:51_000,
    desc:'左の「入」から「出」へ光の通り道を作り、次の手から右で水を2回送って茎を育てよう。',
    boards:[{x:0,rows:['.#DEC','AADEF','#FADD','#.CEF','C.BFC']},puzzle(4646,4,4,{x:6})],
    labels:['屋根の光','鉢に水'],
    controls:[area('water','右の水',1)],waters:[{key:'sun',from:[0,0],to:[1,4]}],
    hand(g,fire) {
      const v=g.state.values;
      if (!v.sun) v.sun=Number(hasWaterPath(g.boards[0].cells,{x:0,y:0},{x:1,y:4}));
      else if(fire.has('water')) v.water=(v.water ?? 0)+1;
      if(v.water===2)finish(g,'光と水で茎が育ち、窓までの道ができた！');
    },
    status:(g,clock,p)=>[g.state.values.sun ? `水を送る ${g.state.values.water ?? 0}/2`:'左の屋根から光を通そう',clock,p],
    world:{theme:'garden',hazard:'sand',field:'ramp',props:[['mirror','sun'],['plant','water',2],['valve','water',2]]},
  }),
  makeStage({
    id:'47',title:'2枚の昇降床で荷物と相手を分ける',place:'箱が降る搬入口',turns:13,
    desc:'左と右の床を1段上げ、同じ高さで中央の板を出す。渡ったあとに右をもう1段上げよう。',
    boards:[puzzle(4747,10,4)],labels:['左4列','中央2列','右4列'],
    controls:[area('left','左',0,byColumn(0,3)),area('join','中央',0,byColumn(4,5)),area('right','右',0,byColumn(6,9))],
    hand(g,fire) {
      const v=g.state.values;
      if(v.join && fire.has('right')) {
        v.right=2;
        finish(g,'箱を左に残し、右の床でカメレオンを出口へ運んだ！');
      } else if (v.left && v.right && fire.has('join')) {
        v.join=1;
      } else {
        if(fire.has('left')) v.left=1;
        if(fire.has('right')) v.right=1;
      }
    },
    status:(g,clock,p)=>[g.state.values.join ? '右の床をもう1段上げよう' :
      `床 左 ${g.state.values.left ?? 0}・右 ${g.state.values.right ?? 0}　そろったら中央`,clock,p],
    world:{theme:'workshop',hazard:'boxes',field:'twin',props:[['lift','left'],['bridge','join'],['lift','right',2]]},
  }),
  sequence({
    id:'48',title:'泡で持ち上げた籠を固定する',place:'泡で浮く籠の部屋',turns:12,
    desc:'「泡」を2回送って籠を横穴まで上げる。「留」と輪を同じ手で消して固定し、「吸」で泡を抜こう。',
    boards:[puzzle(4848,6,5)],controls:[at('foam','泡',0,3),at('lock','留',2,2),at('vent','吸',5,2)],
    steps:['foam','foam',shaped('lock','「留」と輪を同じ手で消そう','F'),'vent'],win:'籠が安全な高さで固定され、余った泡を抜いて横穴へ出られた！',
    world:{theme:'canal',hazard:'foam',field:'lift',props:[['pipe','foam',2],['rope','lock'],['vent','vent']]},
  }),
  sequence({
    id:'49',title:'霧で隠れてから橋の灯りをつける',place:'見張り灯が通る霧の橋',turns:12,
    desc:'「霧」で隠れて「橋」を伸ばす。見張り灯が4手目に通り過ぎたあと「灯」をつけよう。',
    boards:[puzzle(4949,6,6)],controls:[at('fog','霧',0,5),at('bridge','橋',2,3),at('light','灯',5,0)],
    steps:['fog','bridge',{keys:['light'],when:g=>g.turn>4,hint:g=>g.turn<4?`見張り灯が通るまであと${4-g.turn}手`:'通過した！「灯」をつけよう'}],
    advance(g) {
      if(g.turn===4 && !g.state.values.fog) g.end({won:false,reason:'霧を出す前に、見張りの光が橋を照らした。'});
    },
    win:'見張りの目が離れ、橋の灯りを頼りに出口まで進めた！',
    world:{theme:'dusk',hazard:'search',field:'crossing',props:[['vent','fog'],['bridge','bridge'],['lamps','light']]},
  }),
  makeStage({
    id:'50',title:'上で水を流し、下で救助艇を出す',place:'水のたまる部屋と桟橋',limit:76_000,labels:['上4段・排水／下3段・救助艇'],
    desc:'上4段の「入」と「出」をつなごう。桟橋に着いたら、下の「綱」で係留を解き、次に「進」で艇を出す。',
    boards:[{x:0,rows:['.#EDF','AADEF','#FADD','#.CBA','CDEAB','DEFBC','ABFCA'],
      feed:'DFBCEAEBAFCDAEBBCFADCDABEFAC',regions:Array.from({length:7},(_,y)=>Array(5).fill(y<4?null:'boat'))}],
    waters:[{key:'drain',from:[0,0],to:[1,3]}],controls:[at('release','綱',3,4),at('boat','進',1,5)],
    initial:()=>({drainAt:null,dockLimit:0}),
    hand(g,fire) {
      const s=g.state;
      if (s.drainAt!==null) {
        if(g.elapsed-s.drainAt<950) return;
        if(s.values.release && fire.has('boat')){
          s.values.boat=1;
          finish(g,'桟橋から救助艇を出し、下流の波が届く前に離岸した！');
        } else if(fire.has('release')) s.values.release=1;
        return;
      }
      const cells=g.boards[0].cells.slice(0,4);
      if (hasWaterPath(cells,{x:0,y:0},{x:1,y:3})) {
        s.values.drain=1;
        s.drainAt=g.elapsed;
        s.dockLimit=25_000-Math.min(5,cells.flat().filter(x=>x==='.').length-5)*900;
      }
    },
    onTick(g) {
      const s=g.state;
      if(s.drainAt===null && g.elapsed>=47_000) g.end({won:false,reason:'上の部屋で水位が足元まで上がった。'});
      if(s.drainAt!==null && g.elapsed-s.drainAt>=s.dockLimit) g.end({won:false,reason:'下流の水が桟橋まで届いた。'});
    },
    status(g) {
      const {drainAt,dockLimit}=g.state;
      const limit=drainAt===null?47_000:dockLimit;
      const used=g.elapsed-(drainAt ?? 0);
      return [drainAt===null?'上の部屋の水を逃がそう':used<950?'桟橋へ移動中':g.state.values.release?'「進」で艇を出そう':'「綱」で係留を解こう',
        `残り ${Math.ceil(Math.max(0,limit-used)/1000)} 秒`,clamp(used/limit)];
    },
    world:{theme:'harbor',hazard:'water',field:'dock',props:[['sluice','drain'],['rope','release']]},
  }),
];
