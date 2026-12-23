(function (global) {
  function fade(ctx, w, h, alpha) {
    ctx.fillStyle = "rgba(0,0,0," + alpha + ")";
    ctx.fillRect(0, 0, w, h);
  }

  function grid(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0.5; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0.5; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function magAt(bars, i, mirror) {
    const n = bars.length;
    let idx = i;
    if (mirror) {
      const half = (n - 1) / 2;
      idx = Math.round(i <= half ? i : n - 1 - i);
    }
    return bars[Math.max(0, Math.min(n - 1, idx))];
  }

  const particles = [];
  let contourHist = [];
  let rot = 0;

  function spawnParticle(w, h, nearCenter) {
    if (nearCenter) {
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * Math.min(w, h) * 0.12;
      return {
        x: w * 0.5 + Math.cos(a) * r,
        y: h * 0.5 + Math.sin(a) * r,
        vx: Math.cos(a) * 0.4,
        vy: Math.sin(a) * 0.4,
        s: 1.4 + Math.random() * 1.8
      };
    }
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      vx: 0,
      vy: 0,
      s: 1.4 + Math.random() * 1.8
    };
  }

  function ensureParticles(w, h, n) {
    while (particles.length < n) particles.push(spawnParticle(w, h, false));
    particles.length = n;
  }

  function drawRadial(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    grid(ctx, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const bars = s.bars;
    const n = bars.length;
    const inner = Math.min(w, h) * (0.15 + s.bass * 0.035);
    const maxLen = Math.min(w, h) * 0.22;
    rot += opt.rotation * 0.01;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const mag = Math.min(1.45, magAt(bars, i, opt.mirror) * opt.sensitivity);
      const len = Math.min(Math.min(w, h) * 0.46 - inner, 10 + mag * maxLen * (1 + s.beat * 0.16));
      ctx.strokeStyle = "rgba(255,255,255," + (0.32 + mag * 0.68) + ")";
      ctx.lineWidth = mag > 0.55 ? 1.6 : 1.15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * (inner + len), Math.sin(a) * (inner + len));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, inner - 7, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.2 + s.beat * 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, inner + maxLen + 14, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawBars(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    grid(ctx, w, h);
    const bars = s.bars;
    const n = bars.length;
    const gap = 2;
    const bw = Math.max(1, (w * 0.86 - gap * (n - 1)) / n);
    const left = w * 0.07;
    const mid = opt.mirror ? h * 0.52 : h * 0.8;
    const maxH = opt.mirror ? h * 0.36 : h * 0.6;
    for (let i = 0; i < n; i++) {
      const mag = Math.min(1.35, magAt(bars, i, false) * opt.sensitivity);
      const bh = 2 + mag * maxH * (1 + s.beat * 0.08);
      const x = left + i * (bw + gap);
      ctx.fillStyle = "rgba(255,255,255," + (0.3 + mag * 0.7) + ")";
      ctx.fillRect(x, mid - bh, bw, bh);
      if (opt.mirror) ctx.fillRect(x, mid + 2, bw, bh * 0.88);
      ctx.fillRect(x, mid - bh - 2, bw, 1);
    }
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(left, mid, w * 0.86, 1);
  }

  function drawScope(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    grid(ctx, w, h);
    const wave = s.wave;
    const mid = h * 0.5;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, mid + 0.5);
    ctx.lineTo(w * 0.94, mid + 0.5);
    ctx.stroke();

    function plot(offsetY, alpha, scale) {
      ctx.beginPath();
      const n = wave.length;
      for (let i = 0; i < n; i++) {
        const x = w * 0.06 + (i / (n - 1)) * w * 0.88;
        const v = ((wave[i] - 128) / 128) * opt.sensitivity;
        const y = mid + offsetY + v * h * 0.28 * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255,255,255," + alpha + ")";
      ctx.lineWidth = 1.35;
      ctx.lineJoin = "miter";
      ctx.stroke();
    }

    plot(0, 1, 1 + s.bass * 0.12);
    if (opt.mirror) plot(0, 0.28, -1);
  }

  function drawField(ctx, w, h, s, opt) {
    fade(ctx, w, h, 0.22);
    grid(ctx, w, h);
    const n = Math.round(240 + opt.bars * 1.8);
    ensureParticles(w, h, n);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const push = (0.18 + s.bass * 2.6) * opt.sensitivity + s.beat * 2.8;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.vx += (dx / d) * push * 0.034;
      p.vy += (dy / d) * push * 0.034;
      p.vx -= dx * 0.00035;
      p.vy -= dy * 0.00035;
      p.vx += (Math.random() - 0.5) * (0.18 + s.treble * 0.85);
      p.vy += (Math.random() - 0.5) * (0.18 + s.treble * 0.85);
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 8 || p.x > w - 8 || p.y < 8 || p.y > h - 8) {
        particles[i] = spawnParticle(w, h, Math.random() < 0.35);
        continue;
      }
      const a = 0.55 + Math.min(0.45, s.mid * 0.4 + s.beat * 0.3);
      ctx.fillStyle = "rgba(255,255,255," + a + ")";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 16 + s.bass * 36 + s.beat * 10, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawContour(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    const cols = 64;
    const row = new Float32Array(cols);
    for (let i = 0; i < cols; i++) {
      const idx = Math.floor((i / (cols - 1)) * (s.bars.length - 1));
      row[i] = Math.min(1.45, s.bars[idx] * opt.sensitivity);
    }
    contourHist.push(row);
    if (contourHist.length > 42) contourHist.shift();

    const rows = contourHist.length;
    const left = w * 0.08;
    const width = w * 0.84;
    const top = h * 0.14;
    const height = h * 0.72;
    const amp = h * 0.16;

    ctx.lineJoin = "round";
    for (let r = 0; r < rows; r++) {
      const yBase = top + (r / 41) * height;
      const alpha = 0.28 + (r / Math.max(1, rows - 1)) * 0.62;
      ctx.beginPath();
      for (let c = 0; c < cols; c++) {
        const x = left + (c / (cols - 1)) * width;
        const y = yBase - contourHist[r][c] * amp;
        if (c === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255,255,255," + alpha + ")";
      ctx.lineWidth = r === rows - 1 ? 1.6 : 1;
      ctx.stroke();
    }
  }

  function smoothWave(wave, i, radius) {
    let sum = 0;
    let n = 0;
    for (let k = -radius; k <= radius; k++) {
      const idx = (i + k + wave.length) % wave.length;
      sum += wave[idx];
      n += 1;
    }
    return sum / n;
  }

  function drawFigure(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    grid(ctx, w, h);
    const wave = s.wave;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * (0.34 + s.bass * 0.04);
    rot += opt.rotation * 0.006;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.lineJoin = "round";

    const tNow = performance.now() / 1000;
    const a = 2 + Math.round(s.bass * 2);
    const b = 3 + Math.round(s.mid * 2);
    ctx.beginPath();
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * Math.PI * 8;
      const damp = Math.exp(-t * 0.035);
      const x = (Math.sin(a * t + tNow * 0.35) + 0.38 * Math.sin(b * t + s.treble)) * scale * 0.72 * damp * opt.sensitivity;
      const y = (Math.sin((b) * t + 0.7) + 0.34 * Math.sin((a + 1) * t)) * scale * 0.72 * damp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.lineWidth = 1.35;
    ctx.stroke();

    const delay = 28 + Math.floor(s.mid * 36);
    ctx.beginPath();
    for (let i = 0; i < wave.length; i += 6) {
      const x = ((smoothWave(wave, i, 10) - 128) / 128) * scale * 0.55 * opt.sensitivity;
      const y = ((smoothWave(wave, i + delay, 10) - 128) / 128) * scale * 0.55 * opt.sensitivity;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (opt.mirror) {
      ctx.scale(-1, 1);
      ctx.beginPath();
      for (let i = 0; i <= 480; i++) {
        const t = (i / 480) * Math.PI * 8;
        const damp = Math.exp(-t * 0.04);
        const x = Math.sin((a + 1) * t) * scale * 0.42 * damp;
        const y = Math.sin(b * t + 0.4) * scale * 0.42 * damp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLattice(ctx, w, h, s, opt) {
    fade(ctx, w, h, 1);
    grid(ctx, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const folds = 10;
    const bars = s.bars;
    rot += opt.rotation * 0.01;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const reach = Math.min(w, h) * 0.33;
    for (let f = 0; f < folds; f++) {
      ctx.save();
      ctx.rotate((f / folds) * Math.PI * 2);
      if (opt.mirror) ctx.scale(1, f % 2 === 0 ? 1 : -1);
      ctx.beginPath();
      for (let i = 0; i < bars.length; i++) {
        const mag = Math.min(1.35, bars[i] * opt.sensitivity);
        const x = 18 + (i / (bars.length - 1)) * reach;
        const y = mag * 92 * (1 + s.beat * 0.2);
        if (i === 0) ctx.moveTo(x, 0);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.88)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < bars.length; i += 2) {
        const mag = Math.min(1.35, bars[i] * opt.sensitivity);
        const x = 18 + (i / (bars.length - 1)) * reach;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, mag * 92);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(reach + 18, 0);
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 12 + s.bass * 28, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.2 + s.beat * 2;
    ctx.stroke();
    ctx.restore();
  }

  const modes = [
    { id: "radial", name: "Radial", draw: drawRadial },
    { id: "bars", name: "Bars", draw: drawBars },
    { id: "scope", name: "Scope", draw: drawScope },
    { id: "field", name: "Field", draw: drawField },
    { id: "contour", name: "Contour", draw: drawContour },
    { id: "figure", name: "Figure", draw: drawFigure },
    { id: "lattice", name: "Lattice", draw: drawLattice }
  ];

  global.LornwickModes = {
    list: modes,
    reset: function () {
      particles.length = 0;
      contourHist = [];
      rot = 0;
    }
  };
})(window);
