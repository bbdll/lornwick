(function (global) {
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function bandEnergy(freq, sampleRate, fftSize, loHz, hiHz) {
    const binHz = sampleRate / fftSize;
    const start = clamp(Math.floor(loHz / binHz), 0, freq.length - 1);
    const end = clamp(Math.ceil(hiHz / binHz), start + 1, freq.length);
    let sum = 0;
    for (let i = start; i < end; i++) sum += freq[i];
    return sum / ((end - start) * 255);
  }

  function createBeatDetector() {
    const hist = [];
    let cool = 0;
    let pulse = 0;

    function push(energy, sensitivity) {
      hist.push(energy);
      if (hist.length > 43) hist.shift();
      let avg = 0;
      for (let i = 0; i < hist.length; i++) avg += hist[i];
      avg /= hist.length || 1;
      let varSum = 0;
      for (let i = 0; i < hist.length; i++) {
        const d = hist[i] - avg;
        varSum += d * d;
      }
      const sd = Math.sqrt(varSum / (hist.length || 1));
      const thresh = avg + Math.max(0.035, sd * 1.35) / Math.max(0.55, sensitivity);
      cool = Math.max(0, cool - 1);
      pulse *= 0.82;
      let hit = false;
      if (hist.length > 8 && cool === 0 && energy > thresh && energy > 0.07) {
        cool = 8;
        pulse = 1;
        hit = true;
      }
      return { hit: hit, pulse: pulse, threshold: thresh, average: avg };
    }

    return { push: push, history: hist };
  }

  function resampleBars(freq, count) {
    const out = new Float32Array(count);
    const n = freq.length;
    for (let i = 0; i < count; i++) {
      const a = Math.floor(Math.pow(i / count, 1.35) * (n * 0.72));
      const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / count, 1.35) * (n * 0.72)));
      let peak = 0;
      for (let j = a; j < b && j < n; j++) peak = Math.max(peak, freq[j]);
      out[i] = peak / 255;
    }
    return out;
  }

  function Engine() {
    this.ctx = null;
    this.analyser = null;
    this.master = null;
    this.freq = null;
    this.wave = null;
    this.sourceKind = "none";
    this.trackName = "No source";
    this.media = null;
    this.mediaNode = null;
    this.micStream = null;
    this.micNode = null;
    this.demoBuffer = null;
    this.demoNode = null;
    this.demoStartedAt = 0;
    this.demoOffset = 0;
    this.playing = false;
    this.volume = 0.85;
    this.smoothing = 0.72;
    this.beat = createBeatDetector();
    this.objectUrl = null;
  }

  Engine.prototype.ensure = async function () {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = this.smoothing;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.analyser.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.wave = new Uint8Array(this.analyser.fftSize);
    if (this.ctx.state === "suspended") await this.ctx.resume();
  };

  Engine.prototype.setSmoothing = function (v) {
    this.smoothing = v;
    if (this.analyser) this.analyser.smoothingTimeConstant = v;
  };

  Engine.prototype.setVolume = function (v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  };

  Engine.prototype.stopSources = function () {
    if (this.demoNode) {
      try { this.demoNode.stop(); } catch (e) {}
      this.demoNode.disconnect();
      this.demoNode = null;
    }
    if (this.media) {
      this.media.pause();
    }
    if (this.micNode) {
      this.micNode.disconnect();
      this.micNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach(function (t) { t.stop(); });
      this.micStream = null;
    }
    this.playing = false;
  };

  Engine.prototype.disconnectInputs = function () {
    if (this.mediaNode) {
      try { this.mediaNode.disconnect(); } catch (e) {}
    }
    if (this.micNode) {
      try { this.micNode.disconnect(); } catch (e) {}
    }
  };

  Engine.prototype.loadDemo = async function () {
    await this.ensure();
    this.stopSources();
    this.disconnectInputs();
    if (!this.demoBuffer) {
      const rendered = LornwickDemo.render();
      const buf = this.ctx.createBuffer(2, rendered.left.length, rendered.sampleRate);
      buf.copyToChannel(rendered.left, 0);
      buf.copyToChannel(rendered.right, 1);
      this.demoBuffer = buf;
    }
    this.sourceKind = "demo";
    this.trackName = "Wick loop (demo synth)";
    this.demoOffset = 0;
    this.startDemo(0);
  };

  Engine.prototype.startDemo = function (offset) {
    const node = this.ctx.createBufferSource();
    node.buffer = this.demoBuffer;
    node.loop = true;
    node.connect(this.analyser);
    const dur = this.demoBuffer.duration;
    const off = ((offset % dur) + dur) % dur;
    node.start(0, off);
    this.demoNode = node;
    this.demoOffset = off;
    this.demoStartedAt = this.ctx.currentTime;
    this.playing = true;
  };

  Engine.prototype.loadFile = async function (file) {
    await this.ensure();
    this.stopSources();
    this.disconnectInputs();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    if (!this.media) {
      this.media = new Audio();
      this.media.preload = "auto";
      this.media.crossOrigin = "anonymous";
    }
    this.media.src = this.objectUrl;
    if (!this.mediaNode) this.mediaNode = this.ctx.createMediaElementSource(this.media);
    this.mediaNode.connect(this.analyser);
    this.sourceKind = "file";
    this.trackName = file.name.replace(/\.[^.]+$/, "") || file.name;
    await this.media.play();
    this.playing = true;
  };

  Engine.prototype.loadMic = async function () {
    await this.ensure();
    this.stopSources();
    this.disconnectInputs();
    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: false
    });
    this.micNode = this.ctx.createMediaStreamSource(this.micStream);
    this.micNode.connect(this.analyser);
    this.sourceKind = "mic";
    this.trackName = "Microphone";
    this.playing = true;
  };

  Engine.prototype.play = async function () {
    await this.ensure();
    if (this.sourceKind === "none") {
      await this.loadDemo();
      return;
    }
    if (this.sourceKind === "demo") {
      if (!this.playing) this.startDemo(this.demoOffset);
      return;
    }
    if (this.sourceKind === "file" && this.media) {
      await this.media.play();
      this.playing = true;
    }
  };

  Engine.prototype.pause = function () {
    if (this.sourceKind === "demo" && this.demoNode) {
      this.demoOffset = this.currentTime();
      try { this.demoNode.stop(); } catch (e) {}
      this.demoNode.disconnect();
      this.demoNode = null;
      this.playing = false;
      return;
    }
    if (this.sourceKind === "file" && this.media) {
      this.media.pause();
      this.playing = false;
    }
  };

  Engine.prototype.toggle = async function () {
    if (this.sourceKind === "mic") return;
    if (this.playing) this.pause();
    else await this.play();
  };

  Engine.prototype.duration = function () {
    if (this.sourceKind === "demo" && this.demoBuffer) return this.demoBuffer.duration;
    if (this.sourceKind === "file" && this.media && isFinite(this.media.duration)) return this.media.duration;
    return 0;
  };

  Engine.prototype.currentTime = function () {
    if (this.sourceKind === "demo" && this.demoBuffer) {
      if (!this.playing) return this.demoOffset;
      const t = this.demoOffset + (this.ctx.currentTime - this.demoStartedAt);
      return t % this.demoBuffer.duration;
    }
    if (this.sourceKind === "file" && this.media) return this.media.currentTime || 0;
    return 0;
  };

  Engine.prototype.seek = function (ratio) {
    const dur = this.duration();
    if (!dur) return;
    const t = clamp(ratio, 0, 1) * dur;
    if (this.sourceKind === "demo") {
      const was = this.playing;
      if (this.demoNode) {
        try { this.demoNode.stop(); } catch (e) {}
        this.demoNode.disconnect();
        this.demoNode = null;
      }
      this.demoOffset = t;
      this.playing = false;
      if (was) this.startDemo(t);
      return;
    }
    if (this.sourceKind === "file" && this.media) this.media.currentTime = t;
  };

  Engine.prototype.sample = function (sensitivity, barCount) {
    if (!this.analyser) {
      return {
        freq: new Uint8Array(1024),
        wave: new Uint8Array(2048),
        bars: new Float32Array(barCount),
        bass: 0, mid: 0, treble: 0, energy: 0,
        beat: 0, hit: false
      };
    }
    this.analyser.getByteFrequencyData(this.freq);
    this.analyser.getByteTimeDomainData(this.wave);
    const sr = this.ctx.sampleRate;
    const fft = this.analyser.fftSize;
    const bass = clamp(bandEnergy(this.freq, sr, fft, 20, 180) * sensitivity, 0, 1.6);
    const mid = clamp(bandEnergy(this.freq, sr, fft, 180, 2000) * sensitivity, 0, 1.6);
    const treble = clamp(bandEnergy(this.freq, sr, fft, 2000, 10000) * sensitivity, 0, 1.6);
    const energy = bass * 0.62 + mid * 0.28 + treble * 0.1;
    const beat = this.beat.push(bass, sensitivity);
    return {
      freq: this.freq,
      wave: this.wave,
      bars: resampleBars(this.freq, barCount),
      bass: bass,
      mid: mid,
      treble: treble,
      energy: energy,
      beat: beat.pulse,
      hit: beat.hit
    };
  };

  global.LornwickAudio = {
    Engine: Engine,
    bandEnergy: bandEnergy,
    createBeatDetector: createBeatDetector,
    resampleBars: resampleBars
  };
})(window);
