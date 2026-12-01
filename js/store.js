/* ==========================================================================
   store.js — single source of UI state + selectors.
   Role scoping lives in ONE place (accessiblePumps) so a Vendor can never
   see another vendor’s pumps on any screen.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, D = B.data, I = B.insights;

  var state = {
    user: null, // signed-in demo account (see auth.js)
    role: 'bch', // 'vendor' | 'bch' — set from the account at sign-in
    vendorId: '', // the vendor’s own id when role = vendor
    filters: { zone: '', district: '', status: '', vendor: '' },
    overview: { tab: 'open', category: '', page: 1 },
    consumption: { period: 'day', cost: false, pumpId: '', page: 1, zoneOpen: false },
    maintenance: { sort: 'priority', dir: 'desc', priority: '', q: '', page: 1, view: 'table' },
    assets: { sort: 'health', dir: 'asc', band: '', page: 1 },
    asset: { reading: 'voltage', range: '24h', allJobs: false }
  };
  var PAGED = ['overview', 'consumption', 'maintenance', 'assets'];
  function resetPages() { PAGED.forEach(function (k) { state[k] = Object.assign({}, state[k], { page: 1 }); }); }

  var listeners = [];

  function emit() { listeners.forEach(function (fn) { fn(state); }); }

  var S = (B.store = {
    get: function () { return state; },
    on: function (fn) { listeners.push(fn); },
    set: function (patch) {
      Object.keys(patch).forEach(function (k) {
        if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) && state[k] && typeof state[k] === 'object') {
          state[k] = Object.assign({}, state[k], patch[k]);
        } else state[k] = patch[k];
      });
      emit();
    },
    signIn: function (user) {
      state.user = user;
      state.role = user.role;
      state.vendorId = user.vendorId;
      state.filters = { zone: '', district: '', status: '', vendor: '' };
      state.overview = { tab: 'open', category: '', page: 1 };
      state.consumption = { period: 'day', cost: false, pumpId: '', page: 1, zoneOpen: false };
      state.maintenance = { sort: 'priority', dir: 'desc', priority: '', q: '', page: 1, view: 'table' };
      state.assets = { sort: 'health', dir: 'asc', band: '', page: 1 };
      state.asset = { reading: 'voltage', range: '24h', allJobs: false };
      emit();
    },
    signOut: function () {
      state.user = null;
      emit();
    },
    setFilters: function (patch) {
      state.filters = Object.assign({}, state.filters, patch);
      resetPages();
      emit();
    },
    resetFilters: function () {
      state.filters = { zone: '', district: '', status: '', vendor: '' };
      resetPages();
      emit();
    },
    setInsightState: function (id, next) {
      var ins = I.byId[id];
      if (!ins || ins.state === next) return;
      ins.state = next;
      var hist = I.history[id];
      // Never show an action earlier than the previous step of the history.
      var prevAt = new Date(hist[hist.length - 1].at).getTime();
      var at = new Date(Math.max(Date.now(), prevAt + 60000));
      hist.push({ state: next, at: U.isoLocal(at), by: state.user ? state.user.name : 'User' });
      emit();
    }
  });

  /* ---------------- Selectors ---------------- */
  var sel = (B.sel = {});

  /* Pumps this role is allowed to see (access control). */
  sel.accessiblePumps = function () {
    if (state.role === 'vendor') return D.pumps.filter(function (p) { return p.vendorId === state.vendorId; });
    return D.pumps.slice();
  };
  sel.canSee = function (pumpId) {
    return sel.accessiblePumps().some(function (p) { return p.id === pumpId; });
  };
  /* Accessible pumps narrowed by the filter bar. */
  sel.visiblePumps = function () {
    var f = state.filters;
    return sel.accessiblePumps().filter(function (p) {
      return (!f.zone || p.zone === f.zone) &&
        (!f.district || p.district === f.district) &&
        (!f.status || p.status === f.status) &&
        (!f.vendor || state.role !== 'bch' || p.vendorId === f.vendor);
    });
  };
  sel.visibleIds = function () {
    var o = {};
    sel.visiblePumps().forEach(function (p) { o[p.id] = true; });
    return o;
  };
  sel.insightsFor = function (pumps) {
    var ids = {};
    pumps.forEach(function (p) { ids[p.id] = true; });
    return I.all.filter(function (i) { return ids[i.pumpId]; }).sort(I.sortBySeverity);
  };
  sel.openInsights = function (pumps) {
    return sel.insightsFor(pumps).filter(function (i) { return i.state !== 'resolved'; });
  };
  sel.vendorName = function (id) {
    var v = D.VENDORS.filter(function (x) { return x.id === id; })[0];
    return v ? v.name : '';
  };
  sel.scopeLabel = function () {
    var base = state.role === 'vendor' ? sel.vendorName(state.vendorId) : (state.filters.vendor ? sel.vendorName(state.filters.vendor) : 'All vendors');
    return base;
  };

  /* Shared definitions — one place so every screen agrees. */
  sel.band = function (score) {
    if (score === null || score === undefined) return { key: 'none', label: 'Collecting data' };
    if (score >= 70) return { key: 'good', label: 'Good' };
    if (score >= 40) return { key: 'watch', label: 'Watch' };
    return { key: 'critical', label: 'Critical' };
  };
  sel.isAtRisk = function (p) { return !p.isNew && (p.tripRisk >= 60 || p.health < 40); };
  sel.isServiceDue = function (p) { return !p.isNew && p.serviceDays <= 14; };

  sel.kpis = function (pumps) {
    var live = pumps.filter(function (p) { return !p.isNew; });
    var fc = 0, last = 0;
    live.forEach(function (p) {
      fc += U.sum(p.forecast.mean.slice(0, 30)) || 0;
      last += U.sum(p.kwh.slice(-30)) || 0;
    });
    var hNow = U.mean(live.map(function (p) { return p.health; }));
    var hPrev = U.mean(live.map(function (p) { return p.healthTrend[0]; }));
    return {
      forecast30: fc,
      last30: last,
      forecastChange: U.pctChange(fc, last),
      atRisk: live.filter(sel.isAtRisk),
      serviceDue: live.filter(sel.isServiceDue),
      avgHealth: hNow === null ? null : Math.round(hNow),
      avgHealthPrev: hPrev === null ? null : Math.round(hPrev),
      livePumps: live,
      newPumps: pumps.filter(function (p) { return p.isNew; })
    };
  };

  sel.byVendor = function () {
    var f = state.filters;
    return D.VENDORS.map(function (v) {
      var pumps = D.pumps.filter(function (p) {
        return p.vendorId === v.id && (!f.zone || p.zone === f.zone) && (!f.district || p.district === f.district) && (!f.status || p.status === f.status);
      });
      var k = sel.kpis(pumps);
      return {
        vendor: v,
        pumps: pumps.length,
        atRisk: k.atRisk.length,
        serviceDue: k.serviceDue.length,
        avgHealth: k.avgHealth,
        highOpen: sel.openInsights(pumps).filter(function (i) { return i.severity === 'high'; }).length,
        forecast30: k.forecast30
      };
    });
  };
})(window.BCH);
