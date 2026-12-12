import { beatLength, scoreSteps, sequenceNotes } from './music.js';
import { soundEffect, voices } from './sound-effects.js';

const frequency = note => 440*2**((note-69)/12);
const silence = .0002;
const effectSpacing = {slide:.062,blocked:.16,step:.095};
const audioContext = () => new (window.AudioContext || window.webkitAudioContext)();

export function createAudio(makeContext=audioContext) {
  let context, master, musicBus, effectBus, noise;
  let enabled=true, score=null, timer=null, beatAt=null, step=0, pressure=0, resuming=false;
  let pending=[];
  let musicLevel=.33, effectLevel=.61;
  let duck;
  const playing=new Set();
  const lastEffect=new Map();

  function init() {
    context=makeContext();
    master=context.createGain();
    musicBus=context.createGain();
    effectBus=context.createGain();
    master.gain.value=.73;
    musicBus.gain.value=musicLevel;
    effectBus.gain.value=effectLevel;
    // Lower the accompaniment for important cues without overwriting the
    // player's own music level. A muted channel must stay silent.
    duck=context.createGain();
    duck.gain.value=1;
    musicBus.connect(duck).connect(master);
    effectBus.connect(master);
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-12;
    limiter.knee.value=14;
    limiter.ratio.value=7;
    master.connect(limiter).connect(context.destination);
    noise=context.createBuffer(1,Math.ceil(context.sampleRate*.65),context.sampleRate);
    const samples=noise.getChannelData(0);
    let seed=187;
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      samples[i]=seed/2147483648-1;
    }
    context.addEventListener('statechange',onState);
  }

  function envelope(param,value,start,attack,end) {
    param.setValueAtTime(silence,start);
    param.exponentialRampToValueAtTime(value,start+attack);
    param.exponentialRampToValueAtTime(Math.max(silence,value*.38),start+attack+(end-start-attack)*.28);
    param.exponentialRampToValueAtTime(silence,end);
  }

  function voice(event,start,bus) {
    const spec=voices[event.voice];
    const duration=Math.max(.028,event.length*spec.release);
    const end=start+duration;
    const attack=Math.min(spec.attack,duration*.36);
    const volume=context.createGain();
    volume.gain.value=0;
    envelope(volume.gain,Math.max(silence,event.gain),start,attack,end);
    volume.connect(bus);

    const source=spec.noise?context.createBufferSource():context.createOscillator();
    const parts=[source];
    let filter;
    if(spec.noise){
      filter=context.createBiquadFilter();
      source.buffer=noise;
      filter.type=spec.filter;
      filter.frequency.value=spec.filterHz*2**((event.note-67)/48);
      if(spec.filter==='bandpass') filter.Q.value=.72;
      source.connect(filter).connect(volume);
    } else {
      source.type=spec.wave;
      const hz=frequency(event.note);
      source.frequency.setValueAtTime(hz,start);
      const glide=event.slide??spec.slide;
      if(glide) source.frequency.exponentialRampToValueAtTime(frequency(event.note+glide),end);
      source.connect(volume);
      for(const [partial,weight] of spec.overtones){
        const overtone=context.createOscillator();
        const level=context.createGain();
        overtone.frequency.value=hz*partial;
        envelope(level.gain,weight,start,attack,Math.max(start+attack+.01,start+duration*.75));
        overtone.connect(level).connect(volume);
        overtone.addEventListener('ended',()=>level.disconnect(),{once:true});
        parts.push(overtone);
      }
    }
    const entry={parts,volume,bus,start,end};
    playing.add(entry);
    parts.forEach(part=>{
      part.addEventListener('ended',()=>part.disconnect(),{once:true});
      part.start(start);
      part.stop(end+.006);
    });
    source.addEventListener('ended',()=>{
      volume.disconnect();
      filter?.disconnect();
      playing.delete(entry);
    },{once:true});
  }

  function stopVoices(bus,fade=0) {
    if(!context) return;
    const now=context.currentTime;
    for(const entry of playing){
      if((bus && bus!==entry.bus) || entry.end<=now) continue;
      const gain=entry.volume.gain;
      const tail=entry.start>now?0:fade;
      if(tail){
        if(gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
        else {
          gain.cancelScheduledValues(now);
          gain.setValueAtTime(gain.value,now);
        }
        gain.linearRampToValueAtTime(0,now+tail);
      } else {
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(0,now);
      }
      for(const part of entry.parts) part.stop(Math.min(entry.end+.006,now+tail));
      entry.end=now+tail;
    }
  }

  function stopClock() {
    clearTimeout(timer);
    timer=null;
    beatAt=null;
  }

  function pump() {
    if(timer!==null || !score || !enabled || !musicLevel || context?.state!=='running') return;
    const now=context.currentTime;
    const unit=beatLength(score);
    // Rebase after an inactive tab without issuing every note that was missed.
    if(beatAt===null || beatAt<now) beatAt=now+.035;
    while(beatAt<now+.115){
      for(const note of sequenceNotes(score,step,pressure)) voice({...note,length:note.length*unit},beatAt,musicBus);
      beatAt+=unit;
      step=(step+1)%scoreSteps;
    }
    timer=setTimeout(()=>{
      timer=null;
      pump();
    },37);
  }

  function play(name,accent=0,delay=0) {
    if(!enabled || !context || (name==='sample'?!musicLevel:!effectLevel)) return;
    if(context.state!=='running'){
      if(resuming) pending=[...pending.slice(-2),[name,accent,delay]];
      return;
    }
    const now=context.currentTime;
    const slot=name.startsWith('step')?'step':name;
    const spacing=effectSpacing[slot]??0;
    if(now-(lastEffect.get(slot)??-1)<spacing) return;
    if(spacing) lastEffect.set(slot,now);
    const effects=soundEffect(name,accent);
    for(const event of effects) voice(event,now+.007+event.delay+delay,name==='sample'?musicBus:effectBus);
    if(['clear','combo','win','alarm'].includes(name)){
      const gain=duck.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(.48,now,.025);
      gain.setTargetAtTime(1,now+.21,.15);
    }
  }

  function onState() {
    if(context.state!=='running'){
      stopClock();
      return;
    }
    const queued=pending;
    pending=[];
    for(const args of queued) play(...args);
    pump();
  }

  return {
    setMix({music,effects}) {
      const level=n=>Math.max(0,Math.min(100,n))/100;
      musicLevel=.53*level(music);
      effectLevel=.76*level(effects);
      if(!context) return;
      const now=context.currentTime;
      for(const [bus,value] of [[musicBus,musicLevel],[effectBus,effectLevel]]) {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setTargetAtTime(value,now,.015);
        if(!value) stopVoices(bus,.018);
      }
      if(!musicLevel) stopClock();
      else pump();
    },
    unlock() {
      if(!enabled) return;
      try {
        if(!context) init();
        if(context.state==='running') onState();
        else if(!resuming){
          resuming=true;
          context.resume().then(onState,()=>{pending=[];}).finally(()=>{resuming=false;});
        }
      } catch {
        // A browser without Web Audio still runs the game silently.
        resuming=false;
      }
    },
    music(id,delay=0) {
      if(score===id) return;
      stopClock();
      stopVoices(musicBus,.16);
      score=id;
      step=0;
      if(context && delay) beatAt=context.currentTime+delay;
      pump();
    },
    pressure(value) {
      pressure=value;
    },
    setEnabled(value) {
      enabled=value;
      if(context) {
        const now=context.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(value?.73:0,now,.009);
      }
      if(!enabled){
        stopClock();
        stopVoices(null,.025);
        pending=[];
        lastEffect.clear();
      } else pump();
    },
    stop() {
      stopClock();
      stopVoices();
      pending=[];
      score=null;
      pressure=0;
      step=0;
      lastEffect.clear();
    },
    play,
  };
}
