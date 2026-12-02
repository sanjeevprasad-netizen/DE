/* ==========================================================================
   chatbot.js — “Insights assistant”: a floating chat with predefined
   questions. Answers are computed from the same data as every screen and
   respect the signed-in role (vendors only hear about their own pumps).
   Typed questions are matched to the same answers by keywords.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, S = B.store, sel = B.sel, D = B.data, I = B.insights, A = B.assets, esc = U.esc;

  var log = []; // [{from: 'bot'|'user', html}]
  var open = false;

  /* ---------------- helpers ---------------- */
  function mine() { return sel.accessiblePumps(); }
  function live() { return mine().filter(function (p) { return !p.isNew; }); }
  function scope() { var st = S.get(); return st.role === 'bch' ? 'across all vendors' : 'for ' + sel.vendorName(st.vendorId); }
  function pl(p) { return '<a href="#/assets/' + p.id + '" data-chat-link>' + p.id + '</a>'; }
  function il(i, text) { return '<a href="#/insight/' + i.id + '" data-chat-link>' + esc(text || i.title) + '</a>'; }
  function where(p) { return esc(p.district) + (S.get().role === 'bch' ? ', ' + esc(p.vendorName) : ''); }
  function list(items) { return '<ul class="chat-list">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function sevTag(s) { return '<span class="chat-sev ' + s + '">' + C.icon(s) + C.sevLabel(s) + '</span>'; }
  function currentPump() {
    var m = (location.hash || '').match(/#\/(assets|insight)\/([^/]+)/);
    if (!m) return null;
    var id = m[1] === 'insight' ? (I.byId[m[2]] || {}).pumpId : m[2];
    return id && sel.canSee(id) ? D.byId[id] : null;
  }

  /* ---------------- answers ---------------- */
  var Q = {
    attention: {
      q: 'Which pumps need attention right now?',
      a: function () {
        var pumps = live().filter(function (p) {
          return sel.isAtRisk(p) || sel.openInsights([p]).some(function (i) { return i.severity === 'high'; });
        }).sort(function (x, y) { return x.health - y.health; });
        if (!pumps.length) return 'Nothing urgent ' + scope() + '. No pump has a high-severity insight, a trip risk of 60% or more, or a Critical health score.';
        return pumps.length + ' ' + U.plural(pumps.length, 'pump needs', 'pumps need') + ' attention ' + scope() + ':' + list(pumps.map(function (p) {
          var top = sel.openInsights([p])[0];
          return pl(p) + ' (' + where(p) + '): health ' + p.health + ', trip risk ' + p.tripRisk + '%' + (top ? '. Top issue: ' + il(top) : '');
        })) + 'Open a pump to see its components and live readings.';
      },
      next: ['trip', 'pump', 'service']
    },
    trip: {
      q: 'Which pumps are likely to trip in the next 7 days?',
      a: function () {
        var pumps = live().filter(function (p) { return p.tripRisk >= 40; }).sort(function (x, y) { return y.tripRisk - x.tripRisk; });
        if (!pumps.length) return 'No pump ' + scope() + ' has a trip risk above 40% for the next 7 days.';
        return 'Highest trip risk for the next 7 days ' + scope() + ':' + list(pumps.map(function (p) {
          var o = I.outlook(p);
          return pl(p) + ': <strong>' + p.tripRisk + '%</strong> · ' + esc(o.issue) + ' (' + esc(o.cause.charAt(0).toLowerCase() + o.cause.slice(1)) + ')';
        })) + 'Anything above 80% is High priority on the Maintenance outlook.';
      },
      next: ['attention', 'service', 'health']
    },
    service: {
      q: 'Which services are due in the next 2 weeks?',
      a: function () {
        var pumps = live().filter(sel.isServiceDue).sort(function (x, y) { return x.serviceDays - y.serviceDays; });
        if (!pumps.length) return 'No services are due in the next 14 days ' + scope() + '.';
        return pumps.length + ' ' + U.plural(pumps.length, 'service is', 'services are') + ' due in the next 14 days ' + scope() + ':' + list(pumps.map(function (p) {
          return pl(p) + ' (' + where(p) + '): in about <strong>' + p.serviceDays + ' days</strong>, ' + U.fmtNum(p.runSinceService) + ' of ' + U.fmtNum(p.serviceIntervalH) + ' run-hours used';
        }));
      },
      next: ['maint', 'trip', 'attention']
    },
    forecast: {
      q: 'How much electricity will we use in the next 30 days?',
      a: function () {
        var k = sel.kpis(mine());
        var top = live().map(function (p) { return { p: p, v: U.sum(p.forecast.mean.slice(0, 30)) }; }).sort(function (x, y) { return y.v - x.v; }).slice(0, 3);
        return 'The forecast ' + scope() + ' is about <strong>' + U.fmtNum(k.forecast30) + ' kWh</strong> over the next 30 days, ' +
          (k.forecastChange >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(k.forecastChange)) + '% on the last 30 days. Biggest users:' +
          list(top.map(function (x) { return pl(x.p) + ': ' + U.fmtNum(x.v) + ' kWh'; })) +
          'See the <a href="#/consumption" data-chat-link>Consumption</a> page for the day-by-day forecast and its likely range.';
      },
      next: ['usual', 'attention', 'health']
    },
    usual: {
      q: 'Is any pump using more electricity than usual?',
      a: function () {
        var pumps = live().filter(function (p) { return p.derived.overBaselinePct > 20; });
        if (!pumps.length) return 'No. Every pump ' + scope() + ' is within 20% of its own usual level.';
        return list(pumps.map(function (p) {
          var ins = sel.openInsights([p]).filter(function (i) { return i.category === 'consumption'; })[0];
          return pl(p) + ' is using about <strong>' + Math.round(p.derived.overBaselinePct) + '% more</strong> than its usual level over the last 10 days, roughly ' +
            U.fmtNum(Math.round(p.derived.baselineDaily * p.derived.overBaselinePct / 100 * 30)) + ' extra kWh a month.' + (ins ? ' ' + il(ins, 'See the insight') + '.' : '');
        }));
      },
      next: ['forecast', 'attention', 'pump']
    },
    health: {
      q: 'Which pumps have the lowest health?',
      a: function () {
        var pumps = live().sort(function (x, y) { return x.health - y.health; }).slice(0, 3);
        return 'Lowest health ' + scope() + ':' + list(pumps.map(function (p) {
          var a = A.get(p.id), w = a.components.slice().sort(function (x, y) { return x.health - y.health; })[0];
          return pl(p) + ': <strong>' + p.health + '</strong> (' + sel.band(p.health).label + '), likely ' + a.prediction.in30Range[0] + '–' + a.prediction.in30Range[1] + ' in 30 days. Weakest part: ' + esc(w.name.toLowerCase()) + ' (' + w.health + ').';
        })) + 'Remaining life is shown as an indicative range on each asset page.';
      },
      next: ['pump', 'attention', 'maint']
    },
    maint: {
      q: 'How much maintenance was done in the last 12 months?',
      a: function () {
        var ps = mine(), total = 0, rep = 0, svc = 0, repl = 0;
        ps.forEach(function (p) {
          var jobs = A.get(p.id).maintenance.jobs.filter(function (j) { return j.type !== 'commissioning' && U.daysBetween(j.date, U.TODAY) <= 365; });
          total += jobs.length;
          jobs.forEach(function (j) { if (j.type === 'service') svc++; else if (j.type === 'repair') rep++; else repl++; });
        });
        var oldest = live().filter(function (p) { return A.get(p.id).maintenance.lastService; }).sort(function (x, y) { return A.get(x.id).maintenance.lastService - A.get(y.id).maintenance.lastService; })[0];
        return '<strong>' + total + ' jobs</strong> were done ' + scope() + ' in the last 12 months: ' + svc + ' routine ' + U.plural(svc, 'service') + ', ' + rep + ' ' + U.plural(rep, 'repair') + ' and ' + repl + ' part ' + U.plural(repl, 'replacement') + '.' +
          (oldest ? ' The longest since a routine service is ' + pl(oldest) + ' (last serviced ' + A.get(oldest.id).maintenance.lastServiceLabel + ').' : '') +
          ' Each asset page has the full timeline.';
      },
      next: ['service', 'health', 'offline']
    },
    offline: {
      q: 'Are any IoT devices offline?',
      a: function () {
        var pumps = mine().filter(function (p) { return p.status === 'Offline'; });
        if (!pumps.length) return 'No. Every IoT device ' + scope() + ' is reporting.';
        return pumps.length + ' ' + U.plural(pumps.length, 'device is', 'devices are') + ' offline ' + scope() + ':' + list(pumps.map(function (p) {
          var R = A.readings(p), li = A.latest(R.slots.vL1).index;
          return pl(p) + ' (' + where(p) + '): last reading ' + U.fmtDate(R.slots.time[li]) + ', ' + U.fmtTime(R.slots.time[li]);
        })) + 'Predictions for these pumps pause until they reconnect.';
      },
      next: ['attention', 'maint', 'health']
    },
    high: {
      q: 'Summarise the high-severity insights',
      a: function () {
        var ins = sel.openInsights(mine()).filter(function (i) { return i.severity === 'high'; });
        if (!ins.length) return 'There are no open high-severity insights ' + scope() + '.';
        return ins.length + ' open high-severity ' + U.plural(ins.length, 'insight') + ' ' + scope() + ':' + list(ins.map(function (i) {
          return sevTag('high') + ' ' + il(i) + ' on ' + pl(D.byId[i.pumpId]) + '. ' + esc(i.recommendedAction.split(/(?<=\.)\s/)[0]);
        }));
      },
      next: ['attention', 'trip', 'pump']
    },
    vendor: {
      bchOnly: true,
      q: 'Which vendor has the most at-risk pumps?',
      a: function () {
        var rows = sel.byVendor().sort(function (x, y) { return y.atRisk - x.atRisk || x.avgHealth - y.avgHealth; });
        return 'By vendor:' + list(rows.map(function (r) {
          return '<strong>' + esc(r.vendor.name) + '</strong>: ' + r.atRisk + ' at-risk ' + U.plural(r.atRisk, 'pump') + ', average health ' + r.avgHealth + ', ' + r.serviceDue + ' ' + U.plural(r.serviceDue, 'service') + ' due soon';
        })) + 'Use the Vendor filter on any page to drill into one vendor.';
      },
      next: ['attention', 'health', 'maint']
    },
    pump: {
      q: null, // built from the pump on screen, or the lowest-health pump
      label: function () { var p = currentPump() || live().sort(function (x, y) { return x.health - y.health; })[0]; return p ? 'What’s wrong with ' + p.id + '?' : null; },
      a: function (id) {
        var p = id ? D.byId[id] : (currentPump() || live().sort(function (x, y) { return x.health - y.health; })[0]);
        if (!p || !sel.canSee(p.id)) return 'I can’t find that pump in your view. Vendors can only ask about their own pumps.';
        if (p.isNew) return pl(p) + ' was installed on ' + U.fmtDate(p.installDate) + '. ' + C.NOT_ENOUGH;
        var a = A.get(p.id), ins = sel.openInsights([p]);
        var weak = a.components.slice().sort(function (x, y) { return x.health - y.health; }).slice(0, 2);
        return pl(p) + ' (' + esc(p.model) + ', ' + where(p) + ') has a health score of <strong>' + p.health + '</strong> (' + sel.band(p.health).label + '), likely ' +
          a.prediction.in30Range[0] + '–' + a.prediction.in30Range[1] + ' in 30 days. Trip risk for the next 7 days is ' + p.tripRisk + '% and the next service is due in about ' + p.serviceDays + ' days.' +
          ' Weakest parts: ' + weak.map(function (c) { return '<a href="#/assets/' + p.id + '/' + c.key + '" data-chat-link>' + esc(c.name.toLowerCase()) + '</a> (' + c.health + ')'; }).join(' and ') + '.' +
          (ins.length ? ' Open insights:' + list(ins.slice(0, 4).map(function (i) { return sevTag(i.severity) + ' ' + il(i); })) : ' There are no open insights for this pump.');
      },
      next: ['attention', 'trip', 'health']
    }
  };
  var START = ['attention', 'trip', 'service', 'forecast', 'pump', 'usual', 'health', 'maint', 'offline', 'high', 'vendor'];

  function labelFor(key) { return Q[key].label ? Q[key].label() : Q[key].q; }
  function available(key) { return Q[key] && !(Q[key].bchOnly && S.get().role !== 'bch') && labelFor(key); }

  /* Free-text → intent (keywords). */
  function match(text) {
    var t = text.toLowerCase();
    var id = t.match(/p\s*-?\s*(1\d\d)/);
    if (id) return { key: 'pump', id: 'P-' + id[1] };
    var rules = [
      ['vendor', /vendor|compare/],
      ['offline', /offline|signal|connect|not reporting|iot/],
      ['usual', /usual|baseline|more (power|electricity)|anomal|spike/],
      ['forecast', /forecast|next month|electric|consumption|kwh|bill|energy|use/],
      ['trip', /trip|fail|break|stop/],
      ['service', /service|due/],
      ['maint', /maintenance|repair|replace|jobs|history/],
      ['health', /health|worst|lowest|life|lifespan|remaining/],
      ['high', /high|severe|critical|summar/],
      ['attention', /attention|urgent|problem|issue|risk|wrong/]
    ];
    for (var i = 0; i < rules.length; i++) if (rules[i][1].test(t) && available(rules[i][0])) return { key: rules[i][0] };
    return null;
  }

  /* ---------------- UI ---------------- */
  function chips(keys) {
    return '<div class="chat-chips">' + keys.filter(available).map(function (k) {
      return '<button class="chat-chip" data-ask="' + k + '">' + esc(labelFor(k)) + '</button>';
    }).join('') + '</div>';
  }
  function greet() {
    var u = S.get().user;
    log = [{ from: 'bot', html: 'Hi ' + esc(u.name) + '. I can answer questions about ' + (u.role === 'bch' ? 'every pump across all vendors' : 'your pumps') + ' using the latest predictions. Pick a question to start, or type your own.' + chips(START.slice(0, 6)) }];
  }
  function renderLog() {
    var body = document.getElementById('chat-body');
    if (!body) return;
    body.innerHTML = log.map(function (m) {
      return '<div class="chat-msg ' + m.from + '">' + (m.from === 'bot' ? '<span class="chat-avatar" aria-hidden="true">' + C.icon('spark') + '</span>' : '') + '<div class="chat-bubble">' + m.html + '</div></div>';
    }).join('');
    body.scrollTop = body.scrollHeight;
  }
  function ask(key, text, id) {
    log.push({ from: 'user', html: esc(text) });
    log.push({ from: 'bot', html: '<span class="chat-typing"><i></i><i></i><i></i></span>', typing: true });
    renderLog();
    setTimeout(function () {
      log.pop();
      var html;
      if (!key) {
        html = 'I’m not sure about that one yet. I can answer questions like these:' + chips(START);
      } else {
        html = Q[key].a(id) + chips(Q[key].next.filter(function (k) { return k !== key; }).concat(['attention']).filter(function (k, i, arr) { return arr.indexOf(k) === i && k !== key; }).slice(0, 3));
      }
      log.push({ from: 'bot', html: html });
      renderLog();
    }, 550);
  }

  function setOpen(v) {
    open = v;
    var panel = document.getElementById('chat-panel'), fab = document.getElementById('chat-fab');
    if (!panel) return;
    panel.hidden = !v;
    fab.setAttribute('aria-expanded', String(v));
    fab.innerHTML = v ? C.icon('close') : C.icon('chat');
    fab.setAttribute('aria-label', v ? 'Close assistant' : 'Open assistant');
    if (v) { renderLog(); setTimeout(function () { var i = document.getElementById('chat-input'); if (i) i.focus(); }, 30); }
  }

  B.chat = {
    reset: function () { log = []; open = false; },
    mount: function (root) {
      if (!log.length) greet();
      var wrap = document.createElement('div');
      wrap.innerHTML =
        '<button class="chat-fab" id="chat-fab" aria-controls="chat-panel" aria-expanded="false" aria-label="Open assistant" title="Ask the insights assistant">' + C.icon('chat') + '</button>' +
        '<section class="chat-panel" id="chat-panel" role="dialog" aria-label="Insights assistant" hidden>' +
          '<header class="chat-head"><span class="chat-avatar lg" aria-hidden="true">' + C.icon('spark') + '</span><div><strong>Insights assistant</strong><span>Answers from your pump data</span></div>' +
            '<button class="chat-reset" id="chat-reset" title="Start over" aria-label="Start a new conversation">' + C.icon('refresh') + '</button></header>' +
          '<div class="chat-body" id="chat-body" aria-live="polite"></div>' +
          '<form class="chat-input" id="chat-form" autocomplete="off"><input id="chat-input" type="text" placeholder="Ask about your pumps…" aria-label="Type a question"><button type="submit" aria-label="Send">' + C.icon('send') + '</button></form>' +
        '</section>';
      while (wrap.firstChild) root.appendChild(wrap.firstChild);

      document.getElementById('chat-fab').addEventListener('click', function () { setOpen(!open); });
      document.getElementById('chat-reset').addEventListener('click', function () { greet(); renderLog(); });
      document.getElementById('chat-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var inp = document.getElementById('chat-input'), text = inp.value.trim();
        if (!text) return;
        inp.value = '';
        var m = match(text);
        ask(m && m.key, text, m && m.id);
      });
      document.getElementById('chat-body').addEventListener('click', function (e) {
        var b = e.target.closest('[data-ask]');
        if (b) { var k = b.getAttribute('data-ask'); ask(k, labelFor(k)); return; }
        var a = e.target.closest('[data-chat-link]');
        if (a && window.innerWidth < 720) setOpen(false); // on small screens, get out of the way
      });
      if (!B.chat._esc) {
        B.chat._esc = true;
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { setOpen(false); var f = document.getElementById('chat-fab'); if (f) f.focus(); } });
      }
      if (open) setOpen(true);
    }
  };
})(window.BCH);
