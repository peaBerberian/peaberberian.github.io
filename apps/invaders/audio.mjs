/** Repeated, faster and faster. In Hz. */
const BEAT_NOTES = [98, 87, 78, 73];

/**
 * Minimum time between two identical sounds, in milliseconds. Dozens of them at
 * once would only be louder.
 */
const MIN_INTERVALS = { shoot: 80, hit: 70, damage: 100, levelup: 400 };

export function createAudioEngine() {
  let audioCtx = null;
  let output = null;
  const lastPlayedTs = {};
  let nbBeats = 0;

  function ensureAudio() {
    if (audioCtx === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        return null;
      }
      audioCtx = new AudioContext();
      // However many sounds are played together, the total never gets loud.
      // Compressors also make everything louder, by this according to the
      // specification: it has to be reverted.
      const makeUp = 10 ** ((0.6 * 22) / 20);
      output = audioCtx.createDynamicsCompressor();
      output.threshold.value = -24; // so, 22dB less for the loudest sounds
      output.knee.value = 0;
      output.ratio.value = 12;
      output.attack.value = 0.002;
      output.release.value = 0.15;
      const volume = audioCtx.createGain();
      volume.gain.value = 1 / makeUp;
      output.connect(volume);
      volume.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(
    freq,
    duration,
    type = "square",
    gain = 0.04,
    delay = 0,
    endFreq = freq,
  ) {
    const ctx = ensureAudio();
    if (!ctx) {
      return;
    }
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    }
    amp.gain.value = 0; // there would be a loud click before `start` without
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(amp);
    amp.connect(output);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playNoise(duration, gain = 0.03, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) {
      return;
    }
    const start = ctx.currentTime + delay;
    const samples = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    const amp = ctx.createGain();
    src.buffer = buffer;
    amp.gain.value = 0; // there would be a loud click before `start` without
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(amp);
    amp.connect(output);
    src.start(start);
    src.stop(start + duration + 0.02);
  }

  /**
   * @param {string} type
   */
  function playSound(type) {
    const now = performance.now();
    if (now - lastPlayedTs[type] < MIN_INTERVALS[type]) {
      return;
    }
    lastPlayedTs[type] = now;
    switch (type) {
      case "shoot": {
        const freq = 620 + Math.random() * 50;
        playTone(freq, 0.045, "triangle", 0.014, 0, freq * 0.85);
        break;
      }
      case "hit": {
        playNoise(0.05, 0.025);
        playTone(180, 0.08, "sawtooth", 0.028, 0, 80);
        playTone(320, 0.07, "triangle", 0.024, 0.03, 300);
        break;
      }
      case "bosskill":
        playNoise(0.45, 0.06);
        playTone(160, 0.5, "sawtooth", 0.05, 0, 40);
        playTone(90, 0.6, "square", 0.03, 0.05, 30);
        break;
      case "beat": {
        const note = BEAT_NOTES[nbBeats % BEAT_NOTES.length];
        nbBeats++;
        playTone(note, 0.11, "triangle", 0.07, 0, note * 0.8);
        break;
      }
      case "levelup":
        playTone(523, 0.08, "triangle", 0.035);
        playTone(659, 0.08, "triangle", 0.035, 0.07);
        playTone(784, 0.08, "triangle", 0.035, 0.14);
        playTone(1047, 0.25, "triangle", 0.04, 0.21);
        break;
      case "buy":
        playTone(880, 0.06, "square", 0.02);
        playTone(1320, 0.18, "square", 0.02, 0.06);
        break;
      case "powerup":
        playTone(440, 0.08, "sine", 0.026);
        playTone(660, 0.08, "sine", 0.026, 0.07);
        playTone(880, 0.12, "triangle", 0.022, 0.14);
        break;
      case "damage":
        playNoise(0.1, 0.035);
        playTone(150, 0.14, "sawtooth", 0.04, 0, 70);
        break;
      case "blast":
        playNoise(0.35, 0.06);
        playTone(110, 0.4, "sawtooth", 0.045, 0, 35);
        break;
      case "gameover":
        playTone(260, 0.12, "triangle", 0.032);
        playTone(190, 0.16, "triangle", 0.032, 0.12);
        playTone(120, 0.24, "triangle", 0.032, 0.28);
        break;
      case "wave":
        playTone(330, 0.07, "square", 0.022);
        playTone(495, 0.07, "square", 0.022, 0.07);
        playTone(660, 0.12, "triangle", 0.02, 0.14);
        break;
      case "boss":
        playTone(130, 0.12, "sawtooth", 0.03);
        playTone(196, 0.12, "square", 0.025, 0.09);
        playTone(260, 0.18, "triangle", 0.022, 0.18);
        break;
    }
  }

  return {
    ensureAudio,
    playSound,
  };
}
