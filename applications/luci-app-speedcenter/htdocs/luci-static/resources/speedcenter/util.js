/* SpeedCenter / util.js — DOM helpers & pure formatting functions (no state). */
(function (root) {
  'use strict';
  var SC = root.SC = root.SC || {};
  var NS = 'http://www.w3.org/2000/svg';

  function svg(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    });
    (Array.isArray(children) ? children : children != null ? [children] : []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    });
    return n;
  }

  function fmt(v, d) {
    return typeof v === 'number' && isFinite(v) ? v.toFixed(d == null ? 1 : d) : '--';
  }

  function speedText(v, unit) {
    if (typeof v !== 'number' || !isFinite(v)) return '--';
    var n = unit === 'mbs' ? v / 8 : v;
    return fmt(n, n >= 100 ? 1 : 2);
  }

  function unitLabel(unit) { return unit === 'mbs' ? 'MB/s' : 'Mbps'; }

  function scaleLabel(mbps, unit) {
    if (unit !== 'mbs') return String(mbps);
    var n = mbps / 8;
    return n % 1 === 0 ? String(n) : n.toFixed(1);
  }

  function pingGrade(v) {
    if (typeof v !== 'number' || v <= 0) return { text: '待测', cls: 'idle' };
    if (v < 45) return { text: '极速', cls: 'good' };
    if (v < 110) return { text: '流畅', cls: 'ok' };
    if (v < 200) return { text: '一般', cls: 'warn' };
    return { text: '缓慢', cls: 'bad' };
  }

  // Round up to a friendly dial ceiling; 1000 when there is no data yet.
  function dialMax(value) {
    var v = Number(value) || 0;
    if (v <= 0) return 1000;
    var steps = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
    for (var i = 0; i < steps.length; i++) if (v <= steps[i]) return steps[i];
    return Math.ceil(v / 10000) * 10000;
  }

  function csvCell(v) {
    return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  }

  function relTime(ms) {
    if (!ms) return '';
    var s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return s + ' 秒前';
    if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
    return Math.floor(s / 86400) + ' 天前';
  }

  function rowEpoch(r) {
    if (r && typeof r.epoch === 'number') return r.epoch * 1000;
    if (r && r.time) {
      var t = Date.parse(String(r.time).replace(/-/g, '/'));
      return isNaN(t) ? 0 : t;
    }
    return 0;
  }

  function polar(cx, cy, deg, r) {
    var a = deg * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }

  // Catmull-Rom → cubic bezier path through [x,y] points.
  function smoothPath(p) {
    if (!p.length) return '';
    var d = 'M ' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (var i = 0; i < p.length - 1; i++) {
      var p0 = p[i ? i - 1 : 0], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2 < p.length ? i + 2 : i + 1];
      d += ' C ' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ', ' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ', ' +
        p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }

  var toastTimer = 0;
  function toast(msg, isError) {
    var box = document.querySelector('.sc-toast');
    if (!box) {
      box = el('div', { class: 'sc-toast' });
      document.body.appendChild(box);
    }
    var ico = svg('svg', { viewBox: '0 0 16 16', width: 15, height: 15, class: 'sc-toast-ico' });
    ico.appendChild(svg('path', isError
      ? { d: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm0 3.2v4m0 2.5v.3', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }
      : { d: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm-2.6 6.7 1.8 1.8 3.6-3.8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    box.innerHTML = '';
    box.appendChild(ico);
    box.appendChild(el('span', { text: msg }));
    box.appendChild(el('i', { class: 'sc-toast-bar' }));
    box.className = 'sc-toast' + (isError ? ' error' : '');
    void box.offsetWidth;
    box.className = 'sc-toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.className = 'sc-toast' + (isError ? ' error' : ''); }, 3000);
  }

  var SITE_ICONS = [
    [/baidu/i, '#2932e1', 'rgba(41,50,225,.12)', 'M8 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4m4-2a2 2 0 1 1 0-4 2 2 0 0 1 0 4m4 2a2 2 0 1 1 0-4 2 2 0 0 1 0 4m-8 4c0-2 2-3.5 4-3.5s4 1.5 4 3.5v2.5c0 1.1-.9 2-2 2h-4a2 2 0 0 1-2-2V14z'],
    [/qq|tencent/i, '#12b7f5', 'rgba(18,183,245,.13)', 'M12 3c-3.3 0-5.5 2.5-5.5 6 0 1.4-.9 2.7-1.5 4-.4.9.3 1.7 1.2 1.4l1.1-.4c.6 1.5 1.9 2.6 3.5 2.9-.8.5-1.8 1.2-1.8 2 0 .6.8 1.1 3 1.1s3-.5 3-1.1c0-.8-1-1.5-1.8-2 1.6-.3 2.9-1.4 3.5-2.9l1.1.4c.9.3 1.6-.5 1.2-1.4-.6-1.3-1.5-2.6-1.5-4 0-3.5-2.2-6-5.5-6z'],
    [/aliyun|ali/i, '#ff6a00', 'rgba(255,106,0,.13)', 'M6 7h4v2H7v6h3v2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm8 0h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4v-2h3V9h-3V7zm-5 4h6v2H9v-2z'],
    [/taobao/i, '#ff5000', 'rgba(255,80,0,.13)', 'M7 7V6a5 5 0 0 1 10 0v1h2a1 1 0 0 1 1 1v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a1 1 0 0 1 1-1h2zm2 0h6V6a3 3 0 0 0-6 0v1zm3 4v6m-3-3h6'],
    [/bilibili|b站/i, '#fb7299', 'rgba(251,114,153,.14)', 'M8 4l2.5 2.5M16 4l-2.5 2.5M6 7h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3zm3 5v2m6-2v2'],
    [/163|netease|网易/i, '#d43c33', 'rgba(212,60,51,.13)', 'M12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6V4zm0 4a4 4 0 1 0 4 4h-2a2 2 0 1 1-2-2V8z'],
    [/google/i, '#4285f4', 'rgba(66,133,244,.13)', 'M20.5 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h4.8c-.2 1.1-.8 2-1.8 2.6v2.2h2.9c1.7-1.6 2.6-3.9 2.6-6.5zM12 21c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.9.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H3.9v2.3C5.4 19 8.5 21 12 21zM6.9 13.7c-.2-.5-.3-1.1-.3-1.7s.1-1.2.3-1.7V8H3.9C3.3 9.2 3 10.6 3 12s.3 2.8.9 4l3-2.3zM12 6.5c1.3 0 2.5.5 3.4 1.3l2.6-2.6C16.5 3.8 14.4 3 12 3 8.5 3 5.4 5 3.9 8l3 2.3C7.6 8.1 9.6 6.5 12 6.5z'],
    [/youtube/i, '#ff0033', 'rgba(255,0,51,.12)', 'M21 8.5a2.8 2.8 0 0 0-2-2C17.2 6 12 6 12 6s-5.2 0-7 .5a2.8 2.8 0 0 0-2 2C2.5 10.3 2.5 12 2.5 12s0 1.7.5 3.5a2.8 2.8 0 0 0 2 2c1.8.5 7 .5 7 .5s5.2 0 7-.5a2.8 2.8 0 0 0 2-2c.5-1.8.5-3.5.5-3.5s0-1.7-.5-3.5zM10 14.8V9.2l4.8 2.8-4.8 2.8z'],
    [/github/i, '#6e7681', 'rgba(110,118,129,.15)', 'M12 3a9 9 0 0 0-2.85 17.54c.45.08.62-.2.62-.43v-1.5c-2.5.54-3.03-1.2-3.03-1.2-.41-1.04-1-1.32-1-1.32-.82-.56.06-.55.06-.55.9.06 1.38.93 1.38.93.8 1.38 2.1.98 2.62.75.08-.58.31-.98.57-1.2-2-.23-4.1-1-4.1-4.44 0-.98.35-1.78.93-2.4-.1-.23-.4-1.15.09-2.4 0 0 .76-.24 2.48.92a8.6 8.6 0 0 1 4.5 0c1.72-1.16 2.48-.92 2.48-.92.49 1.25.19 2.17.1 2.4.57.62.92 1.42.92 2.4 0 3.45-2.1 4.21-4.11 4.44.32.28.61.82.61 1.66v2.46c0 .24.16.52.62.43A9 9 0 0 0 12 3z'],
    [/cloudflare/i, '#f38020', 'rgba(243,128,32,.14)', 'M17.5 17H7a3.5 3.5 0 0 1-.4-6.98A5 5 0 0 1 16.3 9a3.5 3.5 0 0 1 1.2 8z'],
    [/openai|chatgpt/i, '#10a37f', 'rgba(16,163,127,.14)', 'M12 3l2.4 4.2L19 8.5l-2.3 4.2L19 17l-4.6 1.3L12 21l-2.4-2.7L5 17l2.3-4.3L5 8.5l4.6-1.3L12 3zm0 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z'],
    [/apple/i, '#64748b', 'rgba(100,116,139,.14)', 'M16.4 12.8c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.7 0-1.7-.7-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.3 1 8.3.7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7 1.3 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.8-2.2-3.3zM14.3 6.5c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z'],
    [/steam/i, '#1b2838', 'rgba(27,40,56,.14)', 'M12 3a9 9 0 0 0-8.8 7l4.7 1.9a2.5 2.5 0 0 1 1.4-.4l2.2-3.2a3.3 3.3 0 1 1 3.3 3.3h-.1l-3.1 2.2a2.5 2.5 0 0 1-4.8 1L3.3 13.4A9 9 0 1 0 12 3z'],
    [/netflix/i, '#e50914', 'rgba(229,9,20,.13)', 'M7 4h3l4 9.5V4h3v16h-3l-4-9.5V20H7V4z'],
    [/discord/i, '#5865f2', 'rgba(88,101,242,.13)', 'M18.5 6.5A13 13 0 0 0 15 5.4l-.4.8a11.5 11.5 0 0 0-5.2 0L9 5.4A13 13 0 0 0 5.5 6.5C3.4 9.7 2.8 12.8 3.1 15.9a13.5 13.5 0 0 0 4 2l.8-1.3c-.6-.2-1.1-.5-1.6-.8l.4-.3a9.5 9.5 0 0 0 10.6 0l.4.3c-.5.3-1 .6-1.6.8l.8 1.3a13.5 13.5 0 0 0 4-2c.3-3.5-.6-6.6-2.4-9.4zM9.2 14c-.8 0-1.4-.7-1.4-1.5S8.4 11 9.2 11s1.4.7 1.4 1.5S10 14 9.2 14zm5.6 0c-.8 0-1.4-.7-1.4-1.5s.6-1.5 1.4-1.5 1.4.7 1.4 1.5-.6 1.5-1.4 1.5z'],
    [/twitter|x\.com/i, '#111827', 'rgba(17,24,39,.12)', 'M4 4h3.5l4.2 5.9L16.8 4H19l-6.1 7L20 20h-3.5l-4.5-6.3L6.4 20H4.2l6.4-7.4L4 4z'],
    [/jd\.com|京东/i, '#e1251b', 'rgba(225,37,27,.13)', 'M6 5h12l-1.2 12.5a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 5zm4.5 4.5a1.5 1.5 0 1 0 3 0'],
    [/zhihu|知乎/i, '#0066ff', 'rgba(0,102,255,.12)', 'M5 6h5v12H5V6zm9 0h5v8l-2.5 2-2.5-2V6z'],
    [/douyin|抖音/i, '#111827', 'rgba(17,24,39,.12)', 'M14 4v10.2a3.2 3.2 0 1 1-2.5-3.1V8.5a5.8 5.8 0 1 0 5 5.7V8.7a6.5 6.5 0 0 0 3.5 1.1V7.2A4 4 0 0 1 16.5 4H14z']
  ];

  function siteIcon(name, host, key) {
    var hay = (name || '') + ' ' + (host || ''), hit = null;
    for (var i = 0; i < SITE_ICONS.length; i++) if (SITE_ICONS[i][0].test(hay)) { hit = SITE_ICONS[i]; break; }
    var color = hit ? hit[1] : (key === 'global' ? 'var(--sc-good)' : 'var(--sc-accent)');
    var bg = hit ? hit[2] : (key === 'global' ? 'var(--sc-good-soft)' : 'var(--sc-accent-soft)');
    var box = el('div', { class: 'sc-avatar ' + key, style: { background: bg, color: color } });
    if (hit) {
      var s = svg('svg', { viewBox: '0 0 24 24', width: 20, height: 20 });
      var isStroke = /taobao|bilibili|b站|jd\.com|京东/i.test(hay);
      s.appendChild(svg('path', isStroke
        ? { d: hit[3], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.85, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
        : { d: hit[3], fill: 'currentColor' }));
      box.appendChild(s);
    } else {
      var ch = (name || host || '?').replace(/^www\./i, '').trim().slice(0, 1).toUpperCase();
      var hash = 0;
      for (var j = 0; j < hay.length; j++) hash = (hash * 31 + hay.charCodeAt(j)) & 0x7fffffff;
      var hue = hash % 360;
      box.style.background = 'hsla(' + hue + ', 75%, 52%, 0.14)';
      box.style.color = 'hsl(' + hue + ', 72%, 46%)';
      box.appendChild(el('span', { class: 'sc-avatar-ch', text: ch || '?' }));
    }
    return box;
  }

  function brandIcon(size) {
    var sz = size || 38;
    var s = svg('svg', { viewBox: '0 0 40 40', width: sz, height: sz, class: 'sc-brand-svg' });
    var defs = svg('defs', {});
    var g = svg('linearGradient', { id: 'sc-brand-grad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    g.appendChild(svg('stop', { offset: '0%', 'stop-color': '#0f172a' }));
    g.appendChild(svg('stop', { offset: '100%', 'stop-color': '#1e293b' }));
    var arc = svg('linearGradient', { id: 'sc-brand-arc', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
    arc.appendChild(svg('stop', { offset: '0%', 'stop-color': '#3b82f6' }));
    arc.appendChild(svg('stop', { offset: '100%', 'stop-color': '#38bdf8' }));
    defs.appendChild(g); defs.appendChild(arc);
    s.appendChild(defs);
    s.appendChild(svg('rect', { x: 1, y: 1, width: 38, height: 38, rx: 11, fill: 'url(#sc-brand-grad)' }));
    s.appendChild(svg('rect', { x: 1.5, y: 1.5, width: 37, height: 37, rx: 10.5, fill: 'none', stroke: 'rgba(255,255,255,0.12)', 'stroke-width': 1 }));
    s.appendChild(svg('path', { d: 'M10 26.5 A12 12 0 1 1 30 26.5', fill: 'none', stroke: 'rgba(255,255,255,0.14)', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    s.appendChild(svg('path', { d: 'M10 26.5 A12 12 0 0 1 29.6 15.2', fill: 'none', stroke: 'url(#sc-brand-arc)', 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
    s.appendChild(svg('path', { d: 'M20 22.5 L27.2 14.8', stroke: '#f8fafc', 'stroke-width': 2.1, 'stroke-linecap': 'round' }));
    s.appendChild(svg('circle', { cx: 20, cy: 22.5, r: 2.6, fill: '#38bdf8' }));
    s.appendChild(svg('circle', { cx: 20, cy: 22.5, r: 1.1, fill: '#0f172a' }));
    return s;
  }

  var UI_ICONS = {
    overview: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm0-8l3.5-3.5',
    history: 'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4 0v4l2.5 1.5',
    settings: 'M4 7h10m4 0h2M14 5v4M4 12h4m4 0h8M8 10v4M4 17h12m4 0h0M16 15v4',
    play: 'M7 5.5l12 6.5-12 6.5V5.5z',
    stop: 'M7 7h10v10H7z',
    radar: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5m-5-1.5v.01M12 12l5.5-5.5',
    download: 'M12 4v11m0 0l-4-4m4 4l4-4M5 19h14',
    upload: 'M12 15V4m0 0l-4 4m4-4l4 4M5 19h14',
    ping: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm0-12v4l2.8 1.8',
    jitter: 'M3 12h3.5l2.5-6 4 12 2.8-8.5 2.2 2.5H21',
    loss: 'M12 9v4m0 3.5h.01M10.3 4.2L2.2 18a1.9 1.9 0 0 0 1.6 2.9h16.4a1.9 1.9 0 0 0 1.6-2.9L13.7 4.2a1.9 1.9 0 0 0-3.4 0z',
    export: 'M12 3v11m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
    trash: 'M4 6h16M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6m2 0v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6h10z',
    save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',
    copy: 'M9 9h10v10H9V9zm-4 5H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1',
    check: 'M5 12.5l4.2 4.2L19 7',
    direct: 'M4 12h16m-4-4l4 4-4 4',
    globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-9 10h18M12 2a14.5 14.5 0 0 1 0 20 14.5 14.5 0 0 1 0-20z',
    update: 'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8m0-5v5h5m-5 4a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16m0 5v-5h-5',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    trophy: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6m12 5h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16m-10-7.34V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22m7-7.34V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2z',
    server: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5zm0 10a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4zm4-8h.01M8 17h.01',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-14v4l3 2',
    plus: 'M12 5v14M5 12h14',
    github: 'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2'
  };

  function githubIcon(size) {
    var sz = size || 18;
    var s = svg('svg', { viewBox: '0 0 24 24', width: sz, height: sz, class: 'sc-gh-svg', fill: 'currentColor' });
    s.appendChild(svg('path', { d: 'M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z' }));
    return s;
  }

  function icon(name, size) {
    var d = UI_ICONS[name];
    if (!d) return null;
    var s = svg('svg', { viewBox: '0 0 24 24', width: size || 14, height: size || 14, class: 'sc-ico', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    s.appendChild(svg('path', { d: d }));
    return s;
  }

  function copyText(text, label, onSuccess) {
    if (!text) return;
    function ok() {
      toast('已复制' + (label || '') + '：' + text);
      if (typeof onSuccess === 'function') onSuccess();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else fallback();
    function fallback() {
      var ta = el('textarea', { style: { position: 'fixed', left: '-9999px', opacity: '0' } });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  function tweenNum(node, target, decimals) {
    if (!node) return;
    if (typeof target !== 'number' || !isFinite(target)) {
      if (node._scRaf) { cancelAnimationFrame(node._scRaf); node._scRaf = 0; }
      node._scVal = null;
      node.textContent = '--';
      return;
    }
    var from = typeof node._scVal === 'number' ? node._scVal : target;
    node._scVal = target;
    if (Math.abs(target - from) < 0.05 || (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      node.textContent = fmt(target, decimals);
      return;
    }
    if (node._scRaf) cancelAnimationFrame(node._scRaf);
    var t0 = performance.now(), dur = 240;
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var ease = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (target - from) * ease, decimals);
      if (p < 1) node._scRaf = requestAnimationFrame(step);
      else node._scRaf = 0;
    }
    node._scRaf = requestAnimationFrame(step);
  }

  SC.util = {
    svg: svg, el: el, fmt: fmt, speedText: speedText, unitLabel: unitLabel, scaleLabel: scaleLabel,
    pingGrade: pingGrade, dialMax: dialMax, csvCell: csvCell, relTime: relTime, rowEpoch: rowEpoch,
    polar: polar, smoothPath: smoothPath, toast: toast, siteIcon: siteIcon, brandIcon: brandIcon,
    icon: icon, githubIcon: githubIcon, copyText: copyText, tweenNum: tweenNum
  };
})(typeof window !== 'undefined' ? window : this);
