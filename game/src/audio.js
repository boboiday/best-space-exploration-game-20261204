// audio.js — every sound synthesized live with the WebAudio API. No audio files.
export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let padNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      startPad();
      return true;
    } catch (err) {
      return false;
    }
  }

  function startPad() {
    // A low ambient drone: two detuned sines under everything.
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    gain.connect(master);
    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = 55 * 1.5;
    const o3 = ctx.createOscillator();
    o3.type = "triangle";
    o3.frequency.value = 110.3;
    const g3 = ctx.createGain();
    g3.gain.value = 0.3;
    o1.connect(gain);
    o2.connect(gain);
    o3.connect(g3);
    g3.connect(gain);
    o1.start();
    o2.start();
    o3.start();
    padNodes = { gain };
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === "suspended") ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },

    // Thrust: a filtered noise loop whose gain follows the throttle.
    setThrust(on) {
      if (!ensure()) return;
      if (on && !thrustNodes) {
        const len = ctx.sampleRate * 1;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 420;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.12);
        src.connect(filter);
        filter.connect(g);
        g.connect(master);
        src.start();
        thrustNodes = { src, g };
      } else if (!on && thrustNodes) {
        const n = thrustNodes;
        thrustNodes = null;
        n.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
        n.src.stop(ctx.currentTime + 0.25);
      }
    },

    scanPing() {
      if (!ensure()) return;
      tone(880, 0.5, "sine", 0.16, 0, 1760);
      tone(1320, 0.35, "sine", 0.07, 0.05);
    },

    discovery() {
      // A small rising fanfare: C5 — E5 — G5 — C6.
      if (!ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, 0.42, "triangle", 0.2, i * 0.09));
      tone(261.6, 0.7, "sine", 0.1, 0);
    },

    harvestTick() {
      if (!ensure()) return;
      tone(1200 + Math.random() * 500, 0.07, "square", 0.045);
    },

    deliver() {
      if (!ensure()) return;
      tone(660, 0.18, "triangle", 0.18, 0);
      tone(990, 0.3, "triangle", 0.18, 0.1);
    },

    gateJump() {
      if (!ensure()) return;
      tone(220, 0.9, "sawtooth", 0.09, 0, 1760);
      tone(440, 0.9, "sine", 0.12, 0.1, 880);
    },

    fail() {
      if (!ensure()) return;
      tone(330, 0.5, "sawtooth", 0.1, 0, 110);
      tone(220, 0.8, "sawtooth", 0.1, 0.3, 82);
    },
  };
}
