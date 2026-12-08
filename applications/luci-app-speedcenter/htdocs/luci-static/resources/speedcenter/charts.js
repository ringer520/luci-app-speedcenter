/* SpeedCenter / charts.js — dual-ring gauge (60fps spring animation), sparklines, trend chart. */
(function (root) {
  'use strict';
  var SC = root.SC, U = SC.util, svg = U.svg, polar = U.polar;

  var D = { cx: 120, cy: 128, rO: 90, rI: 73, start: 135, sweep: 270 };
  D.arcO = 2 * Math.PI * D.rO * 0.75;
  D.arcI = 2 * Math.PI * D.rI * 0.75;
  var TICKS = 40;

  function ang(r) { return D.start + D.sweep * Math.max(0, Math.min(1, r || 0)); }

  function arcPath(r) {
    var a = polar(D.cx, D.cy, D.start, r), b = polar(D.cx, D.cy, D.start + D.sweep, r);
    return 'M ' + a[0].toFixed(2) + ' ' + a[1].toFixed(2) + ' A ' + r + ' ' + r + ' 0 1 1 ' + b[0].toFixed(2) + ' ' + b[1].toFixed(2);
  }

  function stop(parent, off, color, op) {
    var s = svg('stop', { offset: off });
    s.style.stopColor = color;
    if (op != null) s.style.stopOpacity = op;
    parent.appendChild(s);
  }

  function text(attrs, str) {
    var t = svg('text', attrs);
    t.textContent = str;
    return t;
  }

  /**
   * Gauge: outer ring = download, inner ring = upload.
   * Call set({dl, ul, max, focus:'dl'|'ul', running, hasDl, hasUl}); the internal rAF loop
   * eases the displayed values toward the targets and stops itself once detached from the DOM.
   */
  function Gauge() {
    var self = this;
    var node = this.svg = svg('svg', { viewBox: '0 0 240 240', class: 'sc-gauge-svg', role: 'img' });
    var defs = svg('defs', {});
    var g1 = svg('linearGradient', { id: 'scg-dl', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
    stop(g1, '0%', '#1d4ed8'); stop(g1, '55%', '#3b82f6'); stop(g1, '100%', '#38bdf8');
    var g2 = svg('linearGradient', { id: 'scg-ul', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
    stop(g2, '0%', '#0f766e'); stop(g2, '55%', '#14b8a6'); stop(g2, '100%', '#2dd4bf');
    var g3 = svg('linearGradient', { id: 'scg-nd', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    stop(g3, '0%', '#38bdf8'); stop(g3, '45%', '#2563eb'); stop(g3, '100%', '#334155');
    var glow = svg('filter', { id: 'scg-glow', x: '-20%', y: '-20%', width: '140%', height: '140%' });
    glow.appendChild(svg('feGaussianBlur', { stdDeviation: '2.6', result: 'blur' }));
    var merge = svg('feMerge', {});
    merge.appendChild(svg('feMergeNode', { in: 'blur' }));
    merge.appendChild(svg('feMergeNode', { in: 'SourceGraphic' }));
    glow.appendChild(merge);
    defs.appendChild(g1); defs.appendChild(g2); defs.appendChild(g3); defs.appendChild(glow);
    node.appendChild(defs);

    // Outer precision bezel + recessed inner dial
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 112, fill: 'none', stroke: 'var(--sc-border)', 'stroke-width': 1, 'stroke-opacity': 0.85 }));
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 100, fill: 'none', stroke: 'var(--sc-border)', 'stroke-width': 0.6, 'stroke-dasharray': '2 4', 'stroke-opacity': 0.55 }));
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 62, fill: 'var(--sc-dial-inner)', stroke: 'var(--sc-border)', 'stroke-width': 1.1 }));
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 58, fill: 'none', stroke: 'var(--sc-border)', 'stroke-width': 0.5, 'stroke-opacity': 0.45 }));

    // Track & glowing active arcs
    node.appendChild(svg('path', { d: arcPath(D.rO), fill: 'none', stroke: 'var(--sc-track)', 'stroke-width': 10.5, 'stroke-linecap': 'round' }));
    var fgO = svg('path', { d: arcPath(D.rO), fill: 'none', stroke: 'url(#scg-dl)', 'stroke-width': 10.5, 'stroke-linecap': 'round', filter: 'url(#scg-glow)', class: 'sc-arc-fg', 'stroke-dasharray': '0 ' + D.arcO.toFixed(1) });
    node.appendChild(svg('path', { d: arcPath(D.rI), fill: 'none', stroke: 'var(--sc-track)', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-opacity': 0.7 }));
    var fgI = svg('path', { d: arcPath(D.rI), fill: 'none', stroke: 'url(#scg-ul)', 'stroke-width': 5, 'stroke-linecap': 'round', class: 'sc-arc-ul-fg', 'stroke-dasharray': '0 ' + D.arcI.toFixed(1) });
    node.appendChild(fgO);
    node.appendChild(fgI);

    var ticks = [];
    var tg = svg('g', { 'stroke-linecap': 'round' });
    for (var i = 0; i <= TICKS; i++) {
      var major = i % 10 === 0, mid = i % 5 === 0 && !major;
      var a = polar(D.cx, D.cy, D.start + D.sweep * i / TICKS, major ? 100 : mid ? 102 : 103.5);
      var b = polar(D.cx, D.cy, D.start + D.sweep * i / TICKS, major ? 108.5 : 106.5);
      var ln = svg('line', {
        x1: a[0].toFixed(2), y1: a[1].toFixed(2), x2: b[0].toFixed(2), y2: b[1].toFixed(2),
        stroke: 'var(--sc-muted)', 'stroke-width': major ? 2 : mid ? 1.3 : 0.85, 'stroke-opacity': major ? 0.65 : 0.25
      });
      ln._major = major;
      ticks.push(ln);
      tg.appendChild(ln);
    }
    node.appendChild(tg);

    var comet = svg('circle', { cx: 0, cy: 0, r: 4.6, fill: '#fff', stroke: '#38bdf8', 'stroke-width': 2.4, filter: 'url(#scg-glow)', opacity: 0 });
    node.appendChild(comet);

    // Tapered diamond needle with counterweight + dual-ring metallic hub
    var needle = svg('g', { class: 'sc-needle' });
    needle.appendChild(svg('polygon', { points: '120,37 117.8,128 120,145 122.2,128', fill: 'url(#scg-nd)' }));
    node.appendChild(needle);
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 10.5, fill: 'var(--sc-surface-solid)', stroke: 'var(--sc-border)', 'stroke-width': 1.5 }));
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 7, fill: 'var(--sc-surface-solid)', stroke: 'var(--sc-accent)', 'stroke-width': 2.2 }));
    node.appendChild(svg('circle', { cx: D.cx, cy: D.cy, r: 2.6, fill: '#38bdf8' }));

    // NOTE: the first <text> node is the live value (relied on by the test-suite).
    var valT = text({ x: D.cx, y: 180, 'text-anchor': 'middle', fill: 'var(--sc-text)', 'font-size': 28, 'font-weight': 800, class: 'sc-val' }, '--');
    var modeT = text({ x: D.cx, y: 156, 'text-anchor': 'middle', fill: 'var(--sc-accent)', 'font-size': 9.5, 'font-weight': 700, 'letter-spacing': '0.09em' }, '↓ DOWNLOAD');
    var unitT = text({ x: D.cx, y: 196, 'text-anchor': 'middle', fill: 'var(--sc-muted)', 'font-size': 11, 'font-weight': 650 }, 'Mbps');
    node.appendChild(valT);
    node.appendChild(modeT);
    node.appendChild(unitT);
    node.appendChild(text({ x: 48, y: 218, 'text-anchor': 'middle', fill: 'var(--sc-faint)', 'font-size': 10, 'font-weight': 700 }, '0'));
    var midT = text({ x: D.cx, y: 11, 'text-anchor': 'middle', fill: 'var(--sc-faint)', 'font-size': 10, 'font-weight': 700 }, '500');
    var maxT = text({ x: 192, y: 218, 'text-anchor': 'middle', fill: 'var(--sc-faint)', 'font-size': 10, 'font-weight': 700 }, '1000');
    node.appendChild(midT);
    node.appendChild(maxT);

    this.t = { dl: 0, ul: 0, max: 1000, focus: 'dl', running: false, hasDl: false, hasUl: false, unit: 'mbps' };
    this.v = { dl: 0, ul: 0, needle: 0, disp: 0, cometR: D.rO };
    this.onFrame = null;
    var born = performance.now(), prevT = born, lit = -1, lastMax = 0, lastUnit = '', lastMode = '', wasRunning = false;

    this.set = function (p) { Object.assign(self.t, p); };
    this.reset = function () { self.v.dl = 0; self.v.ul = 0; self.v.needle = 0; self.v.disp = 0; self.v.cometR = D.rO; };

    function frame(now) {
      if (!node.isConnected && now - born > 1500) return;       // detached view → stop the loop
      var dt = Math.min(0.05, Math.max(0.004, (now - prevT) / 1000));
      prevT = now;
      var t = self.t, v = self.v;
      var max = t.max || 1000;
      var ulFocus = t.running && t.focus === 'ul';
      var rDl, rUl;

      if (t.running || wasRunning) {
        if (t.running) wasRunning = true;
        var alpha = 1 - Math.exp(-dt * 7.2);
        var sweepAlpha = 1 - Math.exp(-dt * 6.0);
        v.dl += (t.dl - v.dl) * alpha;
        v.ul += (t.ul - v.ul) * alpha;
        if (Math.abs(t.dl - v.dl) < 0.05) v.dl = t.dl;
        if (Math.abs(t.ul - v.ul) < 0.05) v.ul = t.ul;

        rDl = Math.min(1, v.dl / max);
        rUl = Math.min(1, v.ul / max);
        var targetNeedle = ulFocus ? rUl : rDl;
        var targetDisp = ulFocus ? v.ul : v.dl;
        var targetR = ulFocus ? D.rI : D.rO;

        v.needle += (targetNeedle - v.needle) * sweepAlpha;
        v.disp += (targetDisp - v.disp) * sweepAlpha;
        v.cometR += (targetR - v.cometR) * sweepAlpha;
        if (Math.abs(targetNeedle - v.needle) < 0.001) v.needle = targetNeedle;
        if (Math.abs(targetDisp - v.disp) < 0.05) v.disp = targetDisp;
        if (!t.running && v.dl === t.dl && v.ul === t.ul && v.needle === targetNeedle && v.disp === targetDisp) {
          wasRunning = false;
        }
      } else {
        v.dl = t.dl;
        v.ul = t.ul;
        rDl = Math.min(1, v.dl / max);
        rUl = Math.min(1, v.ul / max);
        v.needle = rDl;
        v.disp = v.dl;
        v.cometR = D.rO;
      }

      fgO.setAttribute('stroke-dasharray', (D.arcO * rDl).toFixed(1) + ' ' + D.arcO.toFixed(1));
      fgI.setAttribute('stroke-dasharray', (D.arcI * rUl).toFixed(1) + ' ' + D.arcI.toFixed(1));
      var c = polar(D.cx, D.cy, ang(v.needle), v.cometR);
      comet.setAttribute('cx', c[0].toFixed(1));
      comet.setAttribute('cy', c[1].toFixed(1));
      comet.setAttribute('stroke', ulFocus ? '#2dd4bf' : '#38bdf8');
      comet.setAttribute('opacity', v.needle > 0.008 ? 1 : 0);
      needle.style.transform = 'rotate(' + (ang(v.needle) + 90).toFixed(2) + 'deg)';

      var nLit = v.needle > 0.005 ? Math.round(v.needle * TICKS) : -1;
      if (nLit !== lit || ulFocus !== (lastMode === 'ul')) {
        var col = ulFocus ? 'var(--sc-up)' : 'var(--sc-accent)';
        for (var i = 0; i < ticks.length; i++) {
          var on = i <= nLit;
          ticks[i].setAttribute('stroke', on ? col : 'var(--sc-muted)');
          ticks[i].setAttribute('stroke-opacity', on ? 0.95 : ticks[i]._major ? 0.6 : 0.25);
        }
        lit = nLit;
      }

      valT.textContent = (ulFocus ? (t.hasUl || v.disp > 0.05) : t.hasDl) ? U.speedText(v.disp, t.unit) : '--';
      var mode = ulFocus ? 'ul' : 'dl';
      if (mode !== lastMode) {
        modeT.textContent = ulFocus ? '↑ UPLOAD LIVE' : '↓ DOWNLOAD';
        modeT.setAttribute('fill', ulFocus ? 'var(--sc-up)' : 'var(--sc-accent)');
        node.classList.toggle('ul-phase', ulFocus);
        lastMode = mode;
      }
      var u = t.unit || 'mbps';
      if (max !== lastMax || u !== lastUnit) {
        maxT.textContent = U.scaleLabel(max, u);
        midT.textContent = U.scaleLabel(Math.round(max / 2), u);
        unitT.textContent = U.unitLabel(u);
        lastMax = max;
        lastUnit = u;
      }
      if (self.onFrame) self.onFrame(v, t, now);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /** Smooth area sparkline. `color` is any CSS colour / var(). */
  function spark(values, color, h) {
    var W = 200;
    h = h || 40;
    var node = svg('svg', { viewBox: '0 0 ' + W + ' ' + h, preserveAspectRatio: 'none', class: 'sc-spark' });
    var raw = (values || []).filter(function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; }).slice(-32);
    var has = raw.some(function (v) { return v > 0; });
    var arr = raw.length >= 2 ? raw : raw.length === 1 ? [raw[0], raw[0]] : [0, 0];
    var max = Math.max.apply(null, arr.concat([10]));
    var id = 'scs-' + Math.random().toString(36).slice(2, 8);
    var defs = svg('defs', {});
    var lg = svg('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    stop(lg, '0%', color, has ? 0.32 : 0.05);
    stop(lg, '100%', color, 0);
    defs.appendChild(lg);
    node.appendChild(defs);
    var pts = arr.map(function (v, i) {
      return [i / (arr.length - 1) * W, has ? h - 4 - v / max * (h - 10) : h - 5];
    });
    var line = U.smoothPath(pts);
    node.appendChild(svg('path', { d: line + ' L ' + W + ' ' + h + ' L 0 ' + h + ' Z', fill: 'url(#' + id + ')' }));
    node.appendChild(svg('path', {
      d: line, fill: 'none', stroke: color, 'stroke-width': has ? 2 : 1.2, 'stroke-opacity': has ? 0.95 : 0.3,
      'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': has ? 'none' : '4 4'
    }));
    return node;
  }

  /** Download/upload history chart. Rows are newest-first. */
  function trend(rows, unit) {
    var W = 1000, H = 200, L = 46, R = 16, T = 14, B = 26, pw = W - L - R, ph = H - T - B;
    var div = unit === 'mbs' ? 8 : 1;
    var ord = rows.slice().reverse(), vals = [];
    ord.forEach(function (r) {
      if (typeof r.download === 'number') vals.push(r.download / div);
      if (typeof r.upload === 'number') vals.push(r.upload / div);
    });
    var wrap = U.el('div', { class: 'sc-trend' });
    if (!vals.length) return wrap;
    var max = Math.max.apply(null, vals) * 1.15 || (unit === 'mbs' ? 12.5 : 100);
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'sc-trend-svg' });
    var defs = svg('defs', {});
    [['scd', 'var(--sc-accent)'], ['scu', 'var(--sc-up)']].forEach(function (p) {
      var lg = svg('linearGradient', { id: 'trend-' + p[0], x1: 0, y1: 0, x2: 0, y2: 1 });
      stop(lg, '0%', p[1], 0.28); stop(lg, '100%', p[1], 0);
      defs.appendChild(lg);
    });
    s.appendChild(defs);
    for (var g = 0; g <= 4; g++) {
      var gy = T + ph * (1 - g / 4);
      s.appendChild(svg('line', { x1: L, y1: gy, x2: W - R, y2: gy, stroke: 'var(--sc-border)', 'stroke-dasharray': g ? '4 4' : 'none' }));
      s.appendChild(text({ x: L - 8, y: gy + 3.5, 'text-anchor': 'end', fill: 'var(--sc-muted)', 'font-size': 10.5, 'font-weight': 600 }, U.fmt(max * g / 4, unit === 'mbs' && max < 40 ? 1 : 0)));
    }
    function series(key, color, grad) {
      var a = ord.filter(function (r) { return typeof r[key] === 'number'; });
      if (!a.length) return;
      var pts = a.map(function (r, i) {
        return [a.length === 1 ? L + pw / 2 : L + i / (a.length - 1) * pw, T + ph - (r[key] / div) / max * ph];
      });
      var line = U.smoothPath(pts);
      s.appendChild(svg('path', { d: line + ' L ' + pts[pts.length - 1][0].toFixed(1) + ' ' + (T + ph) + ' L ' + pts[0][0].toFixed(1) + ' ' + (T + ph) + ' Z', fill: 'url(#trend-' + grad + ')' }));
      s.appendChild(svg('path', { d: line, fill: 'none', stroke: color, 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
      s.appendChild(svg('polyline', { points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), fill: 'none', stroke: color, 'stroke-width': 0.1, opacity: 0.01 }));
      pts.forEach(function (p) {
        s.appendChild(svg('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: 3, fill: 'var(--sc-surface-solid)', stroke: color, 'stroke-width': 2 }));
      });
    }
    series('download', 'var(--sc-accent)', 'scd');
    series('upload', 'var(--sc-up)', 'scu');
    s.appendChild(text({ x: L, y: H - 6, fill: 'var(--sc-muted)', 'font-size': 10.5 }, String(ord[0].time || '').slice(-8)));
    s.appendChild(text({ x: W - R, y: H - 6, 'text-anchor': 'end', fill: 'var(--sc-muted)', 'font-size': 10.5 }, String(ord[ord.length - 1].time || '').slice(-8)));
    wrap.appendChild(s);
    if (ord.length > 0) {
      var guide = svg('line', { x1: 0, y1: T, x2: 0, y2: T + ph, stroke: 'var(--sc-muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0 });
      s.appendChild(guide);
      var tip = U.el('div', { class: 'sc-trend-tip', style: { display: 'none' } });
      wrap.appendChild(tip);
      var move = function (ev) {
        var rect = s.getBoundingClientRect();
        if (!rect.width) return;
        var cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left) / rect.width * W;
        var idx = ord.length === 1 ? 0 : Math.max(0, Math.min(ord.length - 1, Math.round((cx - L) / pw * (ord.length - 1))));
        var gx = ord.length === 1 ? L + pw / 2 : L + idx / (ord.length - 1) * pw;
        guide.setAttribute('x1', gx.toFixed(1));
        guide.setAttribute('x2', gx.toFixed(1));
        guide.setAttribute('opacity', '0.7');
        var row = ord[idx], uLbl = U.unitLabel(unit);
        tip.innerHTML = '';
        tip.appendChild(U.el('div', { class: 'sc-tip-t', text: (row.time || '') + ' · ' + (row.region === 'cn' ? '国内' : '国际') + (row.server ? ' · ' + row.server : '') }));
        tip.appendChild(U.el('div', { class: 'sc-tip-v', text: '↓ ' + U.speedText(row.download, unit) + ' ' + uLbl + '   ↑ ' + U.speedText(row.upload, unit) + ' ' + uLbl + (row.ping != null ? '   ⏱ ' + U.fmt(row.ping, 0) + 'ms' : '') }));
        tip.style.display = 'block';
        var px = Math.max(rect.width * 0.14, Math.min(rect.width * 0.86, gx / W * rect.width));
        tip.style.transform = 'translate3d(' + px.toFixed(1) + 'px, 0, 0) translateX(-50%)';
      };
      s.addEventListener('mousemove', move);
      s.addEventListener('touchmove', move, { passive: true });
      s.addEventListener('mouseleave', function () { guide.setAttribute('opacity', '0'); tip.style.display = 'none'; });
    }
    wrap.appendChild(U.el('div', { class: 'sc-trend-legend' }, [
      U.el('span', {}, [U.el('i', { class: 'dot dl' }), '↓ 下载']),
      U.el('span', {}, [U.el('i', { class: 'dot ul' }), '↑ 上传']),
      U.el('span', { class: 'sc-trend-max', text: '峰值 ' + U.fmt(Math.max.apply(null, vals), 1) + ' ' + U.unitLabel(unit) })
    ]));
    return wrap;
  }

  function miniBars(samples) {
    var arr = (samples || []).filter(function (v) { return typeof v === 'number' && v >= 0; }).slice(-8);
    if (arr.length < 2) return null;
    var W = 32, H = 14, max = Math.max.apply(null, arr.concat([40]));
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'sc-mini-bars' });
    var bw = 2.6, gap = (W - arr.length * bw) / Math.max(1, arr.length - 1);
    arr.forEach(function (v, i) {
      var bh = v > 0 ? Math.max(2, Math.min(H, v / max * H)) : 2;
      var cls = v <= 0 ? 'bad' : U.pingGrade(v).cls;
      s.appendChild(svg('rect', {
        x: (i * (bw + gap)).toFixed(1),
        y: (H - bh).toFixed(1),
        width: bw,
        height: bh.toFixed(1),
        rx: 1,
        style: '--sc-bi:' + i,
        class: 'bar ' + cls
      }));
    });
    return s;
  }

  SC.Gauge = Gauge;
  SC.charts = { spark: spark, trend: trend, miniBars: miniBars };
})(typeof window !== 'undefined' ? window : this);
