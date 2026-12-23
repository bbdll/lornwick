/* Original demo loop. Kick, snare, hats, bass, and a short melodic line. */
(function (global) {
  const BPM = 100;
  const BARS = 8;
  const BEATS = BARS * 4;
  const SR = 44100;

  function midi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  function noiseAt(i) {
    let x = (i * 1664525 + 1013904223) >>> 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) / 0xffffffff) * 2 - 1;
  }

  function addKick(left, right, t0) {
    const start = Math.floor(t0 * SR);
    const len = Math.floor(0.32 * SR);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const n = start + i;
      if (n >= left.length) break;
      const env = Math.exp(-i / (0.075 * SR));
      const freq = 42 + 118 * Math.exp(-i / (0.028 * SR));
      phase += (2 * Math.PI * freq) / SR;
      const s = Math.sin(phase) * env * 0.95;
      left[n] += s;
      right[n] += s;
    }
  }

  function addSnare(left, right, t0) {
    const start = Math.floor(t0 * SR);
    const len = Math.floor(0.18 * SR);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const n = start + i;
      if (n >= left.length) break;
      const env = Math.exp(-i / (0.045 * SR));
      const noise = noiseAt(n + 17) * env * 0.34;
      phase += (2 * Math.PI * 188) / SR;
      const tone = Math.sin(phase) * Math.exp(-i / (0.03 * SR)) * 0.16;
      const s = noise + tone;
      left[n] += s * 0.96;
      right[n] += s;
    }
  }

  function addHat(left, right, t0, open) {
    const start = Math.floor(t0 * SR);
    const decay = open ? 0.07 : 0.018;
    const len = Math.floor((open ? 0.16 : 0.045) * SR);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const n = start + i;
      if (n >= left.length) break;
      const env = Math.exp(-i / (decay * SR));
      const raw = noiseAt(n + 91);
      const hp = raw - prev;
      prev = raw;
      const s = hp * env * (open ? 0.13 : 0.09);
      left[n] += s;
      right[n] += s * 0.92;
    }
  }

  function addBass(left, right, t0, note, dur) {
    const start = Math.floor(t0 * SR);
    const len = Math.floor((dur + 0.02) * SR);
    const freq = midi(note);
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const n = start + i;
      if (n >= left.length) break;
      const t = i / SR;
      const env = t < 0.01 ? t / 0.01 : Math.exp(-(t - 0.01) / (dur * 0.55));
      phase += freq / SR;
      const saw = 2 * (phase - Math.floor(phase + 0.5));
      lp += 0.08 * (saw - lp);
      const s = lp * env * 0.34;
      left[n] += s;
      right[n] += s;
    }
  }

  function addLead(left, right, t0, note, dur) {
    const start = Math.floor(t0 * SR);
    const len = Math.floor((dur + 0.03) * SR);
    const freq = midi(note);
    let phase = 0;
    let phase2 = 0;
    for (let i = 0; i < len; i++) {
      const n = start + i;
      if (n >= left.length) break;
      const t = i / SR;
      const env = t < 0.012 ? t / 0.012 : Math.exp(-(t - 0.012) / (dur * 0.7));
      phase += freq / SR;
      phase2 += (freq * 2.003) / SR;
      const tri = 1 - 4 * Math.abs(phase - Math.floor(phase + 0.5));
      const sine = Math.sin(2 * Math.PI * phase2);
      const s = (tri * 0.7 + sine * 0.3) * env * 0.12;
      left[n] += s * 0.9;
      right[n] += s;
    }
  }

  function softClip(x) {
    return Math.tanh(x * 1.05);
  }

  function render() {
    const beat = 60 / BPM;
    const duration = BEATS * beat;
    const frames = Math.ceil(duration * SR);
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    const bassLine = [38, 38, 41, 36, 38, 43, 41, 36];
    const melody = [
      [0, 62, 0.42], [0.75, 65, 0.28], [1.5, 67, 0.5],
      [2.5, 65, 0.28], [3.0, 62, 0.55],
      [4.0, 69, 0.4], [4.75, 67, 0.28], [5.5, 65, 0.45],
      [6.5, 62, 0.7],
      [8.0, 62, 0.35], [8.5, 65, 0.28], [9.0, 70, 0.5],
      [10.0, 69, 0.35], [10.75, 67, 0.28], [11.25, 65, 0.5],
      [12.0, 67, 0.4], [12.75, 65, 0.28], [13.5, 62, 0.4],
      [14.25, 60, 0.28], [14.75, 62, 0.85]
    ];

    for (let b = 0; b < BEATS; b++) {
      const t = b * beat;
      addKick(left, right, t);
      if (b % 2 === 1) addSnare(left, right, t);
      addHat(left, right, t, false);
      addHat(left, right, t + beat * 0.5, b % 4 === 3);
      const bar = Math.floor(b / 4);
      addBass(left, right, t, bassLine[bar], beat * 0.42);
      addBass(left, right, t + beat * 0.5, bassLine[bar] + (b % 4 === 3 ? 7 : 0), beat * 0.28);
    }

    melody.forEach(function (step) {
      addLead(left, right, step[0] * beat, step[1], step[2] * beat);
    });

    for (let i = 0; i < frames; i++) {
      left[i] = softClip(left[i]);
      right[i] = softClip(right[i]);
    }

    return { sampleRate: SR, left: left, right: right, duration: duration };
  }

  global.LornwickDemo = {
    bpm: BPM,
    bars: BARS,
    render: render
  };
})(window);
