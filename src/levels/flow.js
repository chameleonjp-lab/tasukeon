import { hasWaterPath } from '../board.js';
import { at, channels, finish, makeStage, puzzle, sequence } from './rules.js';

const original = ['.#EDF','AADEF','#FADD','#BDBE','D#BCE','E#CFC','EF.#F'];
const small = ['.#D','AAD','#FA','#.E','C.B'];
const mirror = rows=>rows.map(row=>[...row].reverse().join(''));
const snowPads = ['ADC','BAA','CBD','ADC'];
const rotateColors = (rows,n)=>rows.map(row=>row.replace(/[A-F]/g,c=>'ABCDEF'[(c.charCodeAt(0)-65+n)%6]));
const path = (key,from,to,board=0)=>({key,from,to,board});

export const flowLevels = [
  channels({
    id:'02',title:'二股の噴水',place:'石造りの噴水庭',turns:8,
    desc:'「入」から右下の「出」まで穴でつなごう。分岐の右側は3手目に開く。',
    win:'噴水が右の大桶へ流れ、小さな水受けはあふれずに済んだ！',
    boards:[{x:0,rows:original.map((row,y)=>(y===0?'..':'.#')+row)}],
    waters:[path('right',[2,0],[4,6])],when:g=>g.turn>=3,
    hint:g=>g.turn<3?'右の分岐は3手目に開く':'右下の貯水桶へつなごう',
    world:{theme:'garden',hazard:'water',props:[['fork','right'],['vat','right']]},
  }),
  sequence({
    id:'03',title:'砂が積もる鐘楼',place:'砂時計の鐘楼',turns:7,
    desc:'「上」を含めて消し、別の手で「下」を消そう。砂を箱に落として扉の前を空ける。',
    win:'2つの栓が開いて砂が箱へ落ち、鐘楼の扉が開いた！',
    boards:[puzzle(303,3,6)],controls:[at('upper','上',1,1),at('lower','下',1,4)],
    steps:['upper','lower'],world:{theme:'tower',hazard:'sand',props:[['hourglass','upper'],['hatch','lower']]},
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
  channels({
    id:'05',title:'真っ白な蒸気室',place:'屋根裏の排気室',limit:42_000,
    desc:'左右の盤面で「入」と「出」を穴でつなごう。両方の排気窓を開ける。',
    win:'両方の窓から蒸気が抜けて、足元が見えるようになった！',
    boards:[{x:0,rows:small},{x:4,rows:mirror(small.map(r=>r.replace(/[A-F]/g,c=>'BCDEFA'['ABCDEF'.indexOf(c)])))}],
    waters:[path('left',[0,0],[1,4]),path('right',[2,0],[1,4],1)],
    world:{theme:'workshop',hazard:'steam',props:[['vent','left'],['vent','right']]},
  }),
  channels({
    id:'06',title:'泡が詰まる丸窓',place:'潜水室の丸窓',limit:37_000,any:true,
    desc:'丸窓のまわりのピースを消し、左右どちらかの「入」と「出」を穴でつなごう。',
    win:'泡が吸い込み口へ流れ、丸窓の向こうが晴れた！',
    boards:[{x:0,rows:small.map((row,y)=>row+(y===1||y===2?'--':'##')+mirror(small)[y])}],
    waters:[path('left',[0,0],[1,4]),path('right',[7,0],[6,4])],
    world:{theme:'canal',hazard:'foam',props:[['porthole','left'],['vent','right']]},
  }),
  channels({
    id:'07',title:'木の実がふさぐ小道',place:'果樹林の風の坂',turns:7,
    desc:'斜面に沿って「入」と左下の「出」を穴で結び、木の実を網へ流す。',
    win:'木の実が網へ入り、森の小道が通れるようになった！',
    boards:[{x:0,rows:mirror(original).map((r,y)=>y===6?'..'+r.slice(2):r)}],
    waters:[path('net',[4,0],[0,6])],
    world:{theme:'forest',hazard:'nuts',props:[['slope','net'],['net','net']]},
  }),
  channels({
    id:'08',title:'光をそらす温室',place:'三角屋根の温室',limit:26_000,
    desc:'三角形の盤面で、屋根の「入」から左の鏡「出」まで穴をつなげよう。',
    win:'光が鏡で折り返して外の受け板に当たった！',
    boards:[{x:0,rows:['--E.F--','-EDDAF-','C.AABCD']}],
    waters:[path('mirror',[3,0],[1,2])],
    world:{theme:'garden',hazard:'beam',props:[['mirror','mirror'],['receiver','mirror']]},
  }),
  channels({
    id:'09',title:'膨らむつる植物',place:'古い格子の庭',turns:7,
    desc:'「入」と右下の格子「出」を穴で結ぼう。上にある芽へ道をつなげると、足場へ伸びてくる。',
    win:'つるが格子に巻き付き、出口をふさいでいた枝が引かれた！',
    boards:[{x:0,rows:['#.#EDF','BAADEF','##FADD','##BDBE','#D#BCE','#E#CFC','#EF.#F']}],
    waters:[path('trellis',[1,0],[3,6])],
    onChannel(g) {
      if (hasWaterPath(g.boards[0].cells,{x:1,y:0},{x:0,y:1}) && !g.state.values.trellis) {
        g.state.values.sprout=(g.state.values.sprout ?? 0)+1;
        if (g.state.values.sprout>=3) {
          g.end({won:false,reason:'足場側に出たつるが伸び、出口をふさいだ。'});
          return false;
        }
      }
    },
    hint:g=>g.state.values.sprout ? `足場側のつる ${g.state.values.sprout}/3・格子へ急げ` : '上の芽を残して格子へ',
    world:{theme:'forest',hazard:'vine',props:[['plant','trellis'],['lattice','trellis']]},
  }),
  makeStage({
    id:'10',title:'船倉の傾く水',place:'揺れる船の倉庫',turns:10,
    desc:'「左」「右」の弁を開ける。船が低い側へ水が寄るので、両方を開けて排水しよう。',
    win:'左右の排水弁が開き、木箱の周りの水が抜けた！',
    boards:[puzzle(1010,7,4)],controls:[at('left','左',1,3),at('right','右',5,3)],
    initial:()=>({level:2,lean:0}),
    hand(g,fire) {
      const s=g.state;
      for(const key of fire) s.values[key]=1;
      if (s.values.left && s.values.right) finish(g,'左右の排水弁が開き、木箱の周りの水が抜けた！');
    },
    advance(g) {
      const s=g.state;
      s.lean=g.turn%2;
      s.level+=s.values[s.lean?'right':'left'] ? -1 : 1;
      s.level=Math.max(1,s.level);
      if (s.level>=8) g.end({won:false,reason:'揺れで水が集まり、木箱が水につかった。'});
    },
    status:(g,clock)=>[`傾き ${g.state.lean?'右':'左'}　弁 ${g.state.values.left?'○':'–'} ${g.state.values.right?'○':'–'}`,clock,g.state.level/8],
    world:{theme:'harbor',hazard:'water',field:'tilt',props:[['valve','left'],['crate'],['valve','right']]},
  }),
];
