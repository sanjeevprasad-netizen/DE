/* ==========================================================================
   insights.js — simple, explainable rules + plain-language templates.
   No machine learning here: the point is to demonstrate the experience.
   Every insight uses exactly this shape:
   { id, pumpId, type, category, title, description, confidence, trend,
     impact, severity, recommendedAction, contributingFactors, timestamp, state }
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util;
  var D = B.data;

  var SEV_RANK = { high: 3, medium: 2, low: 1 };
  var list = [];
  var signalFor = {}; // insight id → which chart to show on the detail page
  var outlookHint = {}; // pumpId → [{rank, issue, cause, window}]

  function pct(n) { return Math.abs(Math.round(n)) + '%'; }
  function last30(p) { return U.sum(p.kwh.slice(-30)); }
  function prev30(p) { return U.sum(p.kwh.slice(-60, -30)); }
  function stamp(hoursAgo) { return U.isoLocal(new Date(U.TODAY.getTime() + (23 * 60 + 40 - hoursAgo * 60) * 60000)); }

  function add(p, o, signal, hint) {
    var ins = {
      id: 'INS-' + String(list.length + 1).padStart(3, '0'),
      pumpId: p.id,
      type: o.type,
      category: o.category,
      title: o.title,
      description: o.description,
      confidence: Math.round(U.clamp(o.confidence, 50, 97)),
      trend: o.trend === null || o.trend === undefined ? 0 : Math.round(o.trend),
      impact: o.impact,
      severity: o.severity,
      recommendedAction: o.recommendedAction,
      contributingFactors: o.contributingFactors.slice(0, 3),
      timestamp: o.timestamp,
      state: o.state || 'new'
    };
    list.push(ins);
    signalFor[ins.id] = signal;
    if (hint) {
      hint.severity = ins.severity;
      hint.insightId = ins.id;
      hint.confidence = ins.confidence;
      (outlookHint[p.id] = outlookHint[p.id] || []).push(hint);
    }
  }

  D.pumps.forEach(function (p, idx) {
    if (p.isNew) return; // not enough data — no predictions
    var d = p.derived;
    var mins = idx * 0.35;

    /* Rule 1 — phase voltage imbalance (electrical anomaly) */
    if (d.imbalancePct > 4) {
      add(p, {
        type: 'anomaly', category: 'maintenance',
        title: 'Phase voltage imbalance',
        description: 'The three supply phases are no longer balanced. Phase L3 has dropped to about ' + Math.round(U.mean(p.signals.voltage.L3.slice(-7))) + ' V while L1 and L2 stay near 412 V, giving a ' + d.imbalancePct + '% imbalance. A month ago it was ' + d.imbalancePrevPct + '%.',
        confidence: 70 + d.imbalancePct * 3,
        trend: d.l3ChangePct,
        impact: 'The motor runs hotter and draws uneven current, which raises the chance of an overload or single-phasing trip and can damage the windings.',
        severity: d.imbalancePct > 6 ? 'high' : 'medium',
        recommendedAction: 'Ask an electrician to check the L3 supply, the starter contacts and cable terminations within 48 hours. If the imbalance stays above 5%, run the pump only under supervision.',
        contributingFactors: [
          'L3 voltage down ' + pct(d.l3ChangePct) + ' over the last 3 weeks',
          'Imbalance ' + d.imbalancePct + '% (safe limit about 2%)',
          d.tripsLast30 + ' overload trips in the last 30 days'
        ],
        timestamp: stamp(2 + mins)
      }, 'voltage', { rank: 5, issue: 'Overload or single-phasing trip', cause: 'Supply phase imbalance on L3' });
    }

    /* Rule 2 — trip risk in the next 7 days */
    if (p.tripRisk >= 60) {
      var dry = d.imbalancePct <= 4;
      add(p, {
        type: 'prediction', category: 'maintenance',
        title: (dry ? 'Dry-run trip' : 'Overload trip') + ' likely in the next 7 days',
        description: 'Based on recent trips and how the pump has been running, there is a ' + p.tripRisk + '% chance of ' + (dry ? 'a dry-run trip' : 'an overload or single-phasing trip') + ' in the next 7 days. Last month this was ' + p.tripRiskPrev + '%.',
        confidence: 50 + p.tripRisk * 0.4,
        trend: U.pctChange(p.tripRisk, p.tripRiskPrev),
        impact: dry
          ? 'Repeated dry running can overheat the seals and damage the impeller; each trip also interrupts supply to the area.'
          : 'An unplanned stoppage interrupts water supply and adds stress to an already overheating motor.',
        severity: p.tripRisk >= 80 ? 'high' : 'medium',
        recommendedAction: dry
          ? 'Check the water level and the dry-run sensor setting. Consider adding an on-delay so the pump starts only after the source has recovered.'
          : 'Fix the supply imbalance first (see the related voltage insight), then reset the overload setting to the motor’s rated current.',
        contributingFactors: dry
          ? [d.tripsLast14 + ' dry-run trips in the last 14 days', 'Trips cluster in the first minutes after start-up', 'Trip risk up from ' + p.tripRiskPrev + '% last month']
          : [d.tripsLast30 + ' overload trips in the last 30 days', 'Phase imbalance of ' + d.imbalancePct + '%', 'Health score in the Critical band'],
        timestamp: stamp(3 + mins)
      }, 'trips', { rank: 4, issue: dry ? 'Dry-run trip' : 'Overload trip', cause: dry ? 'Low water at start-up' : 'Supply phase imbalance on L3', window: 'within 7 days' });
    }

    /* Rule 3 — rising current + falling flow ⇒ probable pump wear */
    if (d.currentChangePct > 5 && d.flowChangePct < -5) {
      add(p, {
        type: 'correlation', category: 'maintenance',
        title: 'Probable pump wear',
        description: 'The motor is drawing ' + pct(d.currentChangePct) + ' more current while delivering ' + pct(d.flowChangePct) + ' less water than a month ago. When both move in opposite directions like this, the usual reason is a worn impeller or bearings.',
        confidence: 60 + (d.currentChangePct - d.flowChangePct) * 0.6,
        trend: d.currentChangePct,
        impact: 'The pump uses more electricity for less water, and the wear usually gets faster over time.',
        severity: 'medium',
        recommendedAction: 'Plan an inspection of the impeller, wear rings and bearings at the next service visit (due in about ' + p.serviceDays + ' days).',
        contributingFactors: [
          'Current up ' + pct(d.currentChangePct) + ' vs last month',
          'Flow down ' + pct(d.flowChangePct) + ' vs last month',
          'Supply voltage stable, so the cause is likely mechanical'
        ],
        timestamp: stamp(5 + mins)
      }, 'current-flow', { rank: 3, issue: 'Impeller or bearing wear', cause: 'Current rising while flow falls' });
    }

    /* Rule 4 — falling flow + falling current ⇒ probable bore water decline */
    if (d.currentChangePct < -5 && d.flowChangePct < -8) {
      add(p, {
        type: 'correlation', category: 'maintenance',
        title: 'Probable bore water decline',
        description: 'Both flow (down ' + pct(d.flowChangePct) + ') and current (down ' + pct(d.currentChangePct) + ') have fallen together over the last month. This pattern points to less water reaching the pump rather than a fault in the pump itself.',
        confidence: 58 + Math.abs(d.flowChangePct) * 0.8,
        trend: d.flowChangePct,
        impact: 'Less water is delivered, and if the level keeps falling the pump may start dry running.',
        severity: 'medium',
        recommendedAction: 'Measure the water level in the bore. If it has dropped, consider lowering the pump setting or reducing running hours. No mechanical repair is needed yet.',
        contributingFactors: [
          'Flow down ' + pct(d.flowChangePct) + ' vs last month',
          'Current down ' + pct(d.currentChangePct) + ' at the same time',
          'No rise in trips or temperature so far'
        ],
        timestamp: stamp(6 + mins)
      }, 'current-flow', { rank: 3, issue: 'Low water at source', cause: 'Flow and current falling together' });
    }

    /* Rule 5 — consumption well above the pump’s own baseline */
    if (d.overBaselinePct !== null && d.overBaselinePct > 20) {
      add(p, {
        type: 'anomaly', category: 'consumption',
        title: 'Using ' + pct(d.overBaselinePct) + ' more electricity than usual',
        description: 'For the last 10 days this pump has used about ' + pct(d.overBaselinePct) + ' more electricity than its own normal level for the same days of the week. Its running pattern has not changed enough to explain it.',
        confidence: 70 + d.overBaselinePct * 0.5,
        trend: U.pctChange(last30(p), prev30(p)),
        impact: 'About ' + U.fmtNum(Math.round(d.baselineDaily * d.overBaselinePct / 100 * 30)) + ' extra kWh a month if it continues.',
        severity: d.overBaselinePct > 30 ? 'medium' : 'low',
        recommendedAction: 'Check whether the run schedule or on-delay was changed recently. If not, inspect for a partly closed valve or a blockage in the delivery line.',
        contributingFactors: [
          'Last 10 days ' + pct(d.overBaselinePct) + ' above this pump’s usual level',
          'Rise started suddenly on ' + U.fmtDateShort(D.historyDate(D.HISTORY_DAYS - 10)),
          'Run hours roughly unchanged'
        ],
        timestamp: stamp(4 + mins)
      }, 'kwh-baseline', { rank: 2, issue: 'Running harder than usual', cause: 'Consumption above its own baseline' });
    }

    /* Rule 6 — service due within 14 days */
    if (p.serviceDays <= 14) {
      add(p, {
        type: 'prediction', category: 'maintenance',
        title: 'Service due in about ' + p.serviceDays + ' days',
        description: 'This pump has run ' + U.fmtNum(p.runSinceService) + ' hours since its last service. At its current usage it will reach the ' + U.fmtNum(p.serviceIntervalH) + '-hour service interval in about ' + p.serviceDays + ' days.',
        confidence: 92 - p.serviceDays * 1.4,
        trend: U.pctChange(last30(p), prev30(p)),
        impact: 'Servicing on time keeps efficiency up and avoids the more costly repairs that follow skipped services.',
        severity: p.serviceDays <= 7 ? 'medium' : 'low',
        recommendedAction: 'Book a service visit for the week of ' + U.fmtDateShort(U.addDays(U.TODAY, Math.max(1, p.serviceDays - 3))) + '.',
        contributingFactors: [
          U.fmtNum(p.runSinceService) + ' of ' + U.fmtNum(p.serviceIntervalH) + ' run-hours used',
          'Averaging ' + p.hoursPerDay + ' run-hours a day',
          p.startsPerDay + ' starts a day'
        ],
        timestamp: stamp(8 + mins)
      }, 'service', { rank: 1, issue: 'Routine service', cause: 'Service interval reached' });
    }

    /* Rule 7 — health / lifespan */
    if (p.health < 40 || d.healthChangePct < -15) {
      var crit = p.health < 40;
      add(p, {
        type: 'prediction', category: 'lifespan',
        title: crit ? 'Health in the Critical band' : 'Health score falling steadily',
        description: 'The health score has moved from ' + p.healthTrend[0] + ' to ' + p.health + ' in 30 days. At this rate the indicative remaining life is ' + p.rul.label + ', shorter than expected for a pump of this age.',
        confidence: 62 + Math.abs(d.healthChangePct) * 0.4,
        trend: d.healthChangePct,
        impact: 'Earlier replacement may need to be budgeted if the underlying issues are not fixed.',
        severity: crit ? 'high' : 'medium',
        recommendedAction: crit
          ? 'Resolve the open electrical and maintenance insights first, then reassess. Start planning for a replacement motor as a fallback.'
          : 'Address the open maintenance insight for this pump; the health score should recover after repair.',
        contributingFactors: [
          'Health down ' + pct(d.healthChangePct) + ' in 30 days',
          (d.tripsLast30 ? d.tripsLast30 + ' trips in 30 days' : 'Electrical stress above normal'),
          'Pump age ' + (p.ageDays / 365).toFixed(1) + ' years'
        ],
        timestamp: stamp(10 + mins)
      }, 'health', null);
    }

    /* Rule 8 — frequent starts shorten motor life */
    if (d.startsNow > 9.5) {
      add(p, {
        type: 'anomaly', category: 'lifespan',
        title: 'Frequent starts are wearing the motor',
        description: 'The pump now starts about ' + d.startsNow + ' times a day, up from ' + d.startsPrev + ' a month ago. Each start puts extra stress on the motor windings and the starter contacts.',
        confidence: 66 + (d.startsNow - d.startsPrev) * 2.5,
        trend: U.pctChange(d.startsNow, d.startsPrev),
        impact: 'Frequent starting can shorten the motor’s life and the starter’s contact life.',
        severity: d.startsNow > 12 ? 'medium' : 'low',
        recommendedAction: 'Review the run schedule and on-delay so the pump runs in fewer, longer cycles.',
        contributingFactors: [
          d.startsNow + ' starts a day (typical is 3 to 7)',
          'Up ' + pct(U.pctChange(d.startsNow, d.startsPrev)) + ' vs last month'
        ],
        timestamp: stamp(12 + mins)
      }, 'starts', { rank: 0, issue: 'Starter and winding wear', cause: 'Frequent starts' });
    }

    /* Rule 9 — low power factor */
    if (d.pfNow < 0.82) {
      add(p, {
        type: 'anomaly', category: 'consumption',
        title: 'Power factor has dropped',
        description: 'The power factor has fallen from ' + d.pfPrev.toFixed(2) + ' to ' + d.pfNow.toFixed(2) + '. The pump draws more current than it needs for the same work.',
        confidence: 74,
        trend: U.pctChange(d.pfNow, d.pfPrev),
        impact: 'Higher current and possible power factor penalties on the electricity bill.',
        severity: 'low',
        recommendedAction: 'Check the capacitor bank at the starter panel and replace any failed capacitors.',
        contributingFactors: [
          'Power factor ' + d.pfNow.toFixed(2) + ' (expected 0.85 or above)',
          'Decline started about 3 weeks ago'
        ],
        timestamp: stamp(30 + mins),
        state: 'acknowledged'
      }, 'pf', { rank: 0, issue: 'Low power factor', cause: 'Capacitor bank fault likely' });
    }
  });

  /* --- Component-level rules (use the asset model in assets-data.js) ---- */
  D.pumps.forEach(function (p, idx) {
    if (p.isNew) return;
    var a = B.assets.get(p.id), d = p.derived, mins = idx * 0.35;
    var sub = function (ck, sk) { return a.byKey[ck].subs.filter(function (x) { return x.key === sk; })[0]; };

    var con = sub('starter', 'contactor');
    if (con.health < 45 && d.startsNow > 9.5) {
      add(p, {
        type: 'prediction', category: 'lifespan',
        title: 'Starter contactor wearing out',
        description: 'The contactor in the starter switches the motor on and off about ' + d.startsNow + ' times a day. Its health has fallen to ' + con.health + ', and its indicative remaining life is ' + con.life + '. ' + (con.lastReplaced ? 'It was last replaced on ' + U.fmtDate(con.lastReplaced) + '.' : 'It is still the original part.'),
        confidence: 72,
        trend: U.pctChange(a.byKey.starter.health, a.byKey.starter.series.hist[0]),
        impact: 'A worn contactor can fail to start the pump or chatter, which also damages the motor windings.',
        severity: 'medium',
        recommendedAction: 'Replace the contactor at the next service (in about ' + p.serviceDays + ' days) and reduce the number of daily starts.',
        contributingFactors: [d.startsNow + ' starts a day (typical is 3 to 7)', 'Contactor health ' + con.health + ' / 100', con.lastReplacedLabel],
        timestamp: stamp(9 + mins)
      }, 'component:starter', null);
    }

    var win = sub('motor', 'winding');
    if (win.health < 30 && d.imbalancePct > 4) {
      add(p, {
        type: 'prediction', category: 'lifespan',
        title: 'Motor winding under stress',
        description: 'Running on an unbalanced supply is heating one phase of the motor winding more than the others. The winding’s health is now ' + win.health + ', with an indicative remaining life of ' + win.life + '.',
        confidence: 70,
        trend: U.pctChange(a.byKey.motor.health, a.byKey.motor.series.hist[0]),
        impact: 'Winding insulation that overheats repeatedly can fail suddenly, which usually means a motor rewind or replacement.',
        severity: 'medium',
        recommendedAction: 'Fix the supply imbalance first, then have the winding insulation tested (megger test) at the next visit.',
        contributingFactors: ['Phase imbalance ' + d.imbalancePct + '%', 'Temperature rise above 40 °C while running', 'Winding health ' + win.health + ' / 100'],
        timestamp: stamp(7 + mins)
      }, 'component:motor', null);
    }

    var seal = sub('pumpEnd', 'seals');
    if (seal.health < 35 && d.tripsLast14 >= 3) {
      add(p, {
        type: 'prediction', category: 'lifespan',
        title: 'Pump seals wearing from dry running',
        description: 'Each dry-run start heats the seals and wear rings. After ' + d.tripsLast14 + ' dry-run trips in two weeks, their health is ' + seal.health + ' and the indicative remaining life is ' + seal.life + '.',
        confidence: 68,
        trend: U.pctChange(a.byKey.pumpEnd.health, a.byKey.pumpEnd.series.hist[0]),
        impact: 'Worn seals let water bypass the impeller, so the pump delivers less water for the same electricity.',
        severity: 'medium',
        recommendedAction: 'Stop the dry starts first (see the trip insight), then inspect the seals and wear rings at the next service.',
        contributingFactors: [d.tripsLast14 + ' dry-run trips in 14 days', 'Low flow in the first minutes after each start', seal.lastReplacedLabel],
        timestamp: stamp(11 + mins)
      }, 'component:pumpEnd', null);
    }

    var comm = sub('iot', 'comm');
    if (comm.health < 45) {
      add(p, {
        type: 'anomaly', category: 'maintenance',
        title: 'IoT unit losing signal',
        description: 'The IoT unit’s mobile signal weakened over the past week before the pump stopped reporting on ' + U.fmtDate(p.lastSeen) + '. Without readings, no new predictions can be made for this pump.',
        confidence: 80,
        trend: -38,
        impact: 'Faults on this pump will go unnoticed until the unit reconnects.',
        severity: 'medium',
        recommendedAction: 'Check the antenna and SIM, and consider an external antenna if this site has weak coverage.',
        contributingFactors: ['Signal strength fell below 40%', 'No readings since ' + U.fmtDateShort(p.lastSeen), comm.lastReplacedLabel],
        timestamp: stamp(26 + mins)
      }, 'signal', null);
    }
  });

  /* Which component each insight relates to (for “View component” links). */
  var componentFor = {};
  list.forEach(function (i) {
    var k = signalFor[i.id];
    componentFor[i.id] =
      k.indexOf('component:') === 0 ? k.split(':')[1] :
      k === 'voltage' || k === 'starts' || k === 'pf' ? 'starter' :
      k === 'trips' ? (/Dry-run/.test(i.title) ? 'pumpEnd' : 'starter') :
      k === 'current-flow' || k === 'kwh-baseline' ? 'pumpEnd' :
      k === 'signal' ? 'iot' : null;
  });

  /* --- Maintenance outlook row per pump (derived from the same rules) ---- */
  function outlook(p) {
    if (p.isNew) return null;
    var hints = (outlookHint[p.id] || []).slice().sort(function (a, b) {
      return SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.rank - a.rank;
    });
    var top = hints[0];
    var sev = top ? top.severity : 'low';
    if (p.tripRisk >= 40 && SEV_RANK[sev] < 2) sev = 'medium';
    var issue = top ? top.issue : 'Routine service';
    var urgent = hints.filter(function (h) { return h.window; })[0];
    var window = urgent ? urgent.window : 'in ~' + p.serviceDays + ' days';
    return {
      pumpId: p.id,
      issue: issue,
      window: window,
      windowDays: urgent ? 7 : p.serviceDays,
      serviceDays: p.serviceDays,
      tripRisk: p.tripRisk,
      priority: sev,
      cause: top ? top.cause : 'Normal wear',
      insightId: top ? top.insightId : null,
      confidence: top ? top.confidence : Math.round(84 - p.serviceDays * 0.15)
    };
  }

  /* --- State history (lifecycle: new → acknowledged → resolved) ---------- */
  var history = {};
  list.forEach(function (i) {
    history[i.id] = [{ state: 'new', at: i.timestamp, by: 'System' }];
    if (i.state === 'acknowledged') history[i.id].push({ state: 'acknowledged', at: U.isoLocal(new Date(new Date(i.timestamp).getTime() + 5 * 3600000)), by: 'Vendor user' });
  });

  B.insights = {
    all: list,
    byId: list.reduce(function (o, i) { o[i.id] = i; return o; }, {}),
    signalFor: signalFor,
    componentFor: componentFor,
    history: history,
    outlook: outlook,
    SEV_RANK: SEV_RANK,
    sortBySeverity: function (a, b) {
      return SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.confidence - a.confidence || (a.timestamp < b.timestamp ? 1 : -1);
    }
  };
})(window.BCH);
