// Sound, synthesized live with WebAudio — no audio files, no network.
// Every effect is a short oscillator blip, so the game stays silent until
// the player first interacts (browsers block audio before a gesture).

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return null;
        context = new Ctor();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function blip(freqFrom, freqTo, seconds, type, gainValue) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      blip(880, 320, 0.08, 'square', 0.05);
    },
    catchShard(combo) {
      // The pitch climbs with the combo: a rising reward you can hear.
      const base = 520 + Math.min(combo, 20) * 28;
      blip(base, base * 1.5, 0.12, 'sine', 0.09);
    },
    hit() {
      blip(220, 55, 0.3, 'sawtooth', 0.12);
    },
    blast() {
      blip(340, 60, 0.18, 'triangle', 0.1);
    },
    powerup() {
      blip(440, 880, 0.16, 'sine', 0.09);
      blip(660, 1320, 0.16, 'sine', 0.06);
    },
    wave() {
      blip(392, 392, 0.1, 'triangle', 0.08);
      blip(523, 523, 0.14, 'triangle', 0.08);
    },
    gameOver() {
      blip(392, 98, 0.7, 'sawtooth', 0.1);
    },
  };
}
