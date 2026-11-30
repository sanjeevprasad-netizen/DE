/* ==========================================================================
   data.js — seeded synthetic fleet (generated once, deterministic).
   24 pumps, 3 vendors, 3 zones, 6 districts, 91 days of daily kWh
   (1 Sep – 30 Nov 2026), 30 days of electrical signals and health.
   The seven demo stories are injected explicitly in STORY below.
   Convention from Phase 1: null = no reading, 0 = confirmed zero.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util;
  var rnd = U.mulberry32(20261130);
  var r = function (a, b) { return a + (b - a) * rnd(); };
  var ri = function (a, b) { return Math.floor(r(a, b + 1)); };
  var noise = function (amp) { return 1 + amp * (rnd() + rnd() + rnd() - 1.5) / 1.5; };

  var VENDORS = [
    { id: 'VA', name: 'Vendor A' },
    { id: 'VB', name: 'Vendor B' },
    { id: 'VC', name: 'Vendor C' }
  ];
  var ZONES = ['North', 'Central', 'South'];
  var DISTRICTS = [
    { name: 'Riverside', zone: 'North' },
    { name: 'Hillcrest', zone: 'North' },
    { name: 'Lakeview', zone: 'Central' },
    { name: 'Meadowbrook', zone: 'Central' },
    { name: 'Stonebridge', zone: 'South' },
    { name: 'Westfield', zone: 'South' }
  ];
  var MODELS = [
    { model: 'SB-55 Submersible', kw: 5.5 },
    { model: 'SB-75 Submersible', kw: 7.5 },
    { model: 'MB-110 Monoblock', kw: 11 },
    { model: 'SB-150 Submersible', kw: 15 }
  ];

  var HISTORY_START = new Date(2026, 8, 1); // 1 Sep 2026
  var HISTORY_DAYS = U.daysBetween(HISTORY_START, U.TODAY) + 1; // 91 → through 30 Nov
  var SIGNAL_DAYS = 30; // 1 Nov – 30 Nov
  var FORECAST_DAYS = 90; // 1 Dec 2026 – 28 Feb 2027
  var SERVICE_INTERVAL_H = 2000;
  var DESIGN_LIFE_MONTHS = 120;
  var WEEKDAY = [0.9, 1.03, 1.04, 1.02, 1.05, 1.01, 0.95]; // Sun..Sat

  /* --- The seven stories (plus supporting colour) ------------------------
     1 P-104 phase voltage imbalance (High)      5 P-102/P-109/P-121 service ≤ 14 days
     2 P-109 current ↑ + flow ↓ (pump wear)      6 P-112 consumption ≫ own baseline
     3 P-118 flow ↓ + current ↓ (bore decline)   7 P-124 brand-new pump, < 7 days data
     4 P-104 + P-119 trip risk > 80 % next 7 days                                  */
  var STORY = {
    'P-102': { health: 68, healthStart: 71, trip: 22, tripPrev: 19, serviceDays: 6, ageY: 2.6 },
    'P-104': { health: 38, healthStart: 61, trip: 87, tripPrev: 56, serviceDays: 41, ageY: 7.2, imbalance: true, trips: [21, 26, 28] },
    'P-106': { pfDrop: true },
    'P-109': { health: 52, healthStart: 66, trip: 54, tripPrev: 37, serviceDays: 11, ageY: 6.4, wear: true },
    'P-112': { health: 66, healthStart: 72, trip: 28, tripPrev: 24, serviceDays: 52, ageY: 3.8, overBaseline: 0.38 },
    'P-114': { starts: 11.6, startsPrev: 7.0 },
    'P-118': { health: 61, healthStart: 70, trip: 41, tripPrev: 30, serviceDays: 34, ageY: 4.3, bore: true },
    'P-119': { health: 44, healthStart: 63, trip: 83, tripPrev: 39, serviceDays: 29, ageY: 5.6, trips: [17, 20, 22, 25, 27, 29] },
    'P-121': { health: 58, healthStart: 64, trip: 36, tripPrev: 31, serviceDays: 13, ageY: 3.1, starts: 14.2, startsPrev: 8.1 },
    'P-124': { newPump: true }
  };
  var STATUS = { 'P-105': 'Stopped', 'P-111': 'Stopped', 'P-122': 'Stopped', 'P-107': 'Offline', 'P-115': 'Offline' };

  function lin(a, b, t) { return a + (b - a) * t; }
  /* 0 → 1 ramp across the 30-day window, starting at day `from`. */
  function ramp(i, from) { return i < from ? 0 : (i - from) / (SIGNAL_DAYS - 1 - from); }

  var pumps = [];
  for (var i = 1; i <= 24; i++) {
    var id = 'P-' + (100 + i);
    var s = STORY[id] || {};
    var vendor = VENDORS[Math.floor((i - 1) / 8)];
    var dist = DISTRICTS[(i - 1) % 6];
    var m = MODELS[Math.floor(rnd() * MODELS.length)];
    var hoursPerDay = U.round(r(6, 10), 1);
    var load = r(0.76, 0.9);
    var baseKwh = m.kw * hoursPerDay * load;

    // Installation date
    var install;
    if (s.newPump) install = new Date(2026, 10, 27);
    else install = U.addDays(U.TODAY, -Math.round((s.ageY || r(0.9, 7.4)) * 365));
    var ageDays = U.daysBetween(install, U.TODAY);
    var status = STATUS[id] || 'Running';

    // --- 30-day signals ---------------------------------------------------
    var ratedA = m.kw * 1.86; // ≈ full-load amps at 415 V
    var ratedQ = m.kw * 4.2; // nominal flow, m³/h
    var v = { L1: [], L2: [], L3: [] }, current = [], flow = [], pf = [], trips = [], starts = [];
    var pfBase = r(0.87, 0.93);
    var startsBase = s.starts ? s.startsPrev : U.round(r(3, 7), 1);
    for (var d = 0; d < SIGNAL_DAYS; d++) {
      var off = status === 'Offline' && d >= SIGNAL_DAYS - 2;
      var cf = 1, qf = 1;
      if (s.wear) { cf = lin(1, 1.13, ramp(d, 0)); qf = lin(1, 0.86, ramp(d, 0)); }
      if (s.bore) { cf = lin(1, 0.88, ramp(d, 0)); qf = lin(1, 0.8, ramp(d, 0)); }
      var l3 = 413;
      if (s.imbalance) l3 = lin(413, 362, ramp(d, 10));
      v.L1.push(off ? null : U.round(413 * noise(0.006), 1));
      v.L2.push(off ? null : U.round(411 * noise(0.006), 1));
      v.L3.push(off ? null : U.round(l3 * noise(0.006), 1));
      current.push(off ? null : U.round(ratedA * 0.82 * cf * noise(0.012), 2));
      flow.push(off ? null : U.round(ratedQ * qf * noise(0.012), 1));
      pf.push(off ? null : U.round((s.pfDrop ? lin(0.9, 0.79, ramp(d, 6)) : pfBase) * noise(0.006), 3));
      var st = s.starts ? lin(s.startsPrev, s.starts, ramp(d, 0)) : startsBase;
      starts.push(off ? null : Math.max(1, Math.round(st * noise(0.12))));
      var t = 0;
      if (s.trips) t = s.trips.indexOf(d) >= 0 ? 1 : 0;
      else if (!off && rnd() < 0.015) t = 1;
      trips.push(off ? null : t);
    }

    // --- 91 days of daily kWh (history) -------------------------------------
    var kwh = [];
    for (var k = 0; k < HISTORY_DAYS; k++) {
      var date = U.addDays(HISTORY_START, k);
      if (date < install) { kwh.push(null); continue; }
      var sig = k - (HISTORY_DAYS - SIGNAL_DAYS); // index into 30-day window
      if (status === 'Offline' && k >= HISTORY_DAYS - 2) { kwh.push(null); continue; }
      if (status === 'Stopped' && k === HISTORY_DAYS - 1) { kwh.push(0); continue; }
      var season = 1 + 0.07 * (k / HISTORY_DAYS) + 0.02 * Math.sin((2 * Math.PI * k) / 45);
      var val = baseKwh * WEEKDAY[date.getDay()] * season * noise(0.04);
      if (sig >= 0 && (s.wear || s.bore)) val *= current[sig] / (ratedA * 0.82);
      if (s.overBaseline && k >= HISTORY_DAYS - 10) {
        var j = k - (HISTORY_DAYS - 10);
        val *= j === 0 ? 1.2 : j === 1 ? 1.32 : 1 + s.overBaseline;
      }
      kwh.push(U.round(val, 1));
    }

    // --- Health score and its 30-day trend ----------------------------------
    var health = null, healthTrend = null, tripRisk = null, tripRiskPrev = null, serviceDays = null;
    if (!s.newPump) {
      health = s.health || Math.round(r(72, 94));
      var hStart = s.healthStart || health + r(-3, 3);
      healthTrend = [];
      for (var h = 0; h < SIGNAL_DAYS; h++) {
        var hv = h === SIGNAL_DAYS - 1 ? health : lin(hStart, health, h / (SIGNAL_DAYS - 1)) + r(-1.2, 1.2);
        healthTrend.push(Math.round(U.clamp(hv, 0, 100)));
      }
      tripRisk = s.trip || ri(4, 30);
      tripRiskPrev = s.tripPrev || U.clamp(tripRisk + ri(-4, 4), 2, 40);
      serviceDays = s.serviceDays || ri(30, 118);
    }
    var runSinceService = serviceDays === null ? null : Math.round(SERVICE_INTERVAL_H - serviceDays * hoursPerDay);

    pumps.push({
      id: id,
      vendorId: vendor.id,
      vendorName: vendor.name,
      zone: dist.zone,
      district: dist.name,
      model: m.model,
      ratedKw: m.kw,
      ratedA: U.round(ratedA, 1),
      installDate: install,
      ageDays: ageDays,
      status: status,
      lastSeen: status === 'Offline' ? new Date(2026, 10, 28, 22, 14) : new Date(2026, 10, 30, 23, 55),
      hoursPerDay: hoursPerDay,
      isNew: !!s.newPump,
      dataDays: kwh.filter(function (x) { return x !== null; }).length,
      kwh: kwh,
      signals: { voltage: v, current: current, flow: flow, pf: pf, trips: trips, starts: starts },
      health: health,
      healthTrend: healthTrend,
      tripRisk: tripRisk,
      tripRiskPrev: tripRiskPrev,
      serviceDays: serviceDays,
      runSinceService: runSinceService,
      serviceIntervalH: SERVICE_INTERVAL_H,
      runtimeHours: Math.round(ageDays * hoursPerDay * 0.93),
      startsPerDay: s.newPump ? null : U.round(U.mean(starts.slice(-7)), 1)
    });
  }

  /* --- Derived metrics (computed once; every screen reads these) ---------- */
  function first7(a) { return U.mean(a.slice(0, 7)); }
  function last7(a) { return U.mean(a.slice(-7)); }

  pumps.forEach(function (p) {
    var sg = p.signals;
    if (p.isNew) {
      p.derived = null;
      p.forecast = null;
      p.rul = null;
      return;
    }
    // Phase voltage imbalance (NEMA style: max deviation from mean / mean)
    var imb = [];
    for (var d = 0; d < SIGNAL_DAYS; d++) {
      var a = sg.voltage.L1[d], b = sg.voltage.L2[d], c = sg.voltage.L3[d];
      if (a === null) { imb.push(null); continue; }
      var avg = (a + b + c) / 3;
      imb.push(U.round((Math.max(Math.abs(a - avg), Math.abs(b - avg), Math.abs(c - avg)) / avg) * 100, 2));
    }
    // Consumption vs the pump’s own baseline (days −70..−11), weekday-normalised
    var n = p.kwh.length;
    var recent = [], base = [];
    for (var k = 0; k < n; k++) {
      var val = p.kwh[k];
      if (val === null) continue;
      var wd = U.addDays(HISTORY_START, k).getDay();
      var norm = val / WEEKDAY[wd];
      if (k >= n - 10) recent.push(norm);
      else if (k >= n - 70) base.push(norm);
    }
    var baseline = U.mean(base);
    var overBaselinePct = baseline ? ((U.mean(recent) - baseline) / baseline) * 100 : null;

    p.derived = {
      imbalanceSeries: imb,
      imbalancePct: U.round(last7(imb), 1),
      imbalancePrevPct: U.round(first7(imb), 1),
      l3ChangePct: U.pctChange(last7(sg.voltage.L3), first7(sg.voltage.L3)),
      currentChangePct: U.pctChange(last7(sg.current), first7(sg.current)),
      flowChangePct: U.pctChange(last7(sg.flow), first7(sg.flow)),
      pfNow: U.round(last7(sg.pf), 2),
      pfPrev: U.round(first7(sg.pf), 2),
      startsNow: U.round(last7(sg.starts), 1),
      startsPrev: U.round(first7(sg.starts), 1),
      tripsLast14: U.sum(sg.trips.slice(-14)) || 0,
      tripsLast30: U.sum(sg.trips) || 0,
      baselineDaily: baseline,
      overBaselinePct: overBaselinePct === null ? null : U.round(overBaselinePct, 1),
      healthChangePct: U.pctChange(p.health, p.healthTrend[0])
    };

    // Forecast: weekday profile of the last 28 days, gentle seasonal lift,
    // and a confidence range that widens with distance.
    var prof = [[], [], [], [], [], [], []];
    for (var q = n - 28; q < n; q++) {
      if (p.kwh[q] === null || p.kwh[q] === 0) continue;
      prof[U.addDays(HISTORY_START, q).getDay()].push(p.kwh[q]);
    }
    var allDays = [].concat.apply([], prof);
    var fallback = U.mean(allDays);
    var mean = [], lo = [], hi = [];
    for (var f = 1; f <= FORECAST_DAYS; f++) {
      var dt = U.addDays(U.TODAY, f);
      var wdv = U.mean(prof[dt.getDay()]) || fallback;
      var mu = wdv * (1 + 0.0007 * f);
      var band = Math.min(0.25, 0.05 + 0.0025 * f);
      mean.push(U.round(mu, 1));
      lo.push(U.round(mu * (1 - band), 1));
      hi.push(U.round(mu * (1 + band), 1));
    }
    p.forecast = { mean: mean, lo: lo, hi: hi };

    // Remaining useful life — always a range, always indicative.
    var ageMonths = p.ageDays / 30.44;
    var mid = Math.max(6, DESIGN_LIFE_MONTHS - ageMonths) * U.clamp(p.health / 85, 0.2, 1.1);
    var low = Math.max(3, Math.floor(mid * 0.8));
    var high = Math.ceil(mid * 1.2);
    if (high - low < 6) high = low + 6;
    p.rul = {
      lowMonths: low,
      highMonths: high,
      label: low >= 36 ? Math.floor(low / 12) + '–' + Math.ceil(high / 12) + ' years' : low + '–' + high + ' months'
    };
  });

  B.data = {
    VENDORS: VENDORS,
    ZONES: ZONES,
    DISTRICTS: DISTRICTS,
    HISTORY_START: HISTORY_START,
    HISTORY_DAYS: HISTORY_DAYS,
    SIGNAL_DAYS: SIGNAL_DAYS,
    FORECAST_DAYS: FORECAST_DAYS,
    TARIFF: 6.5, // ₹/kWh — placeholder, cost estimate is TBC
    pumps: pumps,
    byId: pumps.reduce(function (o, p) { o[p.id] = p; return o; }, {}),
    historyDate: function (k) { return U.addDays(HISTORY_START, k); },
    forecastDate: function (f) { return U.addDays(U.TODAY, f + 1); },
    signalDate: function (d) { return U.addDays(U.TODAY, d - (SIGNAL_DAYS - 1)); }
  };
})(window.BCH);
