// Each theme has two call-and-response phrases in scale degrees. The second
// eight bars repeat the call with a descant and finish with a longer cadence.
const scores = {
  home: {tempo:91,key:60,lead:'kalimba',bass:'round',roots:[0,4,5,3,0,2,3,4],
    phrases:[[[0,2],[3,4],[6,5],[10,7]],[[2,6],[6,4],[10,2],[12,1]]],
    kick:[],brush:[],chords:[0,10]},
  flow: {tempo:102,key:62,lead:'glass',bass:'round',roots:[0,3,1,4,5,2,3,4],
    phrases:[[[0,4],[3,5],[6,7],[10,9],[12,8]],[[0,7],[4,5],[7,4],[12,2]]],
    kick:[0,10],brush:[2,6,11,14],chords:[3,8,14]},
  support: {tempo:108,key:57,lead:'mallet',bass:'pluck',roots:[0,5,3,4,2,5,1,4],
    phrases:[[[0,0],[4,2],[6,4],[9,5],[14,4]],[[0,2],[3,4],[8,1],[11,2]]],
    kick:[0,6,8],brush:[4,7,12],chords:[2,6,10,14]},
  chase: {tempo:128,key:58,lead:'pluck',bass:'round',minor:true,roots:[0,0,2,4,5,3,6,4],
    phrases:[[[0,4],[2,7],[5,6],[6,4],[10,3],[13,4]],[[1,2],[4,4],[7,3],[10,1],[12,0]]],
    kick:[0,3,8,11],brush:[2,4,6,10,12,14,15],chords:[4,12]},
  machines: {tempo:114,key:55,lead:'kalimba',bass:'pluck',minor:true,roots:[0,3,6,2,5,3,1,4],
    phrases:[[[0,0],[3,4],[7,2],[8,7],[11,4]],[[0,6],[3,3],[6,1],[9,3],[14,4]]],
    kick:[0,7,10],brush:[3,6,9,12,14],chords:[0,6,12]},
  finale: {tempo:112,key:60,lead:'flute',bass:'round',roots:[0,4,5,2,3,0,1,4],
    phrases:[[[0,4],[4,7],[7,8],[10,9],[12,11]],[[0,9],[3,7],[6,4],[8,5],[12,7]]],
    kick:[0,6,8,14],brush:[2,4,7,10,12,15],chords:[0,7,12]},
};
const chapters=['flow','support','chase','machines','finale'];
export const stageScore = id => chapters[Math.floor((Number(id)-1)/10)];
export const beatLength = id => 60/scores[id].tempo/4;
export const scoreSteps = 256;
const major=[0,2,4,5,7,9,11], minor=[0,2,3,5,7,8,10];

export function sequenceNotes(id,step,pressure) {
  const score=scores[id];
  const bar=Math.floor(step/16)%16, local=step%16;
  const scale=score.minor?minor:major;
  const pitch=degree=>score.key+scale[(degree%7+7)%7]+12*Math.floor(degree/7);
  const root=score.roots[bar%8];
  const notes=[];
  const add=(voice,note,length,gain)=>notes.push({voice,note,length,gain});
  if(local===0 || local===8) {
    const bass=root+(local?4:0);
    add(score.bass,pitch(bass%7)-12,local?5:7,local?.085:.12);
  }
  if(score.chords.includes(local)) {
    for(const degree of [root+2,root+4]) {
      add('air',pitch(degree)-12,score.chords.length===2?8:4,.042);
    }
  }
  const answer=bar%4>=2;
  const phrase=bar%8===7?[[0,4],[4,1],[8,0]]:
    bar%4===3?[[0,5],[3,4],[7,2],[12,1]]:score.phrases[bar%2];
  const index=phrase.findIndex(([at])=>at===local);
  if(index>=0){
    const degree=phrase[index][1]+(answer && bar%4===2 ? 2 : 0);
    const hold=(phrase[index+1]?.[0]??16)-local;
    add(score.lead,pitch(degree),hold*.94,local%4===0?.095:.071);
  }
  if(bar>=8 && bar<15 && [2,9,14].includes(local)){
    add(id==='finale'?'glass':'mallet',pitch(root+(local===9?4:2)),2.6,.035);
  }
  if(score.kick.includes(local)) add('drum',local%8===0?45:49,1.15,local%8===0?.125:.078);
  if(score.brush.includes(local)) add('brush',76,.68,local%4===0?.041:.021);
  if(id!=='home'){
    const urgency=Math.max(0,(pressure-.56)/.44);
    if(urgency && local%4===2) add('wood',pitch(root+4)-12,1.25,urgency*.073);
    if(urgency && local%8===6) add('drum',41,.85,urgency*.095);
  }
  return notes;
}
