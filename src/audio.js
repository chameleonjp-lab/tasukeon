const sounds = {
  start: [330, 490],
  move: [245],
  clear: [480, 640, 810],
  win: [392, 523, 659, 784],
  lose: [330, 262, 196],
};

export function createAudio() {
  let context;
  let enabled = true;
  const playing = new Set();
  return {
    unlock() {
      if (!enabled) return;
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context ??= new Audio();
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch {
        // Sound is optional. Browser policy may require another interaction.
      }
    },
    setEnabled(value) {
      enabled = value;
      if (!value) this.stop();
    },
    stop() {
      for (const source of playing) source.stop();
      playing.clear();
    },
    play(name) {
      if (!enabled || context?.state !== 'running') return;
      this.stop();
      for (const [i, frequency] of sounds[name].entries()) {
        const start = context.currentTime + i * (name === 'win' ? .095 : .055);
        const source = context.createOscillator();
        const volume = context.createGain();
        source.type = 'triangle';
        source.frequency.value = frequency;
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(.058, start + .012);
        volume.gain.exponentialRampToValueAtTime(.0001, start + .18);
        source.connect(volume).connect(context.destination);
        playing.add(source);
        source.addEventListener('ended', () => {
          playing.delete(source);
          source.disconnect();
          volume.disconnect();
        }, { once: true });
        source.start(start);
        source.stop(start + .185);
      }
    },
  };
}
