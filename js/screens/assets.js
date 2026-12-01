/* ==========================================================================
   Screen — Assets
   #/assets                 list of pump sets (health, prediction, upkeep)
   #/assets/P-104           asset detail
   #/assets/P-104/starter   asset detail with a component opened
   Detail: overall + electrical-device health with forecasts, components →
   sub-components, 15-minute device readings, maintenance history.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, D = B.data, A = B.assets, I = B.insights, esc = U.esc;
  B.screens = B.screens || {};

  var PER_PAGE = 8;

  /* ======================= Shared bits ======================= */
  function bandKey(score) { var k = sel.band(score).key; return k === 'watch' ? 'medium' : k === 'critical' ? 'high' : k; }
  function healthBar(score) {
    return '<div class="risk"><div class="risk-bar"><span class="' + bandKey(score) + '" style="width:' + score + '%"></span></div><b>' + score + '</b></div>';
  }
  function daysAgo(d) {
    var n = U.daysBetween(d, U.TODAY);
    return n === 0 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? n + ' days ago' : Math.round(n / 30.44) + ' months ago';
  }
  /* SVG sparkline: history solid, forecast dashed */
  function sparkHF(hist, fc, w, h) {
    w = w || 120; h = h || 32;
    var all = hist.concat(fc), min = Math.min.apply(null, all.concat([0])), max = 100, n = all.length;
    var pt = function (v, i) { return (i / (n - 1) * w).toFixed(1) + ' ' + (h - 2 - ((v - min) / (max - min || 1)) * (h - 4)).toFixed(1); };
    var a = hist.map(function (v, i) { return (i ? 'L' : 'M') + pt(v, i); }).join('');
    var b = fc.map(function (v, i) { return (i ? 'L' : 'M') + pt(v, hist.length - 1 + i); }).join('');
    return '<svg class="spark-hf" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + a + '" fill="none" stroke="var(--chart-1)" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="' + b + '" fill="none" stroke="var(--chart-1)" stroke-width="1.8" stroke-dasharray="3 3"/></svg>';
  }
  function sparkLine(vals, w, h, stepped) {
    w = w || 140; h = h || 30;
    var v = vals.filter(function (x) { return x !== null; });
    if (v.length < 2) return '<svg class="rc-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"></svg>';
    var min = Math.min.apply(null, v), max = Math.max.apply(null, v), n = vals.length, d = '', pen = false;
    vals.forEach(function (x, i) {
      if (x === null) { pen = false; return; }
      var X = (i / (n - 1) * w).toFixed(1), Y = (h - 2 - ((x - min) / (max - min || 1)) * (h - 4)).toFixed(1);
      if (stepped && pen) { d += 'H' + X + 'V' + Y; } else { d += (pen ? 'L' : 'M') + X + ' ' + Y; }
      pen = true;
    });
    return '<svg class="rc-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="var(--chart-1)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  }

  /* ======================= LIST ======================= */
  function listRows(pumps) {
    return pumps.map(function (p) {
      var a = A.get(p.id);
      return { p: p, a: a, health: p.health, in30: a.prediction ? a.prediction.in30 : null, last: a.maintenance.lastService, jobs: a.maintenance.total };
    });
  }
  function sortRows(rows, key, dir) {
    var m = dir === 'asc' ? 1 : -1;
    return rows.sort(function (x, y) {
      if (x.p.isNew !== y.p.isNew) return x.p.isNew ? 1 : -1;
      var a, b;
      if (key === 'pump') { a = x.p.id; b = y.p.id; }
      else if (key === 'in30') { a = x.in30; b = y.in30; }
      else if (key === 'last') { a = x.last ? x.last.getTime() : 0; b = y.last ? y.last.getTime() : 0; }
      else if (key === 'jobs') { a = x.jobs; b = y.jobs; }
      else { a = x.health; b = y.health; }
      return a < b ? -m : a > b ? m : x.p.id < y.p.id ? -1 : 1;
    });
  }

  function renderList() {
    var st = S.get(), as = st.assets, bch = st.role === 'bch';
    var pumps = sel.visiblePumps();
    var head = '<div class="page-head"><div><h1>Assets</h1><p>Every pump set with its health, predicted health and maintenance record. Click an asset for its components and device readings.</p></div></div>';
    if (!pumps.length) return head + C.filterBar(0) + '<div class="card">' + C.noMatches() + '</div>';

    var counts = { critical: 0, watch: 0, good: 0, none: 0 };
    pumps.forEach(function (p) { counts[sel.band(p.health).key]++; });
    var rows = listRows(pumps).filter(function (r) { return !as.band || sel.band(r.p.health).key === as.band; });
    rows = sortRows(rows, as.sort, as.dir);
    var pg = C.paginate(rows, as.page, PER_PAGE);

    function chip(k, l, n) { return '<button class="chip" data-aband="' + k + '" aria-pressed="' + (as.band === k) + '">' + (k && k !== 'none' ? C.icon(k === 'good' ? 'good' : k === 'watch' ? 'medium' : 'high') : '') + l + ' <span class="n">' + n + '</span></button>'; }
    var cols = [['pump', 'Asset'], bch ? ['', 'Vendor'] : null, ['', 'Status'], ['health', 'Health now'], ['in30', 'In 30 days'], ['', 'Needs attention'], ['last', 'Last serviced'], ['jobs', 'Maintenance done'], ['', 'Remaining life']].filter(Boolean);
    var thead = '<thead><tr>' + cols.map(function (c) {
      if (!c[0]) return '<th scope="col">' + c[1] + '</th>';
      var active = as.sort === c[0];
      return '<th scope="col" aria-sort="' + (active ? (as.dir === 'asc' ? 'ascending' : 'descending') : 'none') + '"><button class="sort-btn" data-asort="' + c[0] + '">' + c[1] + C.icon(active ? (as.dir === 'asc' ? 'sortAsc' : 'sortDesc') : 'sort') + '</button></th>';
    }).join('') + '<th scope="col"><span class="sr-only">Open</span></th></tr></thead>';

    var body = pg.items.map(function (r) {
      var p = r.p, a = r.a, m = a.maintenance;
      var common = '<td><span class="pid">' + p.id + '</span><span class="sub">' + esc(p.model) + ' · ' + esc(p.district) + '</span></td>' +
        (bch ? '<td class="nw">' + esc(p.vendorName) + '</td>' : '') + '<td>' + C.statusTag(p.status) + '</td>';
      if (p.isNew) {
        return '<tr class="click" data-href="#/assets/' + p.id + '" tabindex="0">' + common +
          '<td colspan="2">' + C.bandBadge(null) + '</td><td class="muted">' + U.DASH + '</td>' +
          '<td>' + esc(m.lastServiceLabel) + '<span class="sub">Commissioned ' + U.fmtDateShort(p.installDate) + '</span></td>' +
          '<td>0 jobs</td><td class="muted">' + U.DASH + '</td><td class="r">' + C.icon('chevron') + '</td></tr>';
      }
      var att = a.attention.slice().sort(function (x, y) { return x.health - y.health; });
      var attHtml = att.length ? att.slice(0, 2).map(function (c) { return '<span class="badge ' + sel.band(c.health).key + '">' + esc(c.name) + '</span>'; }).join(' ') + (att.length > 2 ? ' <span class="muted">+' + (att.length - 2) + '</span>' : '') : '<span class="muted">None</span>';
      var d30 = a.prediction.in30 - p.health;
      return '<tr class="click" data-href="#/assets/' + p.id + '" tabindex="0">' + common +
        '<td><div class="row nw" style="gap:10px;flex-wrap:nowrap">' + healthBar(p.health) + C.bandBadge(p.health) + '</div></td>' +
        '<td class="nw"><strong class="num">' + a.prediction.in30 + '</strong> ' + C.trend(d30 === 0 ? 0 : U.pctChange(a.prediction.in30, p.health), 'up', '<span class="sr-only"> vs now</span>') + '</td>' +
        '<td>' + attHtml + '</td>' +
        '<td class="nw">' + esc(m.lastServiceLabel) + (m.lastService ? '<span class="sub">' + daysAgo(m.lastService) + '</span>' : '') + '</td>' +
        '<td class="nw"><strong class="num">' + m.total + '</strong> ' + U.plural(m.total, 'job') + '<span class="sub">' + m.last12 + ' in the last 12 months</span></td>' +
        '<td class="nw">' + p.rul.label + '</td>' +
        '<td class="r">' + C.icon('chevron') + '</td></tr>';
    }).join('');

    return head + C.filterBar(pumps.length) +
      '<section class="card" id="as-card" data-pager-anchor="as-card" aria-labelledby="as-h">' +
        '<div class="card-h"><div><h2 id="as-h">All assets</h2><p>Lowest health first · predicted health assumes nothing is repaired</p></div>' +
        '<div class="chips" role="group" aria-label="Filter by health band">' + chip('', 'All', pumps.length) + chip('critical', 'Critical', counts.critical) + chip('watch', 'Watch', counts.watch) + chip('good', 'Good', counts.good) + chip('none', 'Collecting data', counts.none) + '</div></div>' +
        (rows.length ? '<div class="table-wrap"><table class="table">' + thead + '<tbody>' + body + '</tbody></table></div>' + C.pager('assets', pg, 'assets')
          : C.empty({ icon: 'good', title: 'No assets in this band' })) +
      '</section>';
  }

  function mountList(root) {
    var as = S.get().assets;
    root.querySelectorAll('[data-aband]').forEach(function (b) {
      b.addEventListener('click', function () { S.set({ assets: { band: b.getAttribute('data-aband'), page: 1 } }); });
    });
    root.querySelectorAll('[data-asort]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-asort');
        var dir = as.sort === k ? (as.dir === 'asc' ? 'desc' : 'asc') : (k === 'jobs' || k === 'last' ? 'desc' : 'asc');
        S.set({ assets: { sort: k, dir: dir, page: 1 } });
      });
    });
  }

  /* ======================= DETAIL ======================= */
  var READINGS = [
    { key: 'voltage', label: 'Voltage', keys: ['vL1', 'vL2', 'vL3'], names: ['L1', 'L2', 'L3'], unit: 'V', dp: 0, range: function () { return { min: 390, max: 440 }; } },
    { key: 'current', label: 'Current', keys: ['iL1', 'iL2', 'iL3'], names: ['L1', 'L2', 'L3'], unit: 'A', dp: 1, range: function (p) { return { max: p.ratedA }; } },
    { key: 'pf', label: 'Power factor', keys: ['pf'], unit: '', dp: 2, range: function () { return { min: 0.85 }; } },
    { key: 'kw', label: 'Power', keys: ['kw'], unit: 'kW', dp: 1, range: function (p) { return { max: U.round(p.ratedKw * 1.05, 1) }; } },
    { key: 'hz', label: 'Frequency', keys: ['hz'], unit: 'Hz', dp: 2, range: function () { return { min: 49.5, max: 50.5 }; } },
    { key: 'energy', label: 'Energy', keys: ['energy'], unit: 'kWh', dp: 1, range: function () { return {}; } },
    { key: 'temp', label: 'Motor temperature rise', keys: ['temp'], unit: '°C', dp: 0, range: function () { return { max: 40 }; } },
    { key: 'flow', label: 'Flow', keys: ['flow'], unit: 'm³/h', dp: 1, range: function () { return {}; } },
    { key: 'signal', label: 'Signal strength', keys: ['signal'], unit: '%', dp: 0, range: function () { return { min: 40 }; } },
    { key: 'run', label: 'Run status', keys: ['run'], unit: '', dp: 0, range: function () { return {}; } }
  ];
  var RBY = {};
  READINGS.forEach(function (r) { RBY[r.key] = r; });

  function rangeText(r) {
    if (r.min !== undefined && r.max !== undefined) return 'Normal ' + r.min + '–' + r.max;
    if (r.min !== undefined) return 'Normal ' + r.min + ' or more';
    if (r.max !== undefined) return 'Normal up to ' + r.max;
    return '';
  }
  function flagFor(v, r) {
    if (v === null || v === undefined) return { key: 'none', text: 'No reading' };
    if (r.min !== undefined && v < r.min) return { key: 'bad', text: 'Below normal' };
    if (r.max !== undefined && v > r.max) return { key: 'bad', text: 'Above normal' };
    return { key: 'ok', text: 'Normal' };
  }

  function readingCard(p, R, def, li, selected) {
    var sl = R.slots, i = li, r = def.range(p);
    var from = Math.max(0, i - 95);
    var on = sl.run[i] === 1;
    var valueHtml, flag, spark, sub = '';
    if (def.key === 'run') {
      var j = i; while (j > 0 && sl.run[j - 1] === sl.run[i]) j--;
      valueHtml = on ? 'Running' : 'Stopped';
      sub = (on ? 'Running' : 'Stopped') + ' since ' + U.fmtTime(sl.time[j]);
      flag = { key: 'info', text: on ? 'On' : 'Off' };
      spark = sparkLine(sl.run.slice(from, i + 1), 140, 30, true);
    } else if (def.key === 'energy') {
      var dayStart = i - (i % 96);
      var today = U.sum(sl.energy.slice(dayStart, i + 1)) || 0;
      var usual = U.mean(p.kwh.slice(-29, -1).filter(function (x) { return x !== null && x > 0; }));
      valueHtml = U.fmtNum(today, 0) + '<small>kWh today</small>';
      var ch = usual ? U.pctChange(today, usual) : null;
      flag = ch !== null && ch > 20 ? { key: 'bad', text: U.fmtSigned(ch, 0) + ' vs usual' } : { key: 'ok', text: 'Usual: ' + U.fmtNum(usual, 0) + ' kWh/day' };
      spark = sparkLine(sl.energy.slice(from, i + 1));
    } else if (def.keys.length === 3) {
      var vals = def.keys.map(function (k) { return sl[k][i]; });
      valueHtml = '<span class="rc-phases">' + vals.map(function (v, n) { return '<span><em>' + def.names[n] + '</em>' + U.fmtNum(v, def.dp) + '</span>'; }).join('') + '</span>';
      if (def.key === 'current' && !on) flag = { key: 'info', text: 'Pump stopped' };
      else {
        var fl = vals.map(function (v) { return flagFor(v, r); });
        flag = fl.filter(function (f) { return f.key === 'bad'; })[0] || fl[0];
        if (flag.key === 'bad') flag = { key: 'bad', text: def.names[fl.indexOf(flag)] + ' ' + flag.text.toLowerCase() };
      }
      spark = sparkLine(sl[def.keys[def.keys.length - 1]].slice(from, i + 1));
    } else {
      var k = def.keys[0], v = sl[k][i];
      if ((def.key === 'pf') && v === null) { var L = A.latest(sl.pf.slice(0, i + 1)); v = L.value; sub = 'While running'; }
      valueHtml = (v === null ? U.DASH : U.fmtNum(v, def.dp)) + (def.unit ? '<small>' + def.unit + '</small>' : '');
      flag = (def.key === 'kw' || def.key === 'flow') && !on ? { key: 'info', text: 'Pump stopped' } : flagFor(v, r);
      if (def.key === 'flow' && on) flag = { key: 'ok', text: 'Running' };
      spark = sparkLine(sl[k].slice(from, i + 1));
    }
    var fIcon = flag.key === 'bad' ? C.icon('medium') : flag.key === 'ok' ? C.icon('good') : C.icon('info');
    return '<button class="reading-card' + (selected ? ' sel' : '') + '" data-reading="' + def.key + '" aria-pressed="' + selected + '">' +
      '<span class="rc-label">' + def.label + (def.unit && def.keys.length === 3 ? ' <span class="muted">(' + def.unit + ')</span>' : '') + '</span>' +
      '<span class="rc-value">' + valueHtml + '</span>' +
      '<span class="rc-flag ' + flag.key + '">' + fIcon + flag.text + '</span>' +
      (sub ? '<span class="rc-sub">' + sub + '</span>' : '<span class="rc-sub">' + (rangeText(r) ? rangeText(r) + (def.unit ? ' ' + def.unit : '') : '&nbsp;') + '</span>') +
      spark +
    '</button>';
  }

  function headerCards(p, a) {
    var pr = a.prediction, el = pr.electrical;
    var left = '<section class="card" aria-labelledby="oh-h"><div class="card-h"><div><h2 id="oh-h">Overall health</h2><p>All four components combined</p></div>' + C.bandBadge(p.health) + '</div>' +
      '<div class="card-b stack-sm"><div class="gauge-wrap">' + C.gauge(p.health) + '</div>' +
      '<div class="pred-row">' +
        '<div><span>Now</span><strong>' + p.health + '</strong></div>' +
        '<div><span>In 30 days</span><strong>' + pr.in30Range[0] + '–' + pr.in30Range[1] + '</strong></div>' +
        '<div><span>In 90 days</span><strong>' + pr.in90Range[0] + '–' + pr.in90Range[1] + '</strong></div>' +
      '</div>' +
      '<div class="rul"><div><div class="muted" style="font-size:12px;font-weight:600">Remaining useful life</div><div class="v">' + p.rul.label + '</div></div><span class="badge outline">' + C.icon('info') + 'Indicative</span></div>' +
      '</div></section>';
    var right = '<section class="card" aria-labelledby="el-h"><div class="card-h"><div><h2 id="el-h">Electrical device health</h2><p>Motor, starter / controller and IoT unit</p></div>' +
      '<div class="legend"><span><i class="line" style="background:var(--chart-1)"></i>Last 30 days</span><span><i class="dash" style="border-color:var(--chart-1)"></i>Predicted</span><span><i style="background:var(--chart-band)"></i>Likely range</span></div></div>' +
      '<div class="card-b stack-sm">' +
        '<div class="pred-row">' +
          '<div><span>Now</span><strong>' + el.now + '</strong>' + C.bandBadge(el.now) + '</div>' +
          '<div><span>In 30 days</span><strong>' + el.in30Range[0] + '–' + el.in30Range[1] + '</strong></div>' +
          '<div><span>In 90 days</span><strong>' + el.in90Range[0] + '–' + el.in90Range[1] + '</strong></div>' +
        '</div>' +
        '<div class="chart-box sm" id="el-chart" role="img" aria-label="Electrical device health, last 30 days and predicted 90 days"></div>' +
        '<p class="outlook">' + C.icon(el.weakest.health < 40 ? 'high' : el.weakest.health < 70 ? 'medium' : 'good') + '<span><strong>Weakest part: ' + esc(el.weakest.name) + ' (' + el.weakest.health + ').</strong> ' + esc(el.outlook) + '</span></p>' +
      '</div></section>';
    return '<div class="grid grid-1-1 start">' + left + right + '</div>';
  }

  function componentsCard(p, a, openKey) {
    var rows = a.components.map(function (c) {
      var open = c.key === openKey;
      var insights = sel.openInsights([p]).filter(function (i) { return I.componentFor[i.id] === c.key; });
      var body = open ? '<div class="comp-body" id="cb-' + c.key + '">' +
        '<p class="outlook">' + C.icon(c.health < 40 ? 'high' : c.health < 70 ? 'medium' : 'good') + '<span>' + esc(c.outlook) + '</span></p>' +
        '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Sub-component</th><th scope="col">Health</th><th scope="col">Likely issue</th><th scope="col">Judged from</th><th scope="col">Last replaced</th><th scope="col">Remaining life</th></tr></thead><tbody>' +
        c.subs.map(function (s) {
          return '<tr><td><strong>' + esc(s.name) + '</strong></td>' +
            '<td><div class="row nw" style="gap:10px">' + healthBar(s.health) + C.bandBadge(s.health) + '</div></td>' +
            '<td>' + (s.health >= 70 ? '<span class="muted">' + esc(s.issue) + '</span>' : esc(s.issue)) + '</td>' +
            '<td class="muted">' + esc(s.from.join(', ')) + '</td>' +
            '<td class="nw">' + esc(s.lastReplacedLabel) + '</td>' +
            '<td class="nw">' + s.life + ' <span class="badge outline">Indicative</span></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (insights.length ? '<div class="comp-insights"><h3>Related insights</h3><div class="insight-list">' + insights.map(C.insightCard).join('') + '</div></div>' : '') +
      '</div>' : '';
      return '<div class="comp' + (open ? ' open' : '') + '">' +
        '<button class="comp-row" data-comp="' + c.key + '" aria-expanded="' + open + '" aria-controls="cb-' + c.key + '">' +
          '<span class="comp-icon">' + C.icon(c.icon) + '</span>' +
          '<span class="comp-name"><strong>' + esc(c.name) + '</strong>' + (c.electrical ? '<span class="badge accent">Electrical</span>' : '') +
            '<span class="sub">' + c.subs.length + ' sub-components' + (insights.length ? ' · ' + insights.length + ' open ' + U.plural(insights.length, 'insight') : '') + '</span></span>' +
          '<span class="comp-health">' + healthBar(c.health) + C.bandBadge(c.health) + '</span>' +
          '<span class="comp-spark">' + sparkHF(c.series.hist, c.series.fc.slice(0, 30)) + '<span class="sub">In 30 days ≈ ' + c.in30 + '</span></span>' +
          '<span class="comp-chev">' + C.icon('chevron') + '</span>' +
        '</button>' + body + '</div>';
    }).join('');
    return '<section class="card" aria-labelledby="cp-h"><div class="card-h"><div><h2 id="cp-h">Components</h2><p>Click a component to see its sub-components. Scores combine into the overall health above.</p></div></div>' +
      '<div class="comp-list">' + rows + '</div></section>';
  }

  function readingsCard(p) {
    var st = S.get().asset;
    var R = A.readings(p);
    var li = A.latest(R.slots.vL1).index;
    if (li < 0) return '<section class="card"><div class="card-h"><h2>Device readings</h2></div>' + C.empty({ icon: 'cloudOff', title: 'No readings yet' }) + '</section>';
    var offline = p.status === 'Offline';
    var selKey = RBY[st.reading] ? st.reading : 'voltage';
    var def = RBY[selKey];
    var live = st.range === 'live';
    function rng(k, l) { return '<button data-range="' + k + '" aria-pressed="' + (st.range === k) + '">' + l + '</button>'; }
    return '<section class="card" aria-labelledby="rd-h"><div class="card-h"><div><h2 id="rd-h">Device readings</h2><p>Reported every 15 minutes · last reading ' + U.fmtDate(R.slots.time[li]) + ', ' + U.fmtTime(R.slots.time[li]) + (offline ? ' · <strong style="color:var(--high-text)">device offline since then</strong>' : '') + '</p></div></div>' +
      '<div class="card-b stack">' +
        '<div class="reading-grid">' + READINGS.map(function (d) { return readingCard(p, R, d, li, d.key === selKey); }).join('') + '</div>' +
        '<div class="reading-chart"><div class="row" style="justify-content:space-between;gap:12px;margin-bottom:12px">' +
          '<div><h3 class="row" style="gap:10px">' + def.label + (def.unit ? ' (' + def.unit + ')' : '') + (live && !offline ? '<span class="live-badge"><span class="live-dot"></span>Live</span>' : '') + '</h3><p class="muted" style="font-size:12px">' + (live ? 'One reading every second · last 60 seconds' : st.range === '30d' ? 'Daily values, last 30 days' : st.range === '7d' ? 'Every 15 minutes, last 7 days' : 'Every 15 minutes, last 24 hours') + (function (r) { return r.min !== undefined && r.max !== undefined ? ' · shaded area = normal range' : r.min !== undefined || r.max !== undefined ? ' · dashed line = normal limit' : ''; })(def.range(p)) + '</p></div>' +
          '<div class="row" style="gap:8px">' + (live && !offline ? '<button class="btn btn-sm" id="live-toggle" aria-pressed="false">' + C.icon('pause') + '<span>Pause</span></button>' : '') +
          '<div class="seg" role="group" aria-label="Time range">' + rng('live', 'Live') + rng('24h', '24 hours') + rng('7d', '7 days') + rng('30d', '30 days') + '</div></div></div>' +
          (live && !offline ? '<div class="live-readout" id="live-readout" aria-live="off"></div>' : '') +
          (live && offline ? C.empty({ icon: 'cloudOff', title: 'Live data unavailable', body: 'This IoT unit has not reported since ' + U.fmtDate(R.slots.time[li]) + ', ' + U.fmtTime(R.slots.time[li]) + '. Live readings resume when it reconnects.' })
            : '<div class="chart-box" id="rd-chart" role="img" aria-label="' + esc(def.label) + (live ? ' live chart, updating every second' : ' chart') + '"></div>') +
        '</div>' +
      '</div></section>';
  }

  var TYPE = { service: ['Routine service', 'neutral'], repair: ['Repair', 'medium'], replacement: ['Part replaced', 'accent'], commissioning: ['Commissioning', 'good'] };
  function maintenanceCard(p, a) {
    var m = a.maintenance, st = S.get().asset;
    var jobs = st.allJobs ? m.jobs : m.jobs.slice(0, 6);
    var stats = '<dl class="stat-grid four">' +
      '<div class="stat"><dt>Maintenance done</dt><dd>' + m.total + '<small>' + U.plural(m.total, 'job') + ' since installation</small></dd></div>' +
      '<div class="stat"><dt>Last 12 months</dt><dd>' + m.last12 + '<small>' + U.plural(m.last12, 'job') + '</small></dd></div>' +
      '<div class="stat"><dt>Last serviced</dt><dd style="font-size:15px">' + esc(m.lastServiceLabel) + (m.lastService ? '<small>' + daysAgo(m.lastService) + '</small>' : '') + '</dd></div>' +
      '<div class="stat"><dt>Average gap between jobs</dt><dd>' + (m.avgGapDays === null ? U.DASH : m.avgGapDays) + '<small>' + (m.avgGapDays === null ? '' : 'days') + '</small></dd></div>' +
    '</dl>';
    var list = '<ol class="jobs">' + jobs.map(function (j) {
      var t = TYPE[j.type];
      var comp = j.component ? A.COMPONENT[j.component].name : 'Whole pump set';
      return '<li><span class="jdot ' + j.type + '"></span><div><div class="row" style="gap:8px"><strong>' + esc(j.title) + '</strong><span class="badge ' + t[1] + '">' + t[0] + '</span></div>' +
        '<div class="muted" style="font-size:12px">' + U.fmtDate(j.date) + ' · ' + esc(comp) + '</div></div></li>';
    }).join('') + '</ol>' +
      (m.jobs.length > 6 ? '<button class="btn btn-sm btn-ghost" data-action="all-jobs">' + (st.allJobs ? 'Show fewer' : 'Show all ' + m.jobs.length + ' entries') + '</button>' : '');
    return '<section class="card" aria-labelledby="mh-h"><div class="card-h"><div><h2 id="mh-h">Maintenance history</h2><p>Work already done on this pump set</p></div>' +
      '<div class="row" style="gap:6px">' + ['service', 'repair', 'replacement'].map(function (k) { return '<span class="badge ' + TYPE[k][1] + '">' + TYPE[k][0] + ' · ' + m.byType[k] + '</span>'; }).join('') + '</div></div>' +
      '<div class="card-b stack">' + stats +
        '<div class="grid grid-1-1 start"><div><h3 style="margin-bottom:12px">Jobs per quarter</h3>' + (m.total ? '<div class="chart-box sm" id="mh-chart" role="img" aria-label="Maintenance jobs per quarter, last 8 quarters"></div>' : C.empty({ icon: 'calendar', title: 'No maintenance yet', body: 'The first routine service is due after ' + U.fmtNum(p.serviceIntervalH) + ' run-hours.' })) + '</div>' +
        '<div><h3 style="margin-bottom:12px">Timeline</h3>' + list + '</div></div>' +
      '</div></section>';
  }

  function renderDetail(params) {
    var p = D.byId[params.id];
    var back = '<a class="back" href="#/assets">' + C.icon('arrowLeft') + 'All assets</a>';
    if (!p) return back + '<div class="card">' + C.empty({ icon: 'search', title: 'Asset not found' }) + '</div>';
    if (!sel.canSee(p.id)) return back + '<div class="card">' + C.empty({ icon: 'lock', title: 'Not available in your view', body: 'This asset belongs to another vendor. Vendors only see their own pumps.' }) + '</div>';
    var a = A.get(p.id);
    var head = '<header class="detail-head"><div class="row" style="gap:12px"><h1>' + p.id + '</h1>' + C.statusTag(p.status) + (p.isNew ? C.bandBadge(null) : C.bandBadge(p.health)) + '</div>' +
      '<div class="detail-meta"><span><strong>' + esc(p.model) + '</strong></span><span>' + p.ratedKw + ' kW</span><span>' + esc(p.district) + ', ' + esc(p.zone) + '</span><span>' + esc(p.vendorName) + '</span><span>Installed ' + U.fmtDate(p.installDate) + '</span></div></header>';
    if (p.isNew) {
      return back + head + '<div class="stack"><div class="card">' + C.notEnoughData(p) + '</div>' + readingsCard(p) + maintenanceCard(p, a) + '</div>';
    }
    var openKey = params.sub === 'none' ? '' : (A.COMPONENT[params.sub] ? params.sub : a.components.slice().sort(function (x, y) { return x.health - y.health; })[0].key);
    return back + head + '<div class="stack">' + headerCards(p, a) + componentsCard(p, a, openKey) + readingsCard(p) + maintenanceCard(p, a) + '</div>';
  }

  function mountDetail(root, params) {
    var p = D.byId[params.id];
    if (!p || !sel.canSee(p.id)) return;
    var a = A.get(p.id), st = S.get().asset;

    root.querySelectorAll('[data-comp]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-comp');
        var isOpen = b.getAttribute('aria-expanded') === 'true';
        history.replaceState(null, '', '#/assets/' + p.id + '/' + (isOpen ? 'none' : k));
        S.set({});
      });
    });
    root.querySelectorAll('[data-reading]').forEach(function (b) {
      b.addEventListener('click', function () { S.set({ asset: { reading: b.getAttribute('data-reading') } }); });
    });
    root.querySelectorAll('[data-range]').forEach(function (b) {
      b.addEventListener('click', function () { S.set({ asset: { range: b.getAttribute('data-range') } }); });
    });
    var aj = root.querySelector('[data-action="all-jobs"]');
    if (aj) aj.addEventListener('click', function () { S.set({ asset: { allJobs: !st.allJobs } }); });

    /* Electrical device chart: 30 days history + 90 days prediction */
    var elBox = root.querySelector('#el-chart');
    if (elBox && a.prediction) {
      var el = a.prediction.electrical, labels = [], nulls = function (n) { var x = []; for (var i = 0; i < n; i++) x.push(null); return x; };
      for (var d = 0; d < 30; d++) labels.push(U.fmtDateShort(D.signalDate(d)));
      for (var f = 0; f < 90; f++) labels.push(U.fmtDateShort(D.forecastDate(f)));
      var join = function (arr) { return nulls(29).concat([el.now]).concat(arr); };
      B.charts.mount(elBox, function (t, base) {
        var o = base(t, { yMin: 0, yMax: 100 });
        o.scales.x.ticks.maxTicksLimit = 6;
        return { type: 'line', data: { labels: labels, datasets: [
          B.charts.line(t, 'Likely range (high)', join(el.hi), 'transparent', { borderWidth: 0, pointHoverRadius: 0, _hideTooltip: true }),
          B.charts.line(t, 'Likely range (low)', join(el.lo), 'transparent', { borderWidth: 0, fill: '-1', backgroundColor: t.band, pointHoverRadius: 0, _hideTooltip: true }),
          B.charts.line(t, 'Health', el.hist.concat(nulls(90)), t.c1),
          B.charts.line(t, 'Predicted', join(el.fc), t.c1, { borderDash: [6, 5] }),
          B.charts.line(t, 'Critical below', labels.map(function () { return 40; }), t.high, { borderDash: [3, 4], borderWidth: 1, _hideTooltip: true })
        ] }, options: o };
      });
    }

    /* Device reading chart */
    var rdBox = root.querySelector('#rd-chart');
    if (rdBox && st.range === 'live') { mountLive(root, rdBox, p); rdBox = null; }
    if (rdBox) {
      var R = A.readings(p), def = RBY[RBY[st.reading] ? st.reading : 'voltage'], rg = def.range(p);
      var li = A.latest(R.slots.vL1).index;
      var src, labs;
      if (st.range === '30d') {
        src = R.daily;
        labs = R.daily.time.map(function (x) { return U.fmtDateShort(x); });
      } else {
        var from = st.range === '7d' ? 0 : Math.max(0, li - 95), to = st.range === '7d' ? R.slots.time.length - 1 : li;
        src = {};
        Object.keys(R.slots).forEach(function (k) { src[k] = R.slots[k].slice(from, to + 1); });
        labs = src.time.map(function (x) { return st.range === '7d' ? U.fmtDateShort(x) + ' ' + U.fmtTime(x) : U.fmtTime(x); });
      }
      var colors = function (t) { return [t.c1, t.c2, t.c3]; };
      var dp = def.dp;
      B.charts.mount(rdBox, function (t, base) {
        var ds = [];
        if (rg.min !== undefined && rg.max !== undefined) {
          ds.push(B.charts.line(t, 'Normal max', labs.map(function () { return rg.max; }), 'transparent', { borderWidth: 0, pointHoverRadius: 0, _hideTooltip: true }));
          ds.push(B.charts.line(t, 'Normal min', labs.map(function () { return rg.min; }), 'transparent', { borderWidth: 0, fill: '-1', backgroundColor: 'rgba(22,163,74,0.08)', pointHoverRadius: 0, _hideTooltip: true }));
        } else if (rg.min !== undefined || rg.max !== undefined) {
          var lim = rg.min !== undefined ? rg.min : rg.max;
          ds.push(B.charts.line(t, rg.min !== undefined ? 'Normal minimum' : 'Normal maximum', labs.map(function () { return lim; }), t.medium, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true }));
        }
        var keys = def.key === 'run' && st.range === '30d' ? ['run'] : def.keys;
        keys.forEach(function (k, n) {
          var data = src[k];
          var col = colors(t)[n];
          var out = function (ctx) { var v = ctx.raw; return v !== null && ((rg.min !== undefined && v < rg.min) || (rg.max !== undefined && v > rg.max)); };
          ds.push(B.charts.line(t, def.names ? def.names[n] : (def.key === 'run' && st.range === '30d' ? 'Run-hours' : def.label), data, col, {
            tension: def.key === 'run' ? 0 : 0.25, stepped: def.key === 'run' && st.range !== '30d', borderWidth: st.range === '7d' ? 1.3 : 1.8,
            pointRadius: function (ctx) { return out(ctx) ? (st.range === '7d' ? 1.5 : 3) : 0; },
            pointBackgroundColor: t.high, pointBorderColor: t.high,
            _fmt: function (v) { return v === null ? U.DASH : def.key === 'run' && st.range !== '30d' ? (v ? 'Running' : 'Stopped') : U.fmtNum(v, dp) + (def.unit ? ' ' + def.unit : st.range === '30d' && def.key === 'run' ? ' h' : ''); }
          }));
        });
        var o = base(t, { yDp: dp, beginAtZero: ['energy', 'kw', 'flow', 'current', 'temp', 'run', 'signal'].indexOf(def.key) >= 0 });
        o.scales.x.ticks.maxTicksLimit = 8;
        if (def.key === 'voltage') { o.scales.y.suggestedMin = 340; o.scales.y.suggestedMax = 450; }
        if (def.key === 'run' && st.range !== '30d') { o.scales.y.max = 1.2; o.scales.y.ticks.callback = function (v) { return v === 1 ? 'On' : v === 0 ? 'Off' : ''; }; o.scales.y.ticks.stepSize = 1; }
        return { type: 'line', data: { labels: labs, datasets: ds }, options: o };
      });
    }

    /* Maintenance jobs per quarter (last 8 quarters, stacked by type) */
    var mhBox = root.querySelector('#mh-chart');
    if (mhBox) {
      var qs = [];
      var y = U.TODAY.getFullYear(), q = Math.floor(U.TODAY.getMonth() / 3);
      for (var n = 7; n >= 0; n--) { var qq = q - n, yy = y; while (qq < 0) { qq += 4; yy--; } qs.push({ y: yy, q: qq, label: 'Q' + (qq + 1) + ' ' + yy }); }
      var count = function (type) {
        return qs.map(function (Q) {
          return a.maintenance.jobs.filter(function (j) { return j.type === type && j.date.getFullYear() === Q.y && Math.floor(j.date.getMonth() / 3) === Q.q; }).length;
        });
      };
      B.charts.mount(mhBox, function (t, base) {
        var o = base(t, { beginAtZero: true });
        o.scales.x.stacked = true; o.scales.y.stacked = true; o.scales.y.ticks.stepSize = 1;
        o.plugins.legend = { display: true, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, color: t.text, font: { size: 11 } } };
        var bar = function (label, data, color) { return { label: label, data: data, backgroundColor: color, borderRadius: 3, maxBarThickness: 22 }; };
        return { type: 'bar', data: { labels: qs.map(function (Q) { return Q.label; }), datasets: [
          bar('Routine service', count('service'), t.c1), bar('Repair', count('repair'), t.medium), bar('Part replaced', count('replacement'), t.c2)
        ] }, options: o };
      });
    }
  }

  /* ======================= LIVE (per-second) ======================= */
  var LIVE = { timer: null, paused: false };
  B.live = { stop: function () { if (LIVE.timer) { clearInterval(LIVE.timer); LIVE.timer = null; } } };

  /* Per-second values that wander around the pump’s latest 15-minute reading. */
  function liveSource(p) {
    var R = A.readings(p), sl = R.slots, li = A.latest(sl.vL1).index;
    var on = sl.run[li] === 1;
    var pfBase = A.latest(sl.pf.slice(0, li + 1)).value;
    var dayStart = li - (li % 96);
    var s = {
      vL1: sl.vL1[li], vL2: sl.vL2[li], vL3: sl.vL3[li],
      iL1: sl.iL1[li], iL2: sl.iL2[li], iL3: sl.iL3[li],
      pf: pfBase, kw: sl.kw[li], hz: sl.hz[li], temp: sl.temp[li], flow: sl.flow[li], signal: sl.signal[li],
      energy: U.sum(sl.energy.slice(dayStart, li + 1)) || 0
    };
    var cur = JSON.parse(JSON.stringify(s));
    var t = 0;
    var jit = function (v, a) { return v * (1 + a * (Math.random() * 2 - 1)); };
    var wander = function (k, a, pull) { cur[k] = cur[k] + (s[k] - cur[k]) * (pull || 0.15) + s[k] * a * (Math.random() * 2 - 1); return cur[k]; };
    return function () {
      t++;
      var o = {
        vL1: U.round(wander('vL1', 0.0025), 1), vL2: U.round(wander('vL2', 0.0025), 1), vL3: U.round(wander('vL3', 0.0035), 1),
        iL1: on ? U.round(jit(s.iL1, 0.015), 2) : 0, iL2: on ? U.round(jit(s.iL2, 0.015), 2) : 0, iL3: on ? U.round(jit(s.iL3, 0.015), 2) : 0,
        pf: on ? U.round(jit(s.pf, 0.006), 3) : null,
        kw: on ? U.round(wander('kw', 0.02), 2) : 0,
        hz: U.round(50 + 0.04 * Math.sin(t / 11) + (Math.random() - 0.5) * 0.02, 2),
        temp: U.round(wander('temp', 0.004, 0.05), 1),
        flow: on ? U.round(jit(s.flow, 0.012), 1) : 0,
        signal: Math.round(U.clamp(jit(s.signal, 0.04), 1, 99)),
        run: on ? 1 : 0
      };
      cur.energy += (o.kw || 0) / 3600;
      o.energy = U.round(cur.energy, 3);
      return o;
    };
  }

  function mountLive(root, box, p) {
    B.live.stop();
    LIVE.paused = false;
    var st = S.get().asset, def = RBY[RBY[st.reading] ? st.reading : 'voltage'], rg = def.range(p);
    var next = liveSource(p);
    var N = 60, now = Date.now();
    var labels = [], series = {};
    var keys = def.keys;
    keys.forEach(function (k) { series[k] = []; });
    var fmt = function (ms) { var d = new Date(ms); return U.fmtTime(d) + ':' + String(d.getSeconds()).padStart(2, '0'); };
    for (var i = N - 1; i >= 0; i--) {
      var v = next();
      labels.push(fmt(now - i * 1000));
      keys.forEach(function (k) { series[k].push(v[k]); });
    }
    var readout = root.querySelector('#live-readout');
    var dp = def.dp;
    var show = function (v) {
      if (!readout) return;
      var parts = keys.map(function (k, n) {
        var val = v[k];
        var bad = val !== null && ((rg.min !== undefined && val < rg.min) || (rg.max !== undefined && val > rg.max));
        var txt = def.key === 'run' ? (val ? 'Running' : 'Stopped') : (val === null ? U.DASH : U.fmtNum(val, def.key === 'energy' ? 2 : dp) + (def.unit ? ' ' + def.unit : ''));
        return '<span class="' + (bad ? 'bad' : '') + '">' + (def.names ? '<em>' + def.names[n] + '</em>' : '') + txt + (bad ? ' ' + C.icon('medium') : '') + '</span>';
      });
      readout.innerHTML = parts.join('') + '<span class="live-time">' + fmt(Date.now()) + '</span>';
    };
    var lastVals = {}; keys.forEach(function (k) { lastVals[k] = series[k][N - 1]; });
    show(lastVals);

    var chart = B.charts.mount(box, function (t, base) {
      var ds = [];
      if (rg.min !== undefined && rg.max !== undefined) {
        ds.push(B.charts.line(t, 'Normal max', labels.map(function () { return rg.max; }), 'transparent', { borderWidth: 0, pointHoverRadius: 0, _hideTooltip: true }));
        ds.push(B.charts.line(t, 'Normal min', labels.map(function () { return rg.min; }), 'transparent', { borderWidth: 0, fill: '-1', backgroundColor: 'rgba(22,163,74,0.08)', pointHoverRadius: 0, _hideTooltip: true }));
      } else if (rg.min !== undefined || rg.max !== undefined) {
        var lim = rg.min !== undefined ? rg.min : rg.max;
        ds.push(B.charts.line(t, 'Limit', labels.map(function () { return lim; }), t.medium, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true }));
      }
      var cols = [t.c1, t.c2, t.c3];
      keys.forEach(function (k, n) {
        var out = function (ctx) { var v = ctx.raw; return v !== null && ((rg.min !== undefined && v < rg.min) || (rg.max !== undefined && v > rg.max)); };
        ds.push(B.charts.line(t, def.names ? def.names[n] : def.label, series[k], cols[n], {
          _live: k, tension: def.key === 'run' ? 0 : 0.35, stepped: def.key === 'run', borderWidth: 2,
          pointRadius: function (ctx) { return out(ctx) ? 2.5 : 0; }, pointBackgroundColor: t.high, pointBorderColor: t.high,
          _fmt: function (v) { return v === null ? U.DASH : def.key === 'run' ? (v ? 'Running' : 'Stopped') : U.fmtNum(v, def.key === 'energy' ? 3 : dp) + (def.unit ? ' ' + def.unit : ''); }
        }));
      });
      var o = base(t, { yDp: def.key === 'energy' ? 2 : dp });
      o.animation = false;
      o.scales.x.ticks.maxTicksLimit = 7;
      if (def.key === 'voltage') { o.scales.y.suggestedMin = 340; o.scales.y.suggestedMax = 450; }
      if (def.key === 'run') { o.scales.y.min = 0; o.scales.y.max = 1.2; o.scales.y.ticks.callback = function (v) { return v === 1 ? 'On' : v === 0 ? 'Off' : ''; }; o.scales.y.ticks.stepSize = 1; }
      return { type: 'line', data: { labels: labels, datasets: ds }, options: o };
    });
    if (!chart) return;

    LIVE.timer = setInterval(function () {
      if (LIVE.paused) return;
      if (!document.body.contains(box)) { B.live.stop(); return; }
      var v = next();
      chart.data.labels.push(fmt(Date.now()));
      chart.data.labels.shift();
      chart.data.datasets.forEach(function (d) {
        if (d._live) { d.data.push(v[d._live]); d.data.shift(); }
      });
      chart.update('none');
      show(v);
    }, 1000);

    var tog = root.querySelector('#live-toggle');
    if (tog) tog.addEventListener('click', function () {
      LIVE.paused = !LIVE.paused;
      tog.setAttribute('aria-pressed', String(LIVE.paused));
      tog.innerHTML = LIVE.paused ? C.icon('play') + '<span>Resume</span>' : C.icon('pause') + '<span>Pause</span>';
      var badge = root.querySelector('.live-badge');
      if (badge) badge.classList.toggle('paused', LIVE.paused);
    });
  }

  B.screens.assets = {
    title: 'Assets',
    render: function (params) { return params.id ? renderDetail(params) : renderList(); },
    mount: function (root, params) { if (params.id) mountDetail(root, params); else mountList(root); }
  };
})(window.BCH);
