import { hasWaterPath } from '../board.js';
import { at, channelIsOpen, channels, finish, makeStage, puzzle, readChannels, sequence } from './rules.js';

const small = ['.#D','AAD','#FA','#.E','C.B'];
const mirror = rows=>rows.map(row=>[...row].reverse().join(''));
const snowPads = ['ADC','BAA','CBD','ADC'];
const rotateColors = (rows,n)=>rows.map(row=>row.replace(/[A-F]/g,c=>'ABCDEF'[(c.charCodeAt(0)-65+n)%6]));
const path = (key,from,to,board=0)=>({key,from,to,board});
const steamRoutes = [path('left',[0,0],[1,4]),path('right',[2,0],[1,4],1)];
const foamRoutes = [path('left',[0,0],[1,4]),path('right',[7,0],[6,4])];
const lightRoute = [path('mirror',[3,0],[1,2])];

export const flowLevels = [
  channels({
    id:'02',title:'二股の噴水',place:'石造りの噴水庭',turns:8,
    desc:'左右で「入」から「出」へ水路を作ろう。右側は石の間に上下2つの詰まりがあるよ。',
    win:'左右の桶に水が分かれて、噴水の水が引いた！',
    boards:[{rows:['#.#','ADA','DCD','#.#','#.#','#.#','#.#']},
      {x:4,rows:['#.#','BCE','EED','#.#','FCC','CAD','#.#']}],
    waters:[path('left',[1,0],[1,6]),path('right',[1,0],[1,6],1)],
    hint:g=>`水路　左 ${g.state.values.left?'開通':'未開通'} ／ 右 ${g.state.values.right?'開通':'未開通'}`,
    world:{theme:'garden',hazard:'water',props:[['vat','left'],['fork','left'],['vat','right']]},
  }),
  sequence({
    id:'03',title:'砂が積もる鐘楼',place:'砂時計の鐘楼',turns:7,
    desc:'「上」で砂を中央の受け皿へ落とし、「中」で取り分けてから「下」で排出しよう。',
    win:'3つの栓が順に開いて砂が箱へ落ち、鐘楼の扉が開いた！',
    boards:[puzzle(303,3,6)],
    controls:[at('upper','上',1,1),at('middle','中',1,2),at('lower','下',1,4)],
    steps:['upper','middle','lower'],
    world:{theme:'tower',hazard:'sand',props:[['hourglass','upper'],['vat','middle'],['hatch','lower']]},
  }),
  makeStage({
    id:'04',title:'雪玉の受け皿',place:'雪山の段々坂',turns:6,
    desc:'①②③の穴を開けよう。毎手雪玉が転がり、開いた手前の受け皿に2個まで入る。',
    boards:[0,1,2].map(i=>puzzle(404+i,3,4,{x:i*4,mask:rotateColors(snowPads,i)})),
    controls:[at('rim1','①',1,1),at('rim2','②',1,1,1),at('rim3','③',1,1,2)],
    initial:()=>({baskets:[0,0,0],snow:0}),
    hand(g,fire){ for(const key of fire) g.state.values[key]=1; },
    advance(g) {
      const s=g.state;
      const tray=s.baskets.findIndex((n,i)=>n<2 && s.values['rim'+(i+1)]);
      if (tray<0) {
        g.end({won:false,reason:'転がった雪玉を受け止められず、小屋をふさいだ。'});
        return;
      }
      s.baskets[tray]++;
      if (++s.snow===6) finish(g,'6個の雪玉を受け止め、小屋から出られた！');
    },
    status:(g,clock,p)=>[g.state.baskets.map((n,i)=>`${i+1}番 ${n}/2`).join('　'),clock,p],
    world:{theme:'snow',hazard:'snow',props:[['tray','rim1'],['tray','rim2'],['tray','rim3']]},
  }),
  makeStage({
    id:'05',title:'真っ白な蒸気室',place:'屋根裏の排気室',limit:48_000,
    desc:'左と右で「入」と「出」を穴でつなぐ。両方の排気路が通ったら、下の盤面の「排」で蒸気を抜こう。',
    boards:[{x:0,rows:small},{x:4,rows:mirror(rotateColors(small,1))},puzzle(505,4,3,{x:2,y:5})],
    waters:steamRoutes,controls:[at('purge','排',2,1,2)],
    hand(g,fire) {
      const v=g.state.values;
      if(v.left && v.right && fire.has('purge')){
        v.purge=1;
        finish(g,'両方の窓から蒸気が抜けて、足元が見えるようになった！');
      }
      readChannels(g,steamRoutes);
    },
    status(g,clock,p) {
      const open=(g.state.values.left??0)+(g.state.values.right??0);
      return [open===2?'下の「排」で蒸気を抜こう':`左右の排気路 ${open}/2`,clock,p];
    },
    world:{theme:'workshop',hazard:'steam',props:[['vent','left'],['hatch','purge'],['vent','right']]},
  }),
  sequence({
    id:'06',title:'泡が詰まる丸窓',place:'潜水室の丸窓',limit:46_000,
    desc:'左右どちらかの「入」と「出」を穴でつなぐ。下の盤面で「圧」を逃がしてから「窓」を開けよう。',
    boards:[{x:0,rows:small.map((row,y)=>row+(y===1||y===2?'--':'##')+mirror(small)[y])},puzzle(606,5,3,{x:1,y:5})],
    waters:foamRoutes,any:true,
    controls:[at('pressure','圧',1,1,1),at('window','窓',3,1,1)],
    steps:[{keys:['left','right'],hint:'左右どちらかの排気路をつなごう'},'pressure','window'],
    beforeHand(g,fire) {
      if(g.state.step!==0) return;
      for(const route of foamRoutes) if(channelIsOpen(g,route)) fire.add(route.key);
    },
    win:'配管の圧力が下がり、丸窓から泡が抜けた！',
    world:{theme:'canal',hazard:'foam',props:[['vent','left'],['valve','pressure'],['vent','right'],['porthole','window']]},
  }),
  channels({
    id:'07',title:'木の実がふさぐ小道',place:'果樹林の風の坂',turns:7,
    desc:'斜面に沿って「入」と左下の「出」を穴で結び、木の実を網へ流す。',
    win:'木の実が網へ入り、森の小道が通れるようになった！',
    boards:[{rows:['####.##','###FCA#','##AFCF#','###.###','#CBB###','#BAE###','##.####','DCD####','.DE####']}],
    waters:[path('net',[4,0],[0,8])],
    world:{theme:'forest',hazard:'nuts',props:[['slope','net'],['net','net']]},
  }),
  sequence({
    id:'08',title:'光をそらす温室',place:'三角屋根の温室',limit:43_000,
    desc:'三角屋根の「入」から「出」へ穴をつなぐ。下の「角」で鏡を回し、次に「受」で光を受けよう。',
    boards:[{x:0,rows:['--E.F--','-EDDAF-','C.AABCD']},puzzle(808,5,4,{x:1,y:4})],
    waters:lightRoute,
    controls:[at('angle','角',1,2,1),at('receiver','受',3,1,1)],
    steps:[{keys:['mirror'],hint:'三角屋根で光の通り道をつなごう'},'angle','receiver'],
    beforeHand(g,fire) {
      if(g.state.step!==0) return;
      if(channelIsOpen(g,lightRoute[0])) fire.add('mirror');
    },
    win:'鏡で折り返した光が受け板に当たり、温室の扉が開いた！',
    world:{theme:'garden',hazard:'beam',props:[['fork','mirror'],['mirror','angle'],['receiver','receiver']]},
  }),
  channels({
    id:'09',title:'膨らむつる植物',place:'古い格子の庭',turns:7,
    desc:'「入」と右下の格子「出」を穴で結ぼう。「芽」につながると3手目でつるが足場に届く。',
    win:'つるが格子に巻き付き、出口をふさいでいた枝が引かれた！',
    boards:[{rows:['#.#CFE','BAAEFD','DFCAEB','##.###','#BBFCA','#DCBAE','###.##','##EECD','##FD.E']}],
    controls:[at('bud','芽',0,1)],
    waters:[path('trellis',[1,0],[4,8])],
    onChannel(g) {
      if (hasWaterPath(g.boards[0].cells,{x:1,y:0},{x:0,y:1}) && !g.state.values.trellis) {
        g.state.values.sprout=(g.state.values.sprout ?? 0)+1;
        if (g.state.values.sprout>=3) {
          g.end({won:false,reason:'足場側に出たつるが伸び、出口をふさいだ。'});
          return false;
        }
      }
    },
    hint:g=>g.state.values.sprout ? `足場側のつる ${g.state.values.sprout}/3・格子へ急げ` : '「芽」を残して「出」へ',
    world:{theme:'forest',hazard:'vine',props:[['plant','trellis'],['lattice','trellis']]},
  }),
  makeStage({
    id:'10',title:'船倉の傾く水',place:'揺れる船の倉庫',turns:10,
    desc:'いま低い側の「左」か「右」の弁を開ける。両方が開いたら、中央の「排」で水を汲み出そう。',
    boards:[puzzle(1010,7,4)],controls:[at('left','左',1,3),at('right','右',5,3),at('pump','排',3,1)],
    initial:()=>({level:2,lean:0}),
    hand(g,fire) {
      const s=g.state;
      if(s.values.left && s.values.right && fire.has('pump')){
        s.values.pump=1;
        finish(g,'左右の排水弁が開き、ポンプで水を汲み出せた！');
        return;
      }
      const lower=s.lean?'right':'left';
      if(fire.has(lower)) s.values[lower]=1;
    },
    advance(g) {
      const s=g.state;
      s.level+=s.values[s.lean?'right':'left'] ? -1 : 1;
      s.lean=1-s.lean;
      s.level=Math.max(1,s.level);
      if (s.level>=8) g.end({won:false,reason:'揺れで水が集まり、木箱が水につかった。'});
    },
    status:(g,clock)=>[g.state.values.left&&g.state.values.right?'中央の「排」で水を汲み出そう':
      `低い側 ${g.state.lean?'右':'左'}　弁 ${g.state.values.left?'○':'–'} ${g.state.values.right?'○':'–'}`,clock,g.state.level/8],
    world:{theme:'harbor',hazard:'water',field:'tilt',props:[['valve','left'],['wheel','pump'],['valve','right']]},
  }),
];
