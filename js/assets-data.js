/* ==========================================================================
   assets-data.js — the asset model on top of data.js (seeded, deterministic).
   • Components → sub-components with health, likely issue, remaining life.
     Component scores roll up (weighted) to the pump health in data.js.
   • Health predictions (30/90 days) per pump, per component and for the
     electrical device (motor + starter/controller + IoT unit).
   • Maintenance history consistent with run-hours since last service.
   • 15-minute IoT readings (7 days), built so each day’s energy adds up to
     the daily kWh in data.js. Generated lazily per pump, seeded per pump.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, D = B.data;

  /* ---------------- Component catalogue ---------------- */
  var COMPONENTS = [
    { key: 'motor', name: 'Motor', electrical: true, weight: 0.3, icon: 'bolt', subs: [
      { key: 'winding', name: 'Stator winding', from: ['Phase voltage balance', 'Current', 'Temperature rise'], lifeY: 12, issue: 'Insulation stress from an unbalanced supply' },
      { key: 'bearings', name: 'Motor bearings', from: ['Current pattern', 'Temperature rise'], lifeY: 5, issue: 'Bearing wear' },
      { key: 'cooling', name: 'Cooling', from: ['Temperature rise', 'Run-hours'], lifeY: 10, issue: 'Running hotter than normal' }
    ] },
    { key: 'pumpEnd', name: 'Pump end', electrical: false, weight: 0.3, icon: 'pump', subs: [
      { key: 'impeller', name: 'Impeller', from: ['Flow', 'Current'], lifeY: 6, issue: 'Wear is reducing water output' },
      { key: 'seals', name: 'Seals and wear rings', from: ['Dry-run trips', 'Flow at start-up'], lifeY: 3, issue: 'Heat damage from dry running' },
      { key: 'shaft', name: 'Shaft bearings', from: ['Current', 'Starts per day'], lifeY: 5, issue: 'Bearing wear' }
    ] },
    { key: 'starter', name: 'Starter / controller', electrical: true, weight: 0.25, icon: 'cpu', subs: [
      { key: 'contactor', name: 'Contactor', from: ['Starts per day', 'Phase voltage balance'], lifeY: 3, issue: 'Contacts wearing from frequent switching' },
      { key: 'overload', name: 'Overload relay', from: ['Trip history', 'Current'], lifeY: 8, issue: 'Tripping more often than normal' },
      { key: 'capacitor', name: 'Capacitor bank', from: ['Power factor'], lifeY: 4, issue: 'Capacitors losing capacity' },
      { key: 'board', name: 'Control board', from: ['Self-check', 'Uptime'], lifeY: 8, issue: 'Intermittent control faults' }
    ] },
    { key: 'iot', name: 'IoT unit', electrical: true, weight: 0.15, icon: 'wifi', subs: [
      { key: 'comm', name: 'Communication module', from: ['Signal strength', 'Missed readings'], lifeY: 6, issue: 'Weak or lost mobile signal' },
      { key: 'sensors', name: 'Current and voltage sensors', from: ['Reading consistency'], lifeY: 8, issue: 'Readings drifting' },
      { key: 'power', name: 'Power supply', from: ['Supply voltage', 'Restarts'], lifeY: 6, issue: 'Unstable power to the unit' }
    ] }
  ];
  var BY_KEY = {};
  COMPONENTS.forEach(function (c) { BY_KEY[c.key] = c; });

  /* Story deviations per sub-component (points vs the pump’s overall score,
     before the roll-up correction). Everything else gets small noise. */
  var DEV = {
    'P-102': { shaft: -6, bearings: -4 },
    'P-104': { winding: -14, bearings: 8, impeller: 16, seals: 14, shaft: 14, contactor: -20, overload: -10, capacitor: 6, board: 10, comm: 24, sensors: 20, power: 18 },
    'P-106': { capacitor: -40 },
    'P-107': { comm: -40, power: -12 },
    'P-109': { impeller: -22, shaft: -14, seals: 4, winding: 6, bearings: 4, cooling: 4, contactor: 12, overload: 10, capacitor: 12, board: 14, comm: 20, sensors: 18, power: 18 },
    'P-112': { impeller: -12, shaft: -6 },
    'P-114': { contactor: -22 },
    'P-115': { comm: -40, power: -12 },
    'P-118': { impeller: -4, seals: -6, contactor: 6, board: 6, comm: 8 },
    'P-119': { seals: -24, impeller: -10, cooling: -10, winding: 4, bearings: 6, contactor: 12, overload: 8, capacitor: 12, board: 14, comm: 24, sensors: 22, power: 22 },
    'P-121': { contactor: -28, overload: -4, capacitor: 6, board: 6, winding: -4, impeller: 8, seals: 8, shaft: 8, comm: 12, sensors: 12, power: 12 }
  };

  function weighted(vals) { // vals: {motor, pumpEnd, starter, iot}
    var s = 0;
    COMPONENTS.forEach(function (c) { s += c.weight * vals[c.key]; });
    return s;
  }
  function electrical(vals) { return (0.3 * vals.motor + 0.25 * vals.starter + 0.15 * vals.iot) / 0.7; }
  function monthsLabel(lo, hi) {
    if (lo >= 36) return Math.floor(lo / 12) + '–' + Math.ceil(hi / 12) + ' years';
    return lo + '–' + hi + ' months';
  }

  var assets = {};

  D.pumps.forEach(function (p, idx) {
    var rnd = U.mulberry32(5000 + idx * 97);
    var r = function (a, b) { return a + (b - a) * rnd(); };
    var dev = DEV[p.id] || {};
    var a = { pumpId: p.id };
    assets[p.id] = a;

    /* ---------- Maintenance history ---------- */
    var jobs = [];
    var install = p.installDate;
    jobs.push({ date: install, type: 'commissioning', title: 'Installed and commissioned', component: null, sub: null });
    var lastService = null;
    if (!p.isNew) {
      var daysSince = Math.round(p.runSinceService / p.hoursPerDay);
      lastService = U.addDays(U.TODAY, -daysSince);
      if (lastService <= install) lastService = null; // still on its first interval
      var interval = p.serviceIntervalH / p.hoursPerDay;
      var t = lastService;
      var routineTitles = ['Routine service: insulation test, terminals tightened', 'Routine service: bearings greased, seals checked', 'Routine service: panel cleaned, settings checked'];
      var n = 0;
      while (t && U.daysBetween(install, t) > 30) {
        jobs.push({ date: t, type: 'service', title: routineTitles[n % 3], component: null, sub: null });
        t = U.addDays(t, -Math.round(interval * r(0.92, 1.08)));
        n++;
      }
      var extra = {
        'P-104': [[430, 'replacement', 'Starter contactor replaced', 'starter', 'contactor'], [20, 'repair', 'Overload trip investigated and relay reset', 'starter', 'overload']],
        'P-109': [[120, 'repair', 'Motor bearings greased after noise complaint', 'motor', 'bearings']],
        'P-121': [[300, 'replacement', 'Starter contactor replaced', 'starter', 'contactor']],
        'P-119': [[60, 'repair', 'Dry-run sensor recalibrated', 'pumpEnd', 'seals'], [410, 'replacement', 'Seals and wear rings replaced', 'pumpEnd', 'seals']],
        'P-107': [[200, 'replacement', 'SIM card replaced in IoT unit', 'iot', 'comm']],
        'P-106': [[520, 'repair', 'Capacitor bank terminals cleaned', 'starter', 'capacitor']]
      }[p.id];
      if (!extra && rnd() < 0.75) {
        var picks = [['replacement', 'Capacitor replaced', 'starter', 'capacitor'], ['repair', 'Cable gland resealed', 'motor', 'cooling'], ['replacement', 'Seals replaced', 'pumpEnd', 'seals'], ['repair', 'Loose terminal tightened', 'starter', 'board']];
        var pk = picks[Math.floor(rnd() * picks.length)];
        var ago = Math.round(r(60, Math.max(90, p.ageDays - 30)));
        extra = [[ago, pk[0], pk[1], pk[2], pk[3]]];
      }
      (extra || []).forEach(function (e) {
        var dt = U.addDays(U.TODAY, -e[0]);
        if (dt > install) jobs.push({ date: dt, type: e[1], title: e[2], component: e[3], sub: e[4] });
      });
    }
    jobs.sort(function (x, y) { return y.date - x.date; });
    var work = jobs.filter(function (j) { return j.type !== 'commissioning'; });
    var dates = work.map(function (j) { return j.date.getTime(); }).sort();
    var gaps = [];
    for (var g = 1; g < dates.length; g++) gaps.push((dates[g] - dates[g - 1]) / U.DAY_MS);
    a.maintenance = {
      jobs: jobs,
      total: work.length,
      last12: work.filter(function (j) { return U.daysBetween(j.date, U.TODAY) <= 365; }).length,
      avgGapDays: gaps.length ? Math.round(U.mean(gaps)) : null,
      byType: {
        service: work.filter(function (j) { return j.type === 'service'; }).length,
        repair: work.filter(function (j) { return j.type === 'repair'; }).length,
        replacement: work.filter(function (j) { return j.type === 'replacement'; }).length
      },
      lastService: lastService, // null → not serviced yet since commissioning
      lastServiceLabel: lastService ? U.fmtDate(lastService) : 'Not yet serviced'
    };

    if (p.isNew) { a.components = null; a.prediction = null; return; }

    /* ---------- Components & sub-components ---------- */
    var H = p.health;
    var raw = {};
    COMPONENTS.forEach(function (c) {
      c.subs.forEach(function (s) {
        raw[s.key] = H + (dev[s.key] !== undefined ? dev[s.key] : (c.key === 'iot' ? 5 : c.key === 'pumpEnd' ? -2 : 0)) + r(-3, 3);
      });
    });
    function compMeans(src) {
      var o = {};
      COMPONENTS.forEach(function (c) { o[c.key] = U.mean(c.subs.map(function (s) { return src[s.key]; })); });
      return o;
    }
    var shift = H - weighted(compMeans(raw));
    var subs = {};
    Object.keys(raw).forEach(function (k) { subs[k] = Math.round(U.clamp(raw[k] + shift, 5, 99)); });
    // Make the rounded roll-up match the pump score exactly.
    for (var guard = 0; guard < 40; guard++) {
      var cm = compMeans(subs), comps = {};
      Object.keys(cm).forEach(function (k) { comps[k] = Math.round(cm[k]); });
      var diff = H - Math.round(weighted(comps));
      if (diff === 0) break;
      // nudge the healthiest component that can still move, one point on every sub
      var step = diff > 0 ? 1 : -1;
      var target = COMPONENTS.slice().sort(function (x, y) { return comps[y.key] - comps[x.key]; }).filter(function (c) {
        return c.subs.every(function (s) { var v = subs[s.key] + step; return v >= 5 && v <= 99; });
      })[0];
      if (!target) break;
      target.subs.forEach(function (s) { subs[s.key] += step; });
    }
    var compNow = {};
    var cmFinal = compMeans(subs);
    Object.keys(cmFinal).forEach(function (k) { compNow[k] = Math.round(cmFinal[k]); });

    /* ---------- Predictions ---------- */
    var slope = Math.min((H - p.healthTrend[0]) / 29, -0.03); // points per day (never “self-healing”)
    var DAMP = 0.5, TAU = 60; // forecasts assume the recent decline partly continues and slowly levels off
    var drop = function (f) { return TAU * (1 - Math.exp(-f / TAU)); };
    function series(now, s) {
      var hist = [], fc = [], lo = [], hi = [];
      for (var d = 0; d < 30; d++) hist.push(d === 29 ? now : Math.round(U.clamp(now - s * (29 - d) + r(-0.8, 0.8), 0, 100) * 10) / 10);
      for (var f = 1; f <= 90; f++) {
        var v = U.clamp(now + s * DAMP * drop(f), 0, 100), band = 2 + 0.08 * f;
        fc.push(U.round(v, 1)); lo.push(U.round(U.clamp(v - band, 0, 100), 1)); hi.push(U.round(U.clamp(v + band, 0, 100), 1));
      }
      return { hist: hist, fc: fc, lo: lo, hi: hi, slope: s };
    }
    function outlookText(name, now, s) {
      if (now < 40) return name + ' is already in the Critical band. Act now.';
      if (s >= -0.02) return name + ' is expected to stay stable over the next 3 months.';
      var x = (now - 40) / (-s * DAMP * TAU);
      var days = x >= 1 ? Infinity : -TAU * Math.log(1 - x);
      if (days > 180) return name + ' is expected to stay above the Critical band for at least 6 months.';
      var w1 = Math.max(1, Math.round(days * 0.8 / 7)), w2 = Math.max(w1 + 1, Math.round(days * 1.25 / 7));
      var the = name === 'IoT unit' ? 'the IoT unit' : 'the ' + name.toLowerCase();
      return 'If nothing changes, ' + the + ' is likely to drop into the Critical band in about ' + w1 + '–' + w2 + ' weeks.';
    }

    a.components = COMPONENTS.map(function (c) {
      var now = compNow[c.key];
      var s = slope * U.clamp((100 - now) / Math.max(1, 100 - H), 0.6, 1.4);
      var ser = series(now, s);
      return {
        key: c.key, name: c.name, electrical: c.electrical, weight: c.weight, icon: c.icon,
        health: now,
        in30: Math.round(ser.fc[29]), in90: Math.round(ser.fc[89]),
        series: ser,
        outlook: outlookText(c.name, now, s),
        subs: c.subs.map(function (sd) {
          var h = subs[sd.key];
          var rep = jobs.filter(function (j) { return j.sub === sd.key && j.type === 'replacement'; })[0];
          var since = rep ? rep.date : install;
          var monthsUsed = U.daysBetween(since, U.TODAY) / 30.44;
          var mid = Math.max(2, (sd.lifeY * 12 - monthsUsed * 0.35) * Math.pow(h / 90, 1.3));
          var lo = Math.max(1, Math.floor(mid * 0.75)), hi = Math.ceil(mid * 1.25);
          if (hi - lo < 3) hi = lo + 3;
          return {
            key: sd.key, name: sd.name, health: h, from: sd.from,
            issue: h >= 70 ? 'No issues expected' : sd.issue,
            lastReplaced: rep ? rep.date : null,
            lastReplacedLabel: rep ? 'Replaced ' + U.fmtDate(rep.date) : 'Original part',
            life: monthsLabel(lo, hi)
          };
        })
      };
    });
    a.components.forEach(function (c) {
      var w = c.subs.slice().sort(function (x, y) { return x.health - y.health; })[0];
      if (c.health >= 40 && w.health < 40) c.outlook += ' Its ' + w.name.toLowerCase() + ' is already in the Critical band (' + w.health + ').';
    });
    a.byKey = {};
    a.components.forEach(function (c) { a.byKey[c.key] = c; });
    a.attention = a.components.filter(function (c) { return c.health < 60; });

    var overall = series(H, slope);
    overall.hist = p.healthTrend.slice(); // the pump’s real 30-day trend
    var elNow = Math.round(electrical(compNow));
    var elHist = [], elFc = [], elLo = [], elHi = [];
    var cs = a.byKey;
    for (var d2 = 0; d2 < 30; d2++) elHist.push(U.round(electrical({ motor: cs.motor.series.hist[d2], starter: cs.starter.series.hist[d2], iot: cs.iot.series.hist[d2] }), 1));
    for (var f2 = 0; f2 < 90; f2++) {
      elFc.push(U.round(electrical({ motor: cs.motor.series.fc[f2], starter: cs.starter.series.fc[f2], iot: cs.iot.series.fc[f2] }), 1));
      elLo.push(U.round(electrical({ motor: cs.motor.series.lo[f2], starter: cs.starter.series.lo[f2], iot: cs.iot.series.lo[f2] }), 1));
      elHi.push(U.round(electrical({ motor: cs.motor.series.hi[f2], starter: cs.starter.series.hi[f2], iot: cs.iot.series.hi[f2] }), 1));
    }
    elHist[29] = elNow;
    var weakestEl = ['motor', 'starter', 'iot'].map(function (k) { return cs[k]; }).sort(function (x, y) { return x.health - y.health; })[0];
    a.prediction = {
      overall: overall,
      in30: Math.round(overall.fc[29]), in30Range: [Math.round(overall.lo[29]), Math.round(overall.hi[29])],
      in90: Math.round(overall.fc[89]), in90Range: [Math.round(overall.lo[89]), Math.round(overall.hi[89])],
      electrical: {
        now: elNow, hist: elHist, fc: elFc, lo: elLo, hi: elHi,
        in30: Math.round(elFc[29]), in30Range: [Math.round(elLo[29]), Math.round(elHi[29])],
        in90: Math.round(elFc[89]), in90Range: [Math.round(elLo[89]), Math.round(elHi[89])],
        weakest: weakestEl,
        outlook: weakestEl.outlook
      }
    };
  });

  /* ---------------- 15-minute IoT readings (lazy) ---------------- */
  var SLOTS = 96, DAYS = 7;
  var RANGES = {
    voltage: { min: 390, max: 440, unit: 'V' },
    pf: { min: 0.85, unit: '' },
    frequency: { min: 49.5, max: 50.5, unit: 'Hz' },
    temp: { max: 40, unit: '°C' },
    signal: { min: 40, unit: '%' }
  };
  var cache = {};

  function buildReadings(p) {
    var idx = D.pumps.indexOf(p);
    var rnd = U.mulberry32(9000 + idx * 131);
    var r = function (a, b) { return a + (b - a) * rnd(); };
    var nz = function (amp) { return 1 + amp * (rnd() + rnd() - 1); };
    var sg = p.signals;
    var H = D.HISTORY_DAYS;
    var usual = U.mean(p.kwh.slice(-28).filter(function (x) { return x !== null && x > 0; })) || 1;
    var startsNow = p.derived ? p.derived.startsNow : 4;
    var out = { time: [], vL1: [], vL2: [], vL3: [], iL1: [], iL2: [], iL3: [], pf: [], kw: [], hz: [], energy: [], temp: [], flow: [], signal: [], run: [] };
    var T = 6;
    var tss = p.id === 'P-104' ? 46 : p.id === 'P-119' ? 41 : p.id === 'P-109' ? 37 : r(26, 33);
    var ratedQ = p.ratedKw * 4.2;

    for (var d = 0; d < DAYS; d++) {
      var k = H - DAYS + d; // index into daily kWh
      var s = D.SIGNAL_DAYS - DAYS + d; // index into 30-day signals
      var day = D.historyDate(k);
      var dayKwh = p.kwh[k];
      // running slots
      var run = new Array(SLOTS).fill(0);
      if (dayKwh) {
        var n = Math.round(U.clamp(p.hoursPerDay * 4 * dayKwh / usual, 4, 80));
        var b = Math.round(U.clamp(startsNow / 2, 2, 6));
        var ln = Math.floor(n / b), first = n - ln * (b - 1);
        var gap = Math.floor((SLOTS - first - 16) / Math.max(1, b - 1));
        for (var j = 0; j < b; j++) {
          var len = j === b - 1 ? first : ln;
          var end = SLOTS - (b - 1 - j) * gap; // exclusive
          for (var q = Math.max(0, end - len); q < end; q++) run[q] = 1;
        }
      }
      var nRun = run.reduce(function (x, y) { return x + y; }, 0);
      var w = run.map(function (x) { return x ? nz(0.06) : 0; });
      var wSum = w.reduce(function (x, y) { return x + y; }, 0) || 1;
      var offline = dayKwh === null;
      var blockPos = 0;
      for (var sl = 0; sl < SLOTS; sl++) {
        var ts = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(sl / 4), (sl % 4) * 15);
        out.time.push(ts);
        if (offline) {
          ['vL1', 'vL2', 'vL3', 'iL1', 'iL2', 'iL3', 'pf', 'kw', 'hz', 'energy', 'temp', 'flow', 'signal', 'run'].forEach(function (key) { out[key].push(null); });
          continue;
        }
        var hour = sl / 4;
        var sag = 1 - 0.012 * Math.exp(-Math.pow(hour - 14, 2) / 18) + 0.005 * Math.exp(-Math.pow(hour - 3, 2) / 10);
        var on = run[sl] === 1;
        blockPos = on ? blockPos + 1 : 0;
        var l3extra = p.id === 'P-104' && hour >= 11 && hour <= 18 ? 0.985 : 1;
        out.vL1.push(U.round(sg.voltage.L1[s] * sag * nz(0.004), 1));
        out.vL2.push(U.round(sg.voltage.L2[s] * sag * nz(0.004), 1));
        out.vL3.push(U.round(sg.voltage.L3[s] * sag * l3extra * nz(0.004), 1));
        var e = on ? dayKwh * w[sl] / wSum : 0;
        out.energy.push(U.round(e, 3));
        var kwv = e * 4;
        out.kw.push(U.round(kwv, 2));
        var avgKw = nRun ? dayKwh / (nRun / 4) : 0;
        var iBase = on && avgKw ? sg.current[s] * (kwv / avgKw) : 0;
        var unb = p.id === 'P-104' ? [0.97, 0.98, 1.06] : [1, 0.99, 1.01];
        out.iL1.push(on ? U.round(iBase * unb[0] * nz(0.01), 2) : 0);
        out.iL2.push(on ? U.round(iBase * unb[1] * nz(0.01), 2) : 0);
        out.iL3.push(on ? U.round(iBase * unb[2] * nz(0.01), 2) : 0);
        out.pf.push(on ? U.round(sg.pf[s] * nz(0.01), 3) : null);
        out.hz.push(U.round(50 + 0.08 * Math.sin(sl / 7 + d) + r(-0.04, 0.04), 2));
        var target = on ? tss + (p.id === 'P-119' && blockPos <= 2 ? 12 : 0) : 0;
        T = on ? T + (target - T) * 0.22 : T * 0.88;
        out.temp.push(U.round(T, 1));
        var fl = on ? sg.flow[s] * nz(0.02) * (p.id === 'P-119' && blockPos <= 2 ? 0.45 : 1) : 0;
        out.flow.push(U.round(fl, 1));
        var sigBase = (p.id === 'P-107' || p.id === 'P-115') ? 55 - d * 5 : 80;
        out.signal.push(Math.round(U.clamp(sigBase + r(-6, 6), 5, 99)));
        out.run.push(on ? 1 : 0);
      }
    }

    // Daily (30-day) series, consistent with data.js daily values
    var daily = { time: [], vL1: sg.voltage.L1, vL2: sg.voltage.L2, vL3: sg.voltage.L3, iL1: [], iL2: [], iL3: [], pf: sg.pf, kw: [], hz: [], energy: p.kwh.slice(-D.SIGNAL_DAYS), temp: [], flow: sg.flow, signal: [], run: [] };
    for (var dd = 0; dd < D.SIGNAL_DAYS; dd++) {
      daily.time.push(D.signalDate(dd));
      var kk = p.kwh[H - D.SIGNAL_DAYS + dd];
      var cur = sg.current[dd];
      var unb2 = p.id === 'P-104' ? [0.97, 0.98, 1.06] : [1, 0.99, 1.01];
      daily.iL1.push(cur === null ? null : U.round(cur * unb2[0], 2));
      daily.iL2.push(cur === null ? null : U.round(cur * unb2[1], 2));
      daily.iL3.push(cur === null ? null : U.round(cur * unb2[2], 2));
      daily.kw.push(kk === null ? null : U.round(p.ratedKw * 0.82 * (cur === null ? 1 : cur / (p.ratedA * 0.82)), 2));
      daily.hz.push(kk === null ? null : U.round(50 + r(-0.03, 0.03), 2));
      daily.temp.push(kk === null ? null : U.round(tss * r(0.94, 1.04), 1));
      daily.signal.push(kk === null ? null : Math.round((p.id === 'P-107' || p.id === 'P-115') ? U.clamp(82 - dd * 1.6 + r(-4, 4), 5, 99) : 80 + r(-5, 5)));
      daily.run.push(kk === null ? null : U.round(kk / (p.ratedKw * 0.8), 1)); // run-hours that day
    }
    // keep the last 7 daily voltages consistent with the 15-minute data
    return { slots: out, daily: daily };
  }

  function latest(arr) {
    for (var i = arr.length - 1; i >= 0; i--) if (arr[i] !== null && arr[i] !== undefined) return { value: arr[i], index: i };
    return { value: null, index: -1 };
  }

  B.assets = {
    COMPONENTS: COMPONENTS,
    COMPONENT: BY_KEY,
    RANGES: RANGES,
    byPump: assets,
    get: function (id) { return assets[id]; },
    readings: function (p) {
      if (!cache[p.id]) cache[p.id] = buildReadings(p);
      return cache[p.id];
    },
    latest: latest
  };
})(window.BCH);
