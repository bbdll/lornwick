(function () {
  const params = new URLSearchParams(location.search);
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d", { alpha: false });
  const engine = new LornwickAudio.Engine();
  const modes = LornwickModes.list;

  const ui = {
    demo: document.getElementById("btn-demo"),
    fileBtn: document.getElementById("btn-file"),
    file: document.getElementById("file"),
    mic: document.getElementById("btn-mic"),
    png: document.getElementById("btn-png"),
    rec: document.getElementById("btn-rec"),
    full: document.getElementById("btn-full"),
    play: document.getElementById("btn-play"),
    seek: document.getElementById("seek"),
    volume: document.getElementById("volume"),
    track: document.getElementById("track-name"),
    time: document.getElementById("time"),
    sensitivity: document.getElementById("sensitivity"),
    smoothing: document.getElementById("smoothing"),
    bars: document.getElementById("bars"),
    rotation: document.getElementById("rotation"),
    mirror: document.getElementById("mirror"),
    status: document.getElementById("status"),
    drop: document.getElementById("drop"),
    bass: document.getElementById("m-bass"),
    mid: document.getElementById("m-mid"),
    treble: document.getElementById("m-treble"),
    vSens: document.getElementById("v-sens"),
    vSmooth: document.getElementById("v-smooth"),
    vBars: document.getElementById("v-bars"),
    vRot: document.getElementById("v-rot")
  };

  let modeIndex = 0;
  let prevMode = 0;
  let fade = 1;
  let hideTimer = 0;
  let seeking = false;
  let recorder = null;
  let recChunks = [];
  let recTimer = 0;
  let lastT = performance.now();
  let statusTimer = 0;
  const errors = [];
  window.addEventListener("error", function (e) {
    errors.push(String(e.message || e.error || "error"));
    document.documentElement.dataset.errors = errors.join(" | ");
  });
  window.addEventListener("unhandledrejection", function (e) {
    errors.push(String(e.reason || "rejection"));
    document.documentElement.dataset.errors = errors.join(" | ");
  });

  const preview = params.get("preview") === "1";
  const chromeOff = params.get("chrome") === "0";
  const autoDemo = params.get("demo") === "1";
  const selftest = params.get("selftest") === "1";

  if (chromeOff) document.body.classList.add("chrome-off");
  if (preview) document.body.classList.add("preview");

  const offA = document.createElement("canvas");
  const offB = document.createElement("canvas");
  const ctxA = offA.getContext("2d", { alpha: false });
  const ctxB = offB.getContext("2d", { alpha: false });

  function opts() {
    return {
      sensitivity: Number(ui.sensitivity.value),
      bars: Number(ui.bars.value),
      rotation: Number(ui.rotation.value),
      mirror: ui.mirror.checked
    };
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    canvas.width = w;
    canvas.height = h;
    offA.width = w;
    offA.height = h;
    offB.width = w;
    offB.height = h;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctxA.fillStyle = "#000";
    ctxA.fillRect(0, 0, w, h);
    ctxB.fillStyle = "#000";
    ctxB.fillRect(0, 0, w, h);
  }

  function formatTime(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return m + ":" + String(s).padStart(2, "0");
  }

  function setStatus(msg) {
    ui.status.textContent = msg;
    ui.status.classList.add("show");
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      ui.status.classList.remove("show");
    }, 2400);
  }

  function syncTransport() {
    ui.track.textContent = engine.trackName;
    ui.play.textContent = engine.playing ? "Pause" : "Play";
    ui.play.setAttribute("aria-label", engine.playing ? "Pause" : "Play");
    const dur = engine.duration();
    const cur = engine.currentTime();
    ui.time.textContent = formatTime(cur) + " / " + formatTime(dur);
    const canSeek = engine.sourceKind === "file" || engine.sourceKind === "demo";
    ui.seek.disabled = !canSeek;
    if (!seeking && canSeek && dur) ui.seek.value = String(Math.round((cur / dur) * 1000));
    ui.demo.classList.toggle("is-on", engine.sourceKind === "demo");
    ui.mic.classList.toggle("is-on", engine.sourceKind === "mic");
    ui.fileBtn.classList.toggle("is-on", engine.sourceKind === "file");
  }

  function setMode(i, instant) {
    i = Math.max(0, Math.min(modes.length - 1, i));
    if (i === modeIndex && fade >= 1) return;
    prevMode = modeIndex;
    modeIndex = i;
    fade = instant ? 1 : 0;
    document.querySelectorAll(".mode").forEach(function (btn) {
      const on = Number(btn.dataset.mode) === modeIndex;
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function showUi() {
    if (preview || chromeOff) return;
    document.body.classList.remove("ui-hidden");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      if (document.activeElement && document.activeElement !== document.body) return;
      document.body.classList.add("ui-hidden");
    }, 3200);
  }

  function toggleUi() {
    document.body.classList.toggle("ui-hidden");
    if (!document.body.classList.contains("ui-hidden")) showUi();
  }

  async function startDemo() {
    try {
      await engine.loadDemo();
      syncTransport();
      if (!preview) setStatus("Playing demo synth");
    } catch (err) {
      setStatus("Demo failed to start");
      console.error(err);
    }
  }

  async function openFile(file) {
    if (!file) return;
    try {
      await engine.loadFile(file);
      syncTransport();
      setStatus("Loaded " + engine.trackName);
    } catch (err) {
      setStatus("Could not play that file");
      console.error(err);
    }
  }

  async function startMic() {
    try {
      await engine.loadMic();
      syncTransport();
      setStatus("Microphone live");
    } catch (err) {
      setStatus("Microphone permission denied or unavailable");
    }
  }

  function savePng() {
    canvas.toBlob(function (blob) {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "lornwick.png";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      setStatus("Saved PNG");
    }, "image/png");
  }

  function toggleRecord() {
    if (recorder && recorder.state === "recording") {
      recorder.stop();
      return;
    }
    if (!window.MediaRecorder || !canvas.captureStream) {
      setStatus("Recording is not supported in this browser");
      ui.rec.disabled = true;
      return;
    }
    recChunks = [];
    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : (MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "");
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch (err) {
      setStatus("Recording failed to start");
      return;
    }
    recorder.ondataavailable = function (e) {
      if (e.data && e.data.size) recChunks.push(e.data);
    };
    recorder.onstop = function () {
      ui.rec.textContent = "Record";
      ui.rec.classList.remove("is-on");
      const blob = new Blob(recChunks, { type: "video/webm" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "lornwick.webm";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      setStatus("Saved WebM clip");
    };
    recorder.start();
    ui.rec.textContent = "Stop";
    ui.rec.classList.add("is-on");
    setStatus("Recording 6 seconds");
    clearTimeout(recTimer);
    recTimer = setTimeout(function () {
      if (recorder && recorder.state === "recording") recorder.stop();
    }, 6000);
  }

  async function toggleFull() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (err) {
      setStatus("Full screen is blocked");
    }
  }

  function drawFrame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const o = opts();
    const sample = engine.sample(o.sensitivity, o.bars);
    ui.bass.style.setProperty("--lvl", Math.min(100, sample.bass * 70) + "%");
    ui.mid.style.setProperty("--lvl", Math.min(100, sample.mid * 70) + "%");
    ui.treble.style.setProperty("--lvl", Math.min(100, sample.treble * 70) + "%");

    const w = canvas.width;
    const h = canvas.height;
    if (fade < 1) {
      fade = Math.min(1, fade + dt / 0.28);
      modes[prevMode].draw(ctxA, w, h, sample, o);
      modes[modeIndex].draw(ctxB, w, h, sample, o);
      ctx.globalAlpha = 1;
      ctx.drawImage(offA, 0, 0);
      ctx.globalAlpha = fade;
      ctx.drawImage(offB, 0, 0);
      ctx.globalAlpha = 1;
    } else {
      modes[modeIndex].draw(ctx, w, h, sample, o);
    }

    syncTransport();
    if (preview && engine.playing && (sample.beat > 0.55 || sample.bass > 0.18)) {
      document.documentElement.dataset.ready = "1";
    }
    requestAnimationFrame(drawFrame);
  }

  ui.demo.addEventListener("click", startDemo);
  ui.fileBtn.addEventListener("click", function () { ui.file.click(); });
  ui.file.addEventListener("change", function () {
    openFile(ui.file.files && ui.file.files[0]);
  });
  ui.mic.addEventListener("click", startMic);
  ui.png.addEventListener("click", savePng);
  ui.rec.addEventListener("click", toggleRecord);
  ui.full.addEventListener("click", toggleFull);
  ui.play.addEventListener("click", function () { engine.toggle(); });
  ui.volume.addEventListener("input", function () {
    engine.setVolume(Number(ui.volume.value));
  });
  ui.seek.addEventListener("pointerdown", function () { seeking = true; });
  ui.seek.addEventListener("pointerup", function () { seeking = false; });
  ui.seek.addEventListener("input", function () {
    engine.seek(Number(ui.seek.value) / 1000);
  });
  ui.smoothing.addEventListener("input", function () {
    engine.setSmoothing(Number(ui.smoothing.value));
    ui.vSmooth.textContent = Number(ui.smoothing.value).toFixed(2);
  });
  ui.sensitivity.addEventListener("input", function () {
    ui.vSens.textContent = Number(ui.sensitivity.value).toFixed(2);
  });
  ui.bars.addEventListener("input", function () {
    ui.vBars.textContent = ui.bars.value;
  });
  ui.rotation.addEventListener("input", function () {
    ui.vRot.textContent = Number(ui.rotation.value).toFixed(2);
  });

  document.querySelectorAll(".mode").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setMode(Number(btn.dataset.mode));
    });
  });

  window.addEventListener("keydown", function (e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.code === "Space") {
      e.preventDefault();
      engine.toggle();
    } else if (e.key === "f" || e.key === "F") {
      toggleFull();
    } else if (e.key === "h" || e.key === "H") {
      toggleUi();
    } else if (e.key >= "1" && e.key <= "7") {
      setMode(Number(e.key) - 1);
    }
    showUi();
  });

  ["pointermove", "pointerdown", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, showUi);
  });

  window.addEventListener("dragover", function (e) {
    e.preventDefault();
    ui.drop.hidden = false;
  });
  window.addEventListener("dragleave", function (e) {
    if (e.target === document || e.relatedTarget === null) ui.drop.hidden = true;
  });
  window.addEventListener("drop", function (e) {
    e.preventDefault();
    ui.drop.hidden = true;
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) openFile(file);
  });

  window.addEventListener("resize", resize);
  document.addEventListener("fullscreenchange", function () {
    ui.full.setAttribute("aria-pressed", document.fullscreenElement ? "true" : "false");
    ui.full.textContent = document.fullscreenElement ? "Exit full" : "Full screen";
  });

  if (!window.MediaRecorder) {
    ui.rec.disabled = true;
    ui.rec.title = "Recording is not supported in this browser";
  }

  resize();
  const modeParam = params.get("mode");
  if (modeParam) {
    const n = Number(modeParam);
    if (n >= 1 && n <= 7) setMode(n - 1, true);
    else if (n >= 0 && n <= 6) setMode(n, true);
  }

  if (selftest) LornwickSelfTest.run();

  if (autoDemo) {
    startDemo().then(function () {
      if (preview) {
        setTimeout(function () {
          document.documentElement.dataset.ready = document.documentElement.dataset.ready || "1";
        }, 1400);
      }
    });
  } else {
    showUi();
  }

  if (preview) document.body.classList.remove("ui-hidden");
  requestAnimationFrame(drawFrame);
})();
