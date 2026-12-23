(function (global) {
  function run() {
    const results = [];
    function check(name, ok, detail) {
      results.push({ name: name, ok: !!ok, detail: detail || "" });
    }

    check("seven modes", LornwickModes.list.length >= 7, String(LornwickModes.list.length));

    const freq = new Uint8Array(1024);
    for (let i = 0; i < 8; i++) freq[i] = 220;
    for (let i = 40; i < 80; i++) freq[i] = 90;
    for (let i = 200; i < 260; i++) freq[i] = 40;
    const bass = LornwickAudio.bandEnergy(freq, 44100, 2048, 20, 180);
    const mid = LornwickAudio.bandEnergy(freq, 44100, 2048, 180, 2000);
    const treble = LornwickAudio.bandEnergy(freq, 44100, 2048, 2000, 10000);
    check("bass louder than treble on low bins", bass > treble, bass.toFixed(3) + " / " + treble.toFixed(3));
    check("mid reads injected bins", mid > 0.02, mid.toFixed(3));

    const bars = LornwickAudio.resampleBars(freq, 32);
    check("bar resample length", bars.length === 32, String(bars.length));
    check("bar resample has energy", bars[0] > 0.2, bars[0].toFixed(3));

    const det = LornwickAudio.createBeatDetector();
    let hits = 0;
    for (let i = 0; i < 36; i++) {
      const energy = i === 28 ? 0.92 : 0.08;
      if (det.push(energy, 1.1).hit) hits += 1;
    }
    check("beat detector fires on spike", hits === 1, "hits=" + hits);

    const quiet = LornwickAudio.createBeatDetector();
    let quietHits = 0;
    for (let i = 0; i < 36; i++) {
      if (quiet.push(0.05, 1.1).hit) quietHits += 1;
    }
    check("beat detector stays quiet on flat energy", quietHits === 0, "hits=" + quietHits);

    check("demo renderer exists", typeof LornwickDemo.render === "function");
    const demo = LornwickDemo.render();
    let peak = 0;
    let energy = 0;
    for (let i = 0; i < demo.left.length; i += 32) {
      const v = Math.abs(demo.left[i]);
      if (v > peak) peak = v;
      energy += v;
    }
    check("demo buffer has length", demo.left.length > 44100, String(demo.left.length));
    check("demo buffer is audible", peak > 0.2 && energy > 10, "peak=" + peak.toFixed(3));
    check("demo stays in range", peak <= 1.001, "peak=" + peak.toFixed(3));
    check("canvas present", !!document.getElementById("stage"));
    check("mode buttons", document.querySelectorAll(".mode").length === 7);

    const pass = results.every(function (r) { return r.ok; });
    const out = document.getElementById("selftest-out");
    out.hidden = false;
    out.textContent = (pass ? "PASS" : "FAIL") + "\n" + results.map(function (r) {
      return (r.ok ? "ok  " : "bad ") + r.name + (r.detail ? " (" + r.detail + ")" : "");
    }).join("\n");
    document.documentElement.dataset.selftest = pass ? "pass" : "fail";
    document.title = pass ? "Lornwick selftest pass" : "Lornwick selftest fail";
    return { pass: pass, results: results };
  }

  global.LornwickSelfTest = { run: run };
})(window);
