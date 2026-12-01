// Tiny synthesized sound: no audio files, every blip comes from an
// OscillatorNode built at play time. Created lazily on the first user
// gesture so browsers never block it.

export function createAudio() {
  const audio = { ctx: null, muted: false };

  audio.unlock = function () {
    if (!audio.ctx) {
      try {
        audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (err) {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  audio.blip = function (freq, dur, type, vol, slideTo) {
    if (audio.muted || !audio.ctx) return;
    try {
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (err) {
      // Sound is garnish; a failure here must never break the game.
    }
  };

  audio.play = function (name) {
    if (!audio.ctx) return;
    if (name === 'gather') audio.blip(520, 0.09, 'triangle', 0.1, 760);
    else if (name === 'pickup') audio.blip(660, 0.07, 'sine', 0.1, 880);
    else if (name === 'craft') { audio.blip(392, 0.1, 'square', 0.07); setTimeout(() => audio.blip(523, 0.14, 'square', 0.07), 90); }
    else if (name === 'hit') audio.blip(180, 0.12, 'sawtooth', 0.12, 90);
    else if (name === 'hurt') audio.blip(140, 0.25, 'sawtooth', 0.14, 60);
    else if (name === 'eat') audio.blip(300, 0.08, 'sine', 0.1, 420);
    else if (name === 'splash') audio.blip(240, 0.15, 'sine', 0.08, 120);
    else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => audio.blip(f, 0.22, 'triangle', 0.12), i * 130)); }
    else if (name === 'lose') { [330, 262, 196].forEach((f, i) => setTimeout(() => audio.blip(f, 0.3, 'triangle', 0.1), i * 160)); }
    else if (name === 'night') audio.blip(98, 0.5, 'sine', 0.08, 65);
  };

  return audio;
}
