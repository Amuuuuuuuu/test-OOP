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

  function applyLayoutClass(ctx) {
    if (!document.body) return;
    ensureEmbeddedClass();
    var mode = (ctx && ctx.layoutMode)
      ? String(ctx.layoutMode).toUpperCase()
      : (ctx && ctx.authenticated ? 'AUTHENTICATED' : 'PUBLIC');
    if (mode === 'AUTHENTICATED') {
      document.body.classList.remove('civitrack-layout-public');
      document.body.classList.add('civitrack-layout-authenticated');
    } else {
      document.body.classList.remove('civitrack-layout-authenticated');
      document.body.classList.add('civitrack-layout-public');
    }
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var iconPathCache = Object.create(null);
  var hydrating = false;
  var hydrateScheduled = false;
  var iconObserver = null;

  function collectPendingIconSpans(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var nodes = scope.querySelectorAll ? scope.querySelectorAll('.material-symbols-outlined') : [];
    var items = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var existingSvg = el.querySelector ? el.querySelector('svg.ct-svg-icon') : null;
      if (existingSvg) {
        continue;
      }
      var raw = (el.textContent || '').trim();
      if (!raw && el.getAttribute) {
        raw = (el.getAttribute('data-ct-icon') || '').trim();
      }
      if (!raw || !/^[a-z0-9_.-]+$/i.test(raw)) {
        continue;
      }
      items.push({ el: el, name: raw });
    }
    return items;
  }

  function fetchMissingIconPaths(names) {
    if (!names.length || !window.civitrackHost || typeof window.civitrackHost.getIconPathsJson !== 'function') {
      return;
    }
    try {
      var rawJson = window.civitrackHost.getIconPathsJson(JSON.stringify(names));
      var map = rawJson ? JSON.parse(rawJson) : {};
      for (var i = 0; i < names.length; i++) {
        var key = names[i];
        iconPathCache[key] = (map && typeof map[key] === 'string' && map[key]) ? map[key] : null;
      }
    } catch (_) {
      // Keep font fallback intact if bridge lookup fails
    }
  }

  function hydrateIcons(root) {
    if (hydrating || !document.body) return;
    if (!window.civitrackHost || typeof window.civitrackHost.getIconPathsJson !== 'function') return;

    var items = collectPendingIconSpans(root || document);
    if (!items.length) return;

    var missingMap = Object.create(null);
    var missingList = [];
    for (var i = 0; i < items.length; i++) {
      var iconName = items[i].name;
      if (!Object.prototype.hasOwnProperty.call(iconPathCache, iconName) && !missingMap[iconName]) {
        missingMap[iconName] = true;
        missingList.push(iconName);
      }
    }
    if (missingList.length) {
      fetchMissingIconPaths(missingList);
    }

    hydrating = true;
    try {
      for (var j = 0; j < items.length; j++) {
        var entry = items[j];
        var d = iconPathCache[entry.name];
        if (!d) continue;

        var span = entry.el;
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'ct-svg-icon');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');

        var path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);

        span.setAttribute('data-ct-icon', entry.name);
        span.classList.add('ct-svg-hydrated');
        while (span.firstChild) {
          span.removeChild(span.firstChild);
        }
        span.appendChild(svg);
      }
    } finally {
      hydrating = false;
    }
  }

  function scheduleHydrateIcons() {
    if (hydrateScheduled || hydrating) return;
    hydrateScheduled = true;
    var runner = function () {
      hydrateScheduled = false;
      hydrateIcons(document);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(runner);
    } else {
      window.setTimeout(runner, 0);
    }
  }

  function startIconObserver() {
    if (iconObserver || !document.body || typeof MutationObserver === 'undefined') return;
    iconObserver = new MutationObserver(function (mutations) {
      if (hydrating) return;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList' && (m.addedNodes.length > 0 || (m.target && m.target.classList && m.target.classList.contains('material-symbols-outlined')))) {
          scheduleHydrateIcons();
          return;
        }
        if (m.type === 'characterData') {
          var p = m.target && m.target.parentElement;
          if (p && p.classList && p.classList.contains('material-symbols-outlined')) {
            scheduleHydrateIcons();
            return;
          }
        }
      }
    });
    iconObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      ensureEmbeddedClass();
      startIconObserver();
      hydrateIcons(document);
    });
  } else {
    ensureEmbeddedClass();
    startIconObserver();
    hydrateIcons(document);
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
    startIconObserver();
    hydrateIcons(document);
    try {
      initialContext = typeof contextJson === 'string' ? JSON.parse(contextJson) : (contextJson || {});
    } catch (_) {
      initialContext = {};
    }
    applyLayoutClass(initialContext);
    hostReady = true;
    flushReady();
    scheduleHydrateIcons();
  };

  window.__civitrackUpdateLayout = function (contextJson) {
    try {
      initialContext = typeof contextJson === 'string' ? JSON.parse(contextJson) : (contextJson || {});
    } catch (_) {
      initialContext = initialContext || {};
    }
    applyLayoutClass(initialContext);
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
    ev.stopPropagation();
    var params = {};
    if (target.getAttribute('data-report-id')) params.idSignalement = target.getAttribute('data-report-id');
    if (target.getAttribute('data-report-ref')) params.reference = target.getAttribute('data-report-ref');
    if (target.getAttribute('data-intervention-id')) params.idIntervention = target.getAttribute('data-intervention-id');
    navigate(explicitRoute, params);
  }, true);

  window.civitrack = {
    call: call,
    navigate: navigate,
    onReady: onReady,
    hydrateIcons: hydrateIcons,
    getContext: function () { return initialContext || {}; }
  };
})();
