(function () {
  'use strict';

  var seq = 0;
  var pending = Object.create(null);
  var readyQueue = [];
  var hostReady = false;
  var initialContext = null;

  function ensureEmbeddedClass() {
    if (document.body && !document.body.classList.contains('civitrack-hybrid-embedded')) {
      document.body.classList.add('civitrack-hybrid-embedded');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureEmbeddedClass);
  } else {
    ensureEmbeddedClass();
  }

  function flushReady() {
    if (!hostReady) return;
    while (readyQueue.length > 0) {
      var fn = readyQueue.shift();
      try {
        fn(initialContext || {});
      } catch (e) {
        if (window.console && console.error) console.error('CiviTrack onReady error:', e);
      }
    }
  }

  window.__onCiviTrackHostReady = function (contextJson) {
    ensureEmbeddedClass();
    try {
      initialContext = typeof contextJson === 'string' ? JSON.parse(contextJson) : (contextJson || {});
    } catch (_) {
      initialContext = {};
    }
    hostReady = true;
    flushReady();
  };

  window.__civitrackResolve = function (reqId, payloadJson) {
    var entry = pending[reqId];
    if (!entry) return;
    delete pending[reqId];
    try {
      var parsed = (payloadJson === undefined || payloadJson === null || payloadJson === '')
        ? null
        : (typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson);
      entry.resolve(parsed);
    } catch (e) {
      entry.reject(new Error('Réponse JSON invalide depuis JavaFX'));
    }
  };

  window.__civitrackReject = function (reqId, message) {
    var entry = pending[reqId];
    if (!entry) return;
    delete pending[reqId];
    entry.reject(new Error(message || 'Erreur inconnue'));
  };

  function call(action, payload) {
    return new Promise(function (resolve, reject) {
      var invoke = function () {
        if (!window.civitrackHost || typeof window.civitrackHost.dispatch !== 'function') {
          reject(new Error('Pont JavaFX indisponible'));
          return;
        }
        var reqId = String(++seq);
        pending[reqId] = { resolve: resolve, reject: reject };
        try {
          window.civitrackHost.dispatch(reqId, String(action), JSON.stringify(payload || {}));
        } catch (err) {
          delete pending[reqId];
          reject(err);
        }
      };

      if (hostReady && window.civitrackHost) {
        invoke();
      } else {
        readyQueue.push(invoke);
      }
    });
  }

  function navigate(route, params) {
    var payload = { route: String(route || ''), params: params || {} };
    if (hostReady && window.civitrackHost && typeof window.civitrackHost.navigate === 'function') {
      window.civitrackHost.navigate(payload.route, JSON.stringify(payload.params));
      return true;
    }
    readyQueue.push(function () {
      if (window.civitrackHost && typeof window.civitrackHost.navigate === 'function') {
        window.civitrackHost.navigate(payload.route, JSON.stringify(payload.params));
      }
    });
    return false;
  }

  function onReady(fn) {
    if (typeof fn !== 'function') return;
    if (hostReady) {
      try { fn(initialContext || {}); } catch (e) { console.error(e); }
    } else {
      readyQueue.push(fn);
    }
  }

  // Global navigation interceptor for Stitch anchors & [data-route] buttons
  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('a[href^="#/"], [data-route]') : null;
    if (!target) return;
    // Allow page-specific JS handlers that inspect data-report-id or explicit preventDefault if already handled?
    // Only navigate via JavaFX if target explicitly points to an app route and isn't an in-page modal/tab button.
    var explicitRoute = target.getAttribute('data-route') || target.getAttribute('href');
    if (!explicitRoute) return;
    if (explicitRoute.charAt(0) === '#') explicitRoute = explicitRoute.slice(1);
    if (explicitRoute.indexOf('/') !== 0) return;

    // Skip if element is a tab or inside-page filter/action with data-no-nav
    if (target.hasAttribute('data-no-nav') || target.getAttribute('role') === 'tab') return;

    ev.preventDefault();
    var params = {};
    if (target.getAttribute('data-report-id')) params.idSignalement = target.getAttribute('data-report-id');
    if (target.getAttribute('data-report-ref')) params.reference = target.getAttribute('data-report-ref');
    if (target.getAttribute('data-intervention-id')) params.idIntervention = target.getAttribute('data-intervention-id');
    navigate(explicitRoute, params);
  }, false);

  window.civitrack = {
    call: call,
    navigate: navigate,
    onReady: onReady,
    getContext: function () { return initialContext || {}; }
  };
})();
