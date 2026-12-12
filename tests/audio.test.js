import assert from 'node:assert/strict';
import test from 'node:test';
import { createAudio } from '../src/audio.js';
import { deviceState, handFeedback, footstep } from '../src/feedback.js';
import { beatLength, scoreSteps, sequenceNotes, stageScore } from '../src/music.js';
import { soundEffect } from '../src/sound-effects.js';
import { Session } from '../src/session.js';
import { stages } from '../src/stages.js';
import { expansionSolutions } from './expansion-solutions.js';

function parameter() {
  return {value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},
    cancelScheduledValues(){}};
}
class Node extends EventTarget {
  gain=parameter();
  frequency=parameter();
  Q=parameter();
  threshold=parameter();
  knee=parameter();
  ratio=parameter();
  stops=[];
  connect(node){return node;}
  disconnect(){}
  start(at){this.started=at;}
  stop(at){this.stops.push(at);}
}
class Context extends EventTarget {
  sampleRate=8000;
  currentTime=0;
  state='running';
  voices=[];
  createGain(){return new Node();}
  createDynamicsCompressor(){return new Node();}
  createBiquadFilter(){return new Node();}
  createBuffer(channels,size){ return {getChannelData:()=>new Float32Array(size)}; }
  createBufferSource(){return this.createOscillator();}
  createOscillator(){
    const node=new Node();
    this.voices.push(node);
    return node;
  }
}

test('there are five distinct stage loops, and pressure adds only a musical layer',()=>{
  const chapterScores=Array.from({length:5},(_,i)=>stageScore(i*10+1));
  assert.equal(new Set(chapterScores).size,5);
  assert.notEqual(beatLength('home'),beatLength('chase'));
  for(const score of ['home',...chapterScores]){
    const notes=Array.from({length:scoreSteps},(_,step)=>sequenceNotes(score,step,0));
    assert.ok(notes.flat().length>40);
    assert.ok(notes.every(bar=>bar.every(n=>n.length>0&&n.gain>0&&Number.isFinite(n.note))));
    const calm=sequenceNotes(score,6,.0);
    const urgent=sequenceNotes(score,6,.95);
    assert.deepEqual(urgent.slice(0,calm.length),calm);
    assert.equal(urgent.length-calm.length,score==='home'?0:2);
  }
  assert.ok(soundEffect('clear',8).length>soundEffect('clear',3).length);
  assert.notDeepEqual(soundEffect('stepSnow'),soundEffect('stepWood'));
});

test('playing an effect keeps music and release tails alive, while mute and stop cancel the loop',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const context=new Context();
  const audio=createAudio(()=>context);
  audio.music('flow');
  audio.unlock();
  const music=context.voices.slice();
  assert.ok(music.length>0);
  audio.play('grab');
  const effect=context.voices.slice(music.length);
  audio.play('clear',6);
  assert.ok(effect.length>0 && context.voices.length>music.length+effect.length);
  assert.ok([...music,...effect].every(voice=>voice.stops.length===1));

  audio.play('slide',1);
  const afterFirst=context.voices.length;
  audio.play('slide',2);
  assert.equal(context.voices.length,afterFirst);
  for(const now of [.12,.26,.43,.57]){
    context.currentTime=now;
    t.mock.timers.tick(40);
  }
  assert.ok(context.voices.length>afterFirst,'music schedules its next beat after an effect');

  audio.setEnabled(false);
  assert.ok(context.voices.some(voice=>voice.stops.length===2));
  const muted=context.voices.length;
  audio.play('win');
  context.currentTime=.71;
  t.mock.timers.tick(150);
  assert.equal(context.voices.length,muted);
  audio.setEnabled(true);
  for(const now of [.79,.92,1.05,1.18]){
    context.currentTime=now;
    t.mock.timers.tick(40);
  }
  assert.ok(context.voices.length>muted);
  audio.stop();
  const stopped=context.voices.length;
  t.mock.timers.tick(150);
  assert.equal(context.voices.length,stopped);
});

test('an effect pressed while audio is unlocking plays once, and leaving clears later queued effects',async()=>{
  const context=new Context();
  context.state='suspended';
  let finish;
  context.resume=()=>new Promise(resolve=>{finish=resolve;});
  const audio=createAudio(()=>context);
  audio.unlock();
  audio.play('start');
  assert.equal(context.voices.length,0);
  context.state='running';
  finish();
  await Promise.resolve();
  const began=context.voices.length;
  assert.ok(began>0);
  context.dispatchEvent(new Event('statechange'));
  assert.equal(context.voices.length,began);
  await Promise.resolve();

  context.state='suspended';
  audio.unlock();
  audio.play('resume');
  audio.stop();
  context.state='running';
  finish();
  await Promise.resolve();
  assert.equal(context.voices.length,began);
});

test('matching pieces and activating a real device are separate feedback',()=>{
  const stage=stages.find(s=>s.id==='11');
  const game=new Session(stage);
  game.start(0);
  const before=deviceState(game);
  let expected=false;
  for(const [i,path] of expansionSolutions['11'].entries()){
    const [a,b,c,d]=path;
    game.begin({x:a+.5,y:b+.5});
    game.move({x:c+.5,y:d+.5});
    const groups=game.commit((i+1)*100);
    const after=deviceState(game);
    const signal=handFeedback(game,before,after,groups);
    if(signal.tone==='ice' && signal.count>=3){
      assert.equal(handFeedback(game,after,after,groups).tone,null);
      expected=true;
      break;
    }
  }
  assert.ok(expected);
  assert.equal(footstep(stage),'stepSnow');
  assert.equal(footstep(stages.at(-1)),'stepWood');
  assert.equal(footstep(stages[0]),'stepStone');
});

test('each channel can be silenced independently, including delayed sounds',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const context=new Context();
  const audio=createAudio(()=>context);
  audio.setMix({music:0,effects:80});
  audio.music('support');
  audio.unlock();
  assert.equal(context.voices.length,0);
  audio.play('combo',6);
  const first=context.voices.length;
  assert.ok(first>0);
  audio.play('water',0,.16);
  const water=context.voices.slice(first);
  assert.ok(water.length && water.every(v=>v.started>=.16));
  audio.setMix({music:65,effects:0});
  assert.ok(water.every(v=>v.stops.at(-1)<v.started));
  const music=context.voices.length;
  assert.ok(music>first+water.length);
  audio.play('win');
  assert.equal(context.voices.length,music);
  audio.stop();
});

test('the key and both inner gate controls give feedback even without separate 3D models',()=>{
  for(const [id,key,tone] of [['23','key','bell'],['35','b','machine'],['35','c','machine']]){
    const game=new Session(stages.find(s=>s.id===id));
    game.start(0);
    if(id==='23') game.state.distracted=2;
    else game.state.values.brake=1;
    const point=game.stage.controls.find(c=>c.key===key);
    const groups=[[point]];
    const before=deviceState(game);
    game.stage.clear(game,groups);
    const after=deviceState(game);
    const signal=handFeedback(game,before,after,groups);
    assert.equal(signal.tone,tone);
    assert.ok(Math.abs(signal.at)<=1);
    assert.equal(handFeedback(game,after,after,groups).tone,null);
  }
});
