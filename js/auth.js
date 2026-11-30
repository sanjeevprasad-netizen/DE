/* ==========================================================================
   auth.js — static demo login (formality only, no real security).
   The signed-in account decides the role: a vendor account sees only its
   own pumps; the BCH Officer account sees every vendor.
   The session survives a page refresh (sessionStorage) and ends on
   Sign out or when the browser tab is closed.
   ========================================================================== */
(function (B) {
  'use strict';

  var ACCOUNTS = [
    { email: 'vendor.a@bch.demo', password: 'VendorA@123', name: 'Vendor A', role: 'vendor', vendorId: 'VA', title: 'Vendor' },
    { email: 'vendor.b@bch.demo', password: 'VendorB@123', name: 'Vendor B', role: 'vendor', vendorId: 'VB', title: 'Vendor' },
    { email: 'vendor.c@bch.demo', password: 'VendorC@123', name: 'Vendor C', role: 'vendor', vendorId: 'VC', title: 'Vendor' },
    { email: 'officer@bch.demo', password: 'Officer@123', name: 'BCH Officer', role: 'bch', vendorId: '', title: 'All vendors' }
  ];
  var KEY = 'bch-ai-insights-session';

  function publicView(a) {
    return { email: a.email, name: a.name, role: a.role, vendorId: a.vendorId, title: a.title };
  }

  B.auth = {
    /* Returns the account (without password) or null. */
    check: function (email, password) {
      var e = String(email || '').trim().toLowerCase();
      var a = ACCOUNTS.filter(function (x) { return x.email === e && x.password === password; })[0];
      return a ? publicView(a) : null;
    },
    save: function (user) {
      try { sessionStorage.setItem(KEY, user ? user.email : ''); } catch (err) { /* storage unavailable: session lasts until refresh */ }
    },
    restore: function () {
      var email = '';
      try { email = sessionStorage.getItem(KEY) || ''; } catch (err) { email = ''; }
      var a = ACCOUNTS.filter(function (x) { return x.email === email; })[0];
      return a ? publicView(a) : null;
    }
  };
})(window.BCH);
