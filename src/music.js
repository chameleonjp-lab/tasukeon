// Original eight-bar arrangements. Each array is a set of sixteenth-note offsets.
const motifs = [
  [[0,0],[3,4],[6,7],[10,9],[12,7]],
  [[0,4],[4,7],[7,9],[10,12],[14,7]],
  [[1,7],[4,5],[8,4],[11,0],[14,2]],
  [[0,0],[3,3],[7,7],[8,10],[12,7],[15,5]],
  [[0,7],[2,9],[5,12],[8,5],[11,9],[14,4]],
  [[2,0],[5,7],[8,3],[10,10],[13,12],[15,7]],
];

const scores = {
  home: {tempo:92,key:60,notes:0,lead:'glass',bass:'round',chords:[0,9,5,7,0,4,5,7],minor:false},
  flow: {tempo:104,key:62,notes:1,lead:'glass',bass:'round',chords:[0,5,9,7,4,5,2,7],minor:false},
  support: {tempo:111,key:57,notes:2,lead:'wood',bass:'round',chords:[0,4,5,7,0,9,2,7],minor:false},
  chase: {tempo:127,key:58,notes:3,lead:'reed',bass:'round',chords:[0,3,5,7,0,10,8,7],minor:true},
  machines: {tempo:116,key:53,notes:5,lead:'wood',bass:'reed',chords:[0,5,3,7,0,8,10,7],minor:true},
  finale: {tempo:109,key:60,notes:4,lead:'glass',bass:'reed',chords:[0,5,2,7,9,4,5,7],minor:false},
};

const chapters=['flow','support','chase','machines','finale'];
export const stageScore = id => chapters[Math.floor((Number(id)-1)/10)];
export const beatLength = id => 60/scores[id].tempo/4;
export const scoreSteps = 128;

function isMinor(score,root) {
  return (score.minor ? [0,2,5] : [2,4,9]).includes(root);
}

export function sequenceNotes(id,step,pressure) {
  const score=scores[id];
  const bar=Math.floor(step/16);
  const local=step%16;
  const root=score.chords[bar];
  const third=isMinor(score,root)?3:4;
  const base=score.key+root;
  const notes=[];
  if(local===0 || local===8) notes.push({voice:score.bass,note:base-24+(local?7:0),length:6,gain:.11});
  if(local===4 || local===12) {
    for(const note of [0,third,7]) notes.push({voice:'air',note:base+note-12,length:6,gain:.047});
  }
  const motif=motifs[(score.notes+(bar%4===3?2:bar>=4?1:0))%motifs.length];
  const lead=motif.find(([offset])=>offset===local);
  if(lead) {
    const pitch=lead[1]===4?third:lead[1]===9&&score.minor?8:lead[1];
    notes.push({voice:score.lead,note:base+pitch-(root>7?12:0),length:local%4===0?3:2.4,gain:.086});
  }
  if(id!=='home'){
    if(local%4===0) notes.push({voice:'drum',note:local%8===0?38:44,length:.7,gain:.086});
    if(local%4===2 || local===15) notes.push({voice:'brush',note:80,length:.56,gain:.032});
    const urgency=Math.max(0,(pressure-.56)/.44);
    if(urgency && local%4===2) notes.push({voice:'wood',note:base-5,length:1.25,gain:urgency*.073});
    if(urgency && local%8===6) notes.push({voice:'drum',note:36,length:.70,gain:urgency*.11});
  }
  return notes;
}
