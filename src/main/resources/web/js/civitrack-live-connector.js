(function () {
  'use strict';

  var currentScript = document.currentScript;
  var pageKey = currentScript ? currentScript.getAttribute('data-page') : '';

  /* =====================================================================
     1. SHARED UTILITIES & DOMAIN MAPPERS
  ====================================================================== */
  var TYPE_LABELS = {
    NID_DE_POULE: 'Nid-de-poule',
    FISSURE_CHAUSSEE: 'Fissure de chaussée',
    DEGRADATION_CHAUSSEE: 'Dégradation de chaussée',
    TROTTOIR_ENDOMMAGE: 'Trottoir endommagé',
    OCCUPATION_ILLICITE_TROTTOIR: 'Occupation illégale du trottoir',
    STATIONNEMENT_OBSTRUCTIF: 'Stationnement gênant'
  };

  var TYPE_ICONS = {
    NID_DE_POULE: 'warning',
    FISSURE_CHAUSSEE: 'texture',
    DEGRADATION_CHAUSSEE: 'edit_road',
    TROTTOIR_ENDOMMAGE: 'directions_walk',
    OCCUPATION_ILLICITE_TROTTOIR: 'storefront',
    STATIONNEMENT_OBSTRUCTIF: 'local_parking'
  };

  var PRIO_LABELS = {
    CRITIQUE: 'Urgente',
    ELEVEE: 'Élevée',
    MOYENNE: 'Moyenne',
    FAIBLE: 'Faible'
  };

  var ZONE_TYPE_LABELS = {
    GOUVERNORAT: 'Gouvernorat',
    DELEGATION: 'Délégation',
    MUNICIPALITE: 'Municipalité',
    QUARTIER: 'Quartier'
  };

  var STATUS_MAP = {
    EN_ATTENTE_VALIDATION: {
      label: 'En attente de validation',
      shortLabel: 'En attente',
      icon: 'hourglass_empty',
      cls: 'bg-status-new-bg border border-status-new-border text-status-new'
    },
    VALIDE: {
      label: 'Validé',
      shortLabel: 'Validé',
      icon: 'verified',
      cls: 'bg-status-validated-bg border border-status-validated-border text-status-validated'
    },
    AFFECTE_AU_SERVICE_COMPETENT: {
      label: 'Affecté au service',
      shortLabel: 'Affecté',
      icon: 'assignment_ind',
      cls: 'bg-status-assigned-bg border border-status-assigned-border text-status-assigned'
    },
    INTERVENTION_PROGRAMMEE: {
      label: 'Intervention programmée',
      shortLabel: 'Programmée',
      icon: 'event',
      cls: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress'
    },
    EN_COURS_INTERVENTION: {
      label: 'En cours d\'intervention',
      shortLabel: 'En cours',
      icon: 'construction',
      cls: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress'
    },
    RESOLU: {
      label: 'Résolu',
      shortLabel: 'Résolu',
      icon: 'check_circle',
      cls: 'bg-status-resolved-bg border border-status-resolved-border text-status-resolved'
    },
    REJETE: {
      label: 'Rejeté',
      shortLabel: 'Rejeté',
      icon: 'cancel',
      cls: 'bg-status-rejected-bg border border-status-rejected-border text-status-rejected'
    },
    DOUBLON: {
      label: 'Doublon',
      shortLabel: 'Doublon',
      icon: 'content_copy',
      cls: 'bg-light-surface-variant border border-border-default text-light-on-surface-variant'
    }
  };

  var INT_STATUS_MAP = {
    PLANIFIEE: { label: 'Planifiée', icon: 'event', cls: 'bg-status-new-bg border border-status-new-border text-status-new' },
    REPORTEE: { label: 'Reportée', icon: 'event_repeat', cls: 'bg-status-validated-bg border border-status-validated-border text-status-validated' },
    EN_COURS: { label: 'En cours', icon: 'construction', cls: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress' },
    TERMINEE: { label: 'Terminée', icon: 'task_alt', cls: 'bg-status-resolved-bg border border-status-resolved-border text-status-resolved' },
    ANNULEE: { label: 'Annulée', icon: 'cancel', cls: 'bg-status-rejected-bg border border-status-rejected-border text-status-rejected' }
  };

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function $(id) {
    return document.getElementById(id);
  }

  function cloneClean(el) {
    if (!el || !el.parentNode) return el;
    var c = el.cloneNode(true);
    el.parentNode.replaceChild(c, el);
    return c;
  }

  var SVG_VISIBILITY_OFF_PATH = 'M12 6c3.79 0 7.17 2.13 8.82 5.5-.59 1.22-1.42 2.27-2.41 3.12l1.41 1.41c1.39-1.23 2.49-2.77 3.18-4.53C21.27 7.11 17 4 12 4c-1.27 0-2.49.2-3.64.57l1.65 1.65C10.66 6.09 11.32 6 12 6zm-1.07 1.14L13 9.21c.57.25 1.03.71 1.28 1.28l2.07 2.07c.08-.34.14-.7.14-1.07C16.5 9.01 14.48 7 12 7c-.37 0-.72.05-1.07.14zM2.01 3.87l2.68 2.68C3.06 7.83 1.77 9.53 1 11.5 2.73 15.89 7 19 12 19c1.52 0 2.98-.29 4.32-.82l3.42 3.42 1.41-1.41L3.42 2.45 2.01 3.87zm7.5 7.5l2.61 2.61c-.04.01-.08.02-.12.02-1.38 0-2.5-1.12-2.5-2.5 0-.05.01-.08.01-.13zm-3.4-3.4l1.75 1.75c-.23.55-.36 1.15-.36 1.78 0 2.48 2.02 4.5 4.5 4.5.63 0 1.23-.13 1.77-.36l.98.98c-.88.24-1.8.38-2.75.38-3.79 0-7.17-2.13-8.82-5.5.7-1.43 1.72-2.61 2.93-3.53z';

  function bindPasswordToggle(btn, inputEl, iconEl) {
    if (!btn || !inputEl) return;
    if (btn.getAttribute('data-pwd-toggle-bound') === '1') return;
    btn.setAttribute('data-pwd-toggle-bound', '1');

    if (window.civitrack && typeof window.civitrack.hydrateIcons === 'function') {
      window.civitrack.hydrateIcons(btn);
    }

    var initialPathEl = iconEl ? iconEl.querySelector('svg.ct-svg-icon path') : null;
    var visiblePathD = initialPathEl ? initialPathEl.getAttribute('d') : null;

    var showLabel = btn.getAttribute('aria-label') || 'Afficher le mot de passe';
    var hideLabel = showLabel.indexOf('Afficher') === 0
      ? showLabel.replace('Afficher', 'Masquer')
      : 'Masquer le mot de passe';

    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      var isHidden = inputEl.type === 'password';
      inputEl.type = isHidden ? 'text' : 'password';
      btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
      btn.setAttribute('aria-label', isHidden ? hideLabel : showLabel);
      if (iconEl) {
        var pathEl = iconEl.querySelector('svg.ct-svg-icon path');
        if (pathEl) {
          if (!visiblePathD) {
            visiblePathD = pathEl.getAttribute('d');
          }
          pathEl.setAttribute('d', isHidden ? SVG_VISIBILITY_OFF_PATH : visiblePathD);
          iconEl.setAttribute('data-ct-icon', isHidden ? 'visibility_off' : 'visibility');
        } else {
          iconEl.classList.remove('ct-svg-hydrated');
          iconEl.textContent = isHidden ? 'visibility_off' : 'visibility';
        }
      }
    });
  }

  function hydrateIconsNow(root) {
    if (window.civitrack && typeof window.civitrack.hydrateIcons === 'function') {
      window.civitrack.hydrateIcons(root || document);
    }
  }

  function callGeoApi(kind, params) {
    var payload = params || {};
    if (window.civitrackHost && typeof window.civitrackHost.dispatch === 'function') {
      return window.civitrack.call('geo.' + kind, payload);
    }
    var qs = [];
    Object.keys(payload).forEach(function (k) {
      if (payload[k] !== undefined && payload[k] !== null && payload[k] !== '') {
        qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(payload[k])));
      }
    });
    return fetch('/api/geo/' + encodeURIComponent(kind) + (qs.length ? '?' + qs.join('&') : ''), {
      credentials: 'same-origin'
    }).then(function (r) { return r.json(); });
  }

  function typeLabel(tp) {
    return TYPE_LABELS[tp] || tp || 'Autre';
  }

  function toTypeEnum(val) {
    if (!val) return 'NID_DE_POULE';
    if (TYPE_LABELS[val]) return val;
    var lower = String(val).trim().toLowerCase();
    for (var k in TYPE_LABELS) {
      if (TYPE_LABELS[k].toLowerCase() === lower) return k;
    }
    if (lower.indexOf('fissure') >= 0) return 'FISSURE_CHAUSSEE';
    if (lower.indexOf('chauss') >= 0) return 'DEGRADATION_CHAUSSEE';
    if (lower.indexOf('trottoir') >= 0 && lower.indexOf('occup') >= 0) return 'OCCUPATION_ILLICITE_TROTTOIR';
    if (lower.indexOf('trottoir') >= 0) return 'TROTTOIR_ENDOMMAGE';
    if (lower.indexOf('stationn') >= 0) return 'STATIONNEMENT_OBSTRUCTIF';
    return 'NID_DE_POULE';
  }

  function prioLabel(p) {
    return PRIO_LABELS[p] || p || '—';
  }

  function toPrioEnum(val) {
    if (!val) return 'MOYENNE';
    var up = String(val).trim().toUpperCase().replace(/[ÉÈ]/g, 'E');
    if (up === 'URGENTE' || up === 'CRITIQUE') return 'CRITIQUE';
    if (up === 'ELEVEE') return 'ELEVEE';
    if (up === 'MOYENNE') return 'MOYENNE';
    if (up === 'FAIBLE') return 'FAIBLE';
    return 'MOYENNE';
  }

  function statusMeta(st) {
    return STATUS_MAP[st] || {
      label: st || 'Inconnu',
      shortLabel: st || 'Inconnu',
      icon: 'help_outline',
      cls: 'bg-light-surface-variant border border-border-default text-light-on-surface-variant'
    };
  }

  function intStatusMeta(st) {
    return INT_STATUS_MAP[st] || {
      label: st || 'Inconnu',
      icon: 'help_outline',
      cls: 'bg-light-surface-variant border border-border-default text-light-on-surface-variant'
    };
  }

  function renderBadge(meta, useShort) {
    var txt = useShort && meta.shortLabel ? meta.shortLabel : meta.label;
    return '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full text-label-md whitespace-nowrap ' + meta.cls + '">' +
      '<span class="material-symbols-outlined text-sm" aria-hidden="true">' + esc(meta.icon) + '</span>' +
      '<span>' + esc(txt) + '</span>' +
      '</span>';
  }

  function parseDate(val) {
    if (!val) return null;
    if (Array.isArray(val)) {
      return new Date(val[0], (val[1] || 1) - 1, val[2] || 1, val[3] || 0, val[4] || 0, val[5] || 0);
    }
    var d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(val) {
    var d = parseDate(val);
    if (!d) return '—';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function fmtDateTime(val) {
    var d = parseDate(val);
    if (!d) return '—';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' • ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function toIsoDateTime(dateStr, timeStr) {
    var d = dateStr || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    var t = timeStr || '09:00';
    if (t.length === 5) t = t + ':00';
    return d + 'T' + t;
  }

  function openDlg(dlgOrId) {
    var dlg = typeof dlgOrId === 'string' ? $(dlgOrId) : dlgOrId;
    if (!dlg) return;
    var parent = dlg.parentElement;
    if (parent && (parent.id === 'modal-backdrop' || (parent.id && parent.id.slice(-9) === '-backdrop'))) {
      parent.hidden = false;
      parent.removeAttribute('hidden');
      dlg.removeAttribute('hidden');
      dlg.setAttribute('open', 'open');
      return;
    }
    dlg.removeAttribute('hidden');
    if (typeof dlg.showModal === 'function') {
      try {
        if (!dlg.open) dlg.showModal();
      } catch (_) {
        dlg.setAttribute('open', 'open');
      }
    } else {
      dlg.setAttribute('open', 'open');
    }
  }

  function closeDlg(dlgOrId) {
    var dlg = typeof dlgOrId === 'string' ? $(dlgOrId) : dlgOrId;
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) {
      try { dlg.close(); } catch (_) {}
    }
    dlg.removeAttribute('open');
    var parent = dlg.parentElement;
    if (parent && (parent.id === 'modal-backdrop' || (parent.id && parent.id.slice(-9) === '-backdrop'))) {
      dlg.hidden = true;
      parent.hidden = true;
    }
  }

  function showToast(msg, isError) {
    var tc = $('toast-container');
    var tb = $('toast-banner');
    var tm = $('toast-message');
    if (tm && (tc || tb)) {
      tm.textContent = msg;
      if (tc) tc.hidden = false;
      if (tb) tb.hidden = false;
      clearTimeout(showToast._t);
      showToast._t = setTimeout(function () {
        if (tc) tc.hidden = true;
        if (tb) tb.hidden = true;
      }, 5000);
      return;
    }
    var fb = $('feedback-banner');
    var fbt = $('feedback-banner-text');
    if (fb && fbt) {
      fbt.textContent = msg;
      fb.hidden = false;
      return;
    }
    var live = $('civitrack-live-toast');
    if (!live) {
      live = document.createElement('div');
      live.id = 'civitrack-live-toast';
      live.setAttribute('role', 'status');
      live.className = 'fixed bottom-6 right-6 z-50 max-w-md px-lg py-md rounded-md shadow-lg border text-body-md transition-opacity';
      document.body.appendChild(live);
    }
    live.textContent = msg;
    live.className = 'fixed bottom-6 right-6 z-50 max-w-md px-lg py-md rounded-md shadow-lg border text-body-md ' +
      (isError
        ? 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
        : 'bg-light-primary-container border-primary-blue/30 text-primary-navy');
    live.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { live.hidden = true; }, 5000);
  }

  function bindUniversalDialogClose() {
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-close-dialog]') : null;
      if (btn) {
        closeDlg(btn.getAttribute('data-close-dialog'));
        return;
      }
      if (ev.target && ev.target.tagName === 'DIALOG' && ev.target.open) {
        var rect = ev.target.getBoundingClientRect();
        if (ev.clientX < rect.left || ev.clientX > rect.right || ev.clientY < rect.top || ev.clientY > rect.bottom) {
          closeDlg(ev.target);
        }
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      document.querySelectorAll('dialog[open]').forEach(function (dlg) {
        closeDlg(dlg);
      });
    });
  }

  function readImageFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('Aucun fichier sélectionné'));
      var allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (file.type && allowed.indexOf(file.type.toLowerCase()) < 0) {
        return reject(new Error('Format non supporté (JPEG, PNG, WebP ou GIF uniquement)'));
      }
      if (file.size > 5 * 1024 * 1024) {
        return reject(new Error('L\'image dépasse la taille maximale de 5 Mo'));
      }
      var reader = new FileReader();
      reader.onload = function () {
        resolve({
          nomFichier: file.name || 'photo.jpg',
          contentType: file.type || 'image/jpeg',
          base64Data: String(reader.result || ''),
          size: file.size || 0
        });
      };
      reader.onerror = function () {
        reject(new Error('Impossible de lire le fichier image'));
      };
      reader.readAsDataURL(file);
    });
  }

  function fetchAttachmentDataUrls(pieces) {
    if (!Array.isArray(pieces) || !pieces.length) return Promise.resolve({});
    var map = {};
    return Promise.all(pieces.map(function (pj) {
      return window.civitrack.call('piecesJointes.content', { idPieceJointe: pj.id })
        .then(function (res) {
          if (res && res.dataUrl) map[pj.id] = res.dataUrl;
        })
        .catch(function () {});
    })).then(function () { return map; });
  }

  function uuidv4() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function generateTrackingCode() {
    var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = '';
    for (var i = 0; i < 10; i++) {
      out += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    return out.slice(0, 5) + '-' + out.slice(5);
  }

  function navToDetail(idSignalement, ctx) {
    var route = (ctx && ctx.role === 'CITOYEN') ? '/citizen/reports/detail' : '/public/reports/detail';
    window.civitrack.navigate(route, { idSignalement: Number(idSignalement) });
  }

  function matchesDateFilter(dateVal, filterVal) {
    if (!filterVal || filterVal === 'all') return true;
    var d = parseDate(dateVal);
    if (!d) return false;
    var diffDays = (Date.now() - d.getTime()) / 86400000;
    if (filterVal === 'today') return diffDays <= 1.2;
    if (filterVal === '7d' || filterVal === 'week') return diffDays <= 7;
    if (filterVal === '30d' || filterVal === 'month') return diffDays <= 30;
    if (filterVal === '3m') return diffDays <= 90;
    if (filterVal === '12m') return diffDays <= 365;
    return true;
  }

  function roleLabelFr(role) {
    if (role === 'ADMINISTRATEUR') return 'Administrateur';
    if (role === 'AGENT') return 'Agent municipal';
    if (role === 'CITOYEN') return 'Citoyen';
    return 'Visiteur';
  }

  function homeRouteForRole(role) {
    if (role === 'ADMINISTRATEUR') return '/admin/dashboard';
    if (role === 'AGENT') return '/agent/dashboard';
    if (role === 'CITOYEN') return '/citizen/dashboard';
    return '/public/map';
  }

  function syncSharedRoleChrome(ctx) {
    if (!ctx || !ctx.role) return;
    if (pageKey !== 'civitrack_centre_de_notifications' &&
        pageKey !== 'civitrack_mon_profil' &&
        pageKey !== 'civitrack_structure_d_application_shell') {
      return;
    }
    var role = ctx.role;
    var home = homeRouteForRole(role);
    var spaceLabel = role === 'ADMINISTRATEUR' ? 'Espace Administrateur'
      : (role === 'AGENT' ? 'Espace Agent' : 'Espace Citoyen');

    if ($('sidebar-role-space')) $('sidebar-role-space').textContent = spaceLabel;
    if ($('sidebar-role-subtitle')) $('sidebar-role-subtitle').textContent = spaceLabel;
    if ($('sidebar-footer-role')) $('sidebar-footer-role').textContent = 'Connecté en tant que ' + roleLabelFr(role);
    if ($('breadcrumb-home-link')) {
      $('breadcrumb-home-link').setAttribute('href', '#' + home);
      $('breadcrumb-home-link').setAttribute('data-route', home);
    }
    if ($('breadcrumb-role')) $('breadcrumb-role').textContent = spaceLabel;
    if ($('menu-profile-link')) {
      $('menu-profile-link').setAttribute('href', '#/profile');
      $('menu-profile-link').setAttribute('data-route', '/profile');
    }
    if ($('dropdown-notif-all-link')) {
      $('dropdown-notif-all-link').setAttribute('href', '#/notifications');
      $('dropdown-notif-all-link').setAttribute('data-route', '/notifications');
    }

    var navMap = {
      CITOYEN: [
        { route: '/citizen/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
        { route: '/citizen/reports', icon: 'assignment', label: 'Mes signalements' },
        { route: '/reports/new', icon: 'add_circle', label: 'Nouveau signalement' },
        { route: '/public/map', icon: 'map', label: 'Carte publique' },
        { route: '/notifications', icon: 'notifications', label: 'Notifications' },
        { route: '/profile', icon: 'person', label: 'Mon profil' }
      ],
      AGENT: [
        { route: '/agent/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
        { route: '/agent/reports', icon: 'inbox', label: 'Signalements du service' },
        { route: '/agent/interventions', icon: 'engineering', label: 'Interventions' },
        { route: '/agent/statistics', icon: 'bar_chart', label: 'Statistiques' },
        { route: '/notifications', icon: 'notifications', label: 'Notifications' },
        { route: '/profile', icon: 'person', label: 'Mon profil' }
      ],
      ADMINISTRATEUR: [
        { route: '/admin/dashboard', icon: 'dashboard', label: 'Tableau de bord' },
        { route: '/admin/reports', icon: 'list_alt', label: 'Tous les signalements' },
        { route: '/admin/assignments', icon: 'assignment_ind', label: 'Affectations' },
        { route: '/admin/contestations', icon: 'gavel', label: 'Contestations' },
        { route: '/admin/services', icon: 'settings', label: 'Services' },
        { route: '/admin/agents', icon: 'badge', label: 'Agents' },
        { route: '/admin/zones', icon: 'location_on', label: 'Zones géographiques' },
        { route: '/admin/statistics', icon: 'analytics', label: 'Statistiques' },
        { route: '/notifications', icon: 'notifications', label: 'Notifications' },
        { route: '/profile', icon: 'person', label: 'Mon profil' }
      ]
    };

    var navEl = $('sidebar-nav');
    var items = navMap[role] || navMap.CITOYEN;
    if (navEl && items) {
      var curPath = pageKey === 'civitrack_centre_de_notifications' ? '/notifications'
        : (pageKey === 'civitrack_mon_profil' ? '/profile' : home);
      navEl.innerHTML = items.map(function (it) {
        var active = it.route === curPath;
        return '<a href="#' + it.route + '" data-nav-link data-route="' + it.route + '" ' +
          (active ? 'aria-current="page" ' : '') +
          'class="flex items-center gap-sm min-h-[44px] px-md rounded-DEFAULT transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ' +
          (active ? 'bg-light-primary-container text-primary-navy font-bold' : 'text-light-on-surface hover:bg-light-surface-variant') + '">' +
          '<span class="material-symbols-outlined text-xl shrink-0 ' + (active ? 'text-primary-blue' : 'text-light-outline') + '" aria-hidden="true">' + esc(it.icon) + '</span>' +
          '<span data-sidebar-label class="text-label-lg truncate">' + esc(it.label) + '</span>' +
        '</a>';
      }).join('');
      hydrateIconsNow(navEl);
    }
  }

  function hydrateHeaderUser(ctx) {
    if (!ctx || !ctx.authenticated) return;
    var displayName = (ctx.displayName || '').trim() || 'Utilisateur';
    var initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (p) { return p.charAt(0).toUpperCase(); }).join('') || 'U';
    var roleText = roleLabelFr(ctx.role);

    if ($('topbar-user-initials')) $('topbar-user-initials').textContent = initials;
    if ($('profile-avatar-initials')) $('profile-avatar-initials').textContent = initials;
    if ($('topbar-user-name')) $('topbar-user-name').textContent = displayName;
    if ($('menu-user-name')) $('menu-user-name').textContent = displayName;
    if ($('topbar-user-role')) $('topbar-user-role').textContent = roleText;
    if ($('menu-user-role')) $('menu-user-role').textContent = 'Espace ' + roleText;
    document.querySelectorAll('[data-citizen-profile-name]').forEach(function (el) {
      el.textContent = displayName;
    });

    var profileBtn = $('profile-menu-btn');
    if (profileBtn) {
      var avatarBadge = profileBtn.querySelector('span.rounded-full');
      if (avatarBadge && !avatarBadge.id) avatarBadge.textContent = initials;
      var lblSpan = profileBtn.querySelector('span.text-label-lg');
      if (lblSpan && !lblSpan.id && !lblSpan.hasAttribute('data-citizen-profile-name')) lblSpan.textContent = displayName;
      var capSpan = profileBtn.querySelector('span.text-caption');
      if (capSpan && !capSpan.id) capSpan.textContent = roleText;
    }
    var profileDrop = $('profile-dropdown');
    if (profileDrop) {
      var headerBox = profileDrop.querySelector('div.border-b');
      if (headerBox) {
        var nameP = headerBox.querySelector('p.text-label-lg');
        var roleP = headerBox.querySelector('p.text-caption');
        if (nameP && !nameP.id) nameP.textContent = displayName;
        if (roleP && !roleP.id) roleP.textContent = 'Espace ' + roleText;
      }
    }
  }

  function refreshHeaderNotifications(ctx) {
    if (!ctx || !ctx.authenticated) return;
    var bell = $('notif-bell-btn');
    var dropdown = $('notif-dropdown');
    if (!bell && !dropdown) return;

    var badge = $('notif-unread-badge') || $('topbar-unread-badge') || (bell ? bell.querySelector('span.rounded-full') : null);
    var heading = dropdown ? dropdown.querySelector('h2') : null;
    var preview = $('notif-preview-items') || $('dropdown-notif-list') || (dropdown ? dropdown.querySelector('div.divide-y') : null);

    window.civitrack.call('notifications.list', {})
      .then(function (data) {
        var notifications = Array.isArray(data) ? data.slice() : [];
        var unreadCount = notifications.filter(function (item) { return !item.dateLecture; }).length;
        if (badge) {
          badge.textContent = String(unreadCount);
          badge.hidden = unreadCount === 0;
        }
        if (bell) {
          bell.setAttribute('aria-label', unreadCount > 0 ? ('Notifications, ' + unreadCount + ' non lues') : 'Notifications');
        }
        if (heading) {
          heading.textContent = unreadCount > 0 ? ('Notifications (' + unreadCount + ')') : 'Notifications';
        }
        if (!preview) return;
        notifications.sort(function (a, b) {
          var da = parseDate(a.dateCreation);
          var db = parseDate(b.dateCreation);
          return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
        });
        var latest = notifications.slice(0, 3);
        if (!latest.length) {
          preview.innerHTML = '<p class="p-md text-caption text-light-on-surface-variant">Vous n\'avez aucune notification.</p>';
          return;
        }
        preview.innerHTML = latest.map(function (item) {
          var unread = !item.dateLecture;
          var inner =
            '<div class="flex items-start gap-sm">' +
              '<span class="w-2.5 h-2.5 rounded-full ' + (unread ? 'bg-primary-blue' : 'bg-border-default') + ' mt-1.5 shrink-0" aria-hidden="true"></span>' +
              '<div class="space-y-xs min-w-0">' +
                '<p class="text-label-lg ' + (unread ? 'text-primary-navy' : 'text-light-on-surface-variant') + '">' + esc(item.titre || 'Notification') + '</p>' +
                '<p class="text-caption text-light-on-surface-variant">' + esc(item.contenu || '') + '</p>' +
                '<p class="text-caption text-light-outline">' + esc(fmtDateTime(item.dateCreation)) + '</p>' +
              '</div>' +
            '</div>';
          if (item.idSignalement) {
            return '<button type="button" data-notif-preview-open="' + Number(item.idSignalement) + '" class="block w-full text-left p-md hover:bg-light-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">' + inner + '</button>';
          }
          return '<div class="p-md">' + inner + '</div>';
        }).join('');
        preview.querySelectorAll('[data-notif-preview-open]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (dropdown) dropdown.hidden = true;
            if (bell) bell.setAttribute('aria-expanded', 'false');
            navToDetail(Number(this.getAttribute('data-notif-preview-open')), ctx);
          });
        });
      })
      .catch(function () {
        if (badge) badge.hidden = true;
        if (preview) preview.innerHTML = '<p class="p-md text-caption text-light-on-surface-variant">Notifications indisponibles.</p>';
      });
  }

  function initShell(ctx) {
    if (!initShell._bound) {
      initShell._bound = true;

      var toastClose = $('toast-close-btn');
      if (toastClose) {
        toastClose.addEventListener('click', function () {
          if ($('toast-container')) $('toast-container').hidden = true;
          if ($('toast-banner')) $('toast-banner').hidden = true;
        });
      }
      var fbClose = $('feedback-banner-close');
      if (fbClose) {
        fbClose.addEventListener('click', function () {
          if ($('feedback-banner')) $('feedback-banner').hidden = true;
        });
      }

      // Public mobile navigation drawer
      var mobileNavBtn = $('mobile-nav-btn');
      var mobileNavClose = $('mobile-nav-close');
      var mobileNavBackdrop = $('mobile-nav-backdrop');
      if (mobileNavBtn && mobileNavBackdrop) {
        mobileNavBtn.addEventListener('click', function () {
          mobileNavBackdrop.hidden = false;
          mobileNavBtn.setAttribute('aria-expanded', 'true');
        });
      }
      if (mobileNavClose && mobileNavBackdrop) {
        mobileNavClose.addEventListener('click', function () {
          mobileNavBackdrop.hidden = true;
          if (mobileNavBtn) mobileNavBtn.setAttribute('aria-expanded', 'false');
        });
      }
      if (mobileNavBackdrop) {
        mobileNavBackdrop.addEventListener('click', function (ev) {
          if (ev.target === mobileNavBackdrop) {
            mobileNavBackdrop.hidden = true;
            if (mobileNavBtn) mobileNavBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      // Public map mobile filters drawer
      var openMobFilters = $('open-mobile-filters-btn');
      var closeMobFilters = $('mobile-filters-close');
      var mobFiltersBackdrop = $('mobile-filters-backdrop');
      if (openMobFilters && mobFiltersBackdrop) {
        openMobFilters.addEventListener('click', function () {
          mobFiltersBackdrop.hidden = false;
        });
      }
      if (closeMobFilters && mobFiltersBackdrop) {
        closeMobFilters.addEventListener('click', function () {
          mobFiltersBackdrop.hidden = true;
        });
      }
      if (mobFiltersBackdrop) {
        mobFiltersBackdrop.addEventListener('click', function (ev) {
          if (ev.target === mobFiltersBackdrop) mobFiltersBackdrop.hidden = true;
        });
      }

      // Authenticated sidebar drawer + collapse
      var sidebar = $('app-sidebar');
      var mobileMenuBtn = $('mobile-menu-btn');
      var mobileCloseBtn = $('mobile-close-btn');
      var mobileScrim = $('mobile-scrim');
      var collapseBtn = $('sidebar-collapse-btn');
      var collapseIcon = $('sidebar-collapse-icon');
      var brandRow = $('sidebar-brand-row');
      var isCollapsed = false;

      function setDrawerOpen(open) {
        if (!sidebar) return;
        sidebar.classList.toggle('-translate-x-full', !open);
        sidebar.classList.toggle('translate-x-0', open);
        if (mobileScrim) mobileScrim.hidden = !open;
        if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', String(open));
      }
      if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', function () { setDrawerOpen(true); });
      if (mobileCloseBtn) mobileCloseBtn.addEventListener('click', function () { setDrawerOpen(false); });
      if (mobileScrim) mobileScrim.addEventListener('click', function () { setDrawerOpen(false); });

      if (collapseBtn && sidebar) {
        collapseBtn.addEventListener('click', function () {
          isCollapsed = !isCollapsed;
          sidebar.classList.toggle('w-[72px]', isCollapsed);
          sidebar.classList.toggle('w-64', !isCollapsed);
          collapseBtn.setAttribute('aria-expanded', String(!isCollapsed));
          if (collapseIcon) {
            collapseIcon.classList.remove('ct-svg-hydrated');
            collapseIcon.textContent = isCollapsed ? 'chevron_right' : 'menu_open';
          }
          hydrateIconsNow(collapseBtn);
          sidebar.querySelectorAll('[data-sidebar-label]').forEach(function (el) {
            el.classList.toggle('hidden', isCollapsed);
          });
          if (brandRow) {
            brandRow.classList.toggle('justify-center', isCollapsed);
            brandRow.classList.toggle('justify-between', !isCollapsed);
            if (brandRow.firstElementChild) brandRow.firstElementChild.classList.toggle('hidden', isCollapsed);
          }
          sidebar.querySelectorAll('[data-nav-link]').forEach(function (lnk) {
            lnk.classList.toggle('justify-center', isCollapsed);
            lnk.classList.toggle('px-0', isCollapsed);
            lnk.classList.toggle('px-md', !isCollapsed);
          });
        });
      }

      // Topbar Notification & Profile Dropdowns
      var notifBtn = $('notif-bell-btn');
      var notifDrop = $('notif-dropdown');
      var profBtn = $('profile-menu-btn');
      var profDrop = $('profile-dropdown');

      function closeTopDropdowns() {
        if (notifDrop) notifDrop.hidden = true;
        if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');
        if (profDrop) profDrop.hidden = true;
        if (profBtn) profBtn.setAttribute('aria-expanded', 'false');
      }

      if (notifBtn && notifDrop) {
        notifBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var willOpen = notifDrop.hidden;
          closeTopDropdowns();
          notifDrop.hidden = !willOpen;
          notifBtn.setAttribute('aria-expanded', String(willOpen));
        });
      }
      if (profBtn && profDrop) {
        profBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var willOpen = profDrop.hidden;
          closeTopDropdowns();
          profDrop.hidden = !willOpen;
          profBtn.setAttribute('aria-expanded', String(willOpen));
        });
      }
      document.addEventListener('click', function (ev) {
        if (notifDrop && !notifDrop.hidden && !ev.target.closest('#notif-wrap')) {
          notifDrop.hidden = true;
          if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');
        }
        if (profDrop && !profDrop.hidden && !ev.target.closest('#profile-wrap')) {
          profDrop.hidden = true;
          if (profBtn) profBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          closeTopDropdowns();
          setDrawerOpen(false);
          if (mobileNavBackdrop) mobileNavBackdrop.hidden = true;
          if (mobFiltersBackdrop) mobFiltersBackdrop.hidden = true;
        }
      });

      // Responsive admin filter grid toggle (D2, D4, D5, D7)
      var mobFilterToggle = $('mobile-filters-toggle');
      if (mobFilterToggle) {
        var gridId = mobFilterToggle.getAttribute('aria-controls');
        var filtersGrid = gridId ? $(gridId) : null;
        if (filtersGrid) {
          mobFilterToggle.addEventListener('click', function () {
            var expanded = mobFilterToggle.getAttribute('aria-expanded') === 'true';
            mobFilterToggle.setAttribute('aria-expanded', String(!expanded));
            filtersGrid.classList.toggle('hidden', expanded);
            filtersGrid.classList.toggle('grid', !expanded);
          });
        }
      }
    }

    syncSharedRoleChrome(ctx);
    hydrateHeaderUser(ctx);
    refreshHeaderNotifications(ctx);
  }

  /* =====================================================================
     2. PAGE HANDLERS
  ====================================================================== */
  var HANDLERS = {};

  /* --- PUBLIC: LOGIN --- */
  HANDLERS.civitrack_connexion = function () {
    var form = cloneClean($('login-form'));
    if (!form) return;
    var emailEl = $('login-email');
    var pwdEl = $('login-password');
    var errEmail = $('err-login-email');
    var errPwd = $('err-login-password');
    var errInvalid = $('login-error-invalid');
    var errInactive = $('login-error-inactive');
    var errNet = $('login-error-network');
    var submitBtn = $('login-submit-btn');
    var spinner = $('login-submit-spinner');
    var label = $('login-submit-label');

    bindPasswordToggle($('toggle-pwd-btn'), pwdEl, $('toggle-pwd-icon'));

    function hideErrors() {
      if (errEmail) errEmail.hidden = true;
      if (errPwd) errPwd.hidden = true;
      if (errInvalid) errInvalid.hidden = true;
      if (errInactive) errInactive.hidden = true;
      if (errNet) errNet.hidden = true;
    }

    var forgotBtn = cloneClean($('forgot-pwd-btn'));
    var recClose = cloneClean($('recovery-dialog-close'));
    var recCancel = cloneClean($('recovery-dialog-cancel'));
    var recForm = cloneClean($('recovery-form'));
    var recBackdrop = $('recovery-modal-backdrop');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', function () {
        if ($('recovery-error-banner')) $('recovery-error-banner').hidden = true;
        if ($('recovery-success-banner')) $('recovery-success-banner').hidden = true;
        openDlg('dialog-forgot-password');
      });
    }
    [recClose, recCancel].forEach(function (b) {
      if (b) b.addEventListener('click', function () { closeDlg('dialog-forgot-password'); });
    });
    if (recBackdrop) {
      recBackdrop.addEventListener('click', function (ev) {
        if (ev.target === recBackdrop) closeDlg('dialog-forgot-password');
      });
    }
    if (recForm) {
      recForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var rEmail = ($('recovery-email') && $('recovery-email').value || '').trim();
        if (!rEmail || rEmail.indexOf('@') < 1) {
          if ($('err-recovery-email')) {
            $('err-recovery-email').textContent = 'Veuillez saisir une adresse e-mail valide.';
            $('err-recovery-email').hidden = false;
          }
          return;
        }
        if ($('err-recovery-email')) $('err-recovery-email').hidden = true;
        if ($('recovery-success-text')) {
          $('recovery-success-text').textContent = 'Veuillez contacter un administrateur CiviTrack pour réinitialiser le mot de passe du compte ' + rEmail + '.';
        }
        if ($('recovery-success-banner')) $('recovery-success-banner').hidden = false;
      });
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      hideErrors();
      var email = (emailEl.value || '').trim();
      var pwd = pwdEl.value || '';
      if (!email || email.indexOf('@') < 1) {
        if (errEmail) { errEmail.textContent = 'Veuillez saisir une adresse e-mail valide.'; errEmail.hidden = false; }
        return;
      }
      if (!pwd) {
        if (errPwd) { errPwd.textContent = 'Le mot de passe est obligatoire.'; errPwd.hidden = false; }
        return;
      }
      if (submitBtn) submitBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (label) label.textContent = 'Connexion en cours...';

      window.civitrack.call('auth.login', { email: email, password: pwd })
        .then(function (res) {
          window.civitrack.navigate(res.defaultRoute || '/public/map');
        })
        .catch(function (err) {
          var msg = (err && err.message) ? err.message : 'Identifiants invalides';
          if (msg.toLowerCase().indexOf('inactif') >= 0 && errInactive) {
            errInactive.hidden = false;
          } else if (errInvalid) {
            errInvalid.hidden = false;
            var p = errInvalid.querySelector('p');
            if (p) p.textContent = msg;
          } else {
            showToast(msg, true);
          }
        })
        .finally(function () {
          if (submitBtn) submitBtn.disabled = false;
          if (spinner) spinner.hidden = true;
          if (label) label.textContent = 'Se connecter';
        });
    });
  };

  /* --- PUBLIC: REGISTER --- */
  HANDLERS.civitrack_inscription = function () {
    var form = cloneClean($('register-form'));
    if (!form) return;
    var fullEl = $('register-fullname');
    var emailEl = $('register-email');
    var pwdEl = $('register-password');
    var phoneEl = $('register-phone');
    var termsEl = $('register-terms');
    var btn = $('register-submit-btn');
    var spinner = $('register-submit-spinner');
    var label = $('register-submit-label');

    bindPasswordToggle($('toggle-pwd-btn'), pwdEl, $('toggle-pwd-icon'));

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      ['err-register-fullname', 'err-register-email', 'err-register-password', 'err-register-phone', 'err-register-terms'].forEach(function (id) {
        var el = $(id);
        if (el) el.hidden = true;
      });
      var full = (fullEl.value || '').trim();
      var email = (emailEl.value || '').trim();
      var pwd = pwdEl.value || '';
      var phone = (phoneEl.value || '').trim();
      if (full.length < 3) {
        var ef = $('err-register-fullname');
        if (ef) { ef.textContent = 'Nom complet obligatoire (min. 3 caractères).'; ef.hidden = false; }
        return;
      }
      if (!email || email.indexOf('@') < 1) {
        var ee = $('err-register-email');
        if (ee) { ee.textContent = 'Adresse e-mail invalide.'; ee.hidden = false; }
        return;
      }
      if (pwd.length < 6) {
        var ep = $('err-register-password');
        if (ep) { ep.textContent = 'Le mot de passe doit contenir au moins 6 caractères.'; ep.hidden = false; }
        return;
      }
      if (termsEl && !termsEl.checked) {
        var et = $('err-register-terms');
        if (et) { et.textContent = 'Vous devez accepter les conditions d\'utilisation.'; et.hidden = false; }
        return;
      }
      var parts = full.split(/\s+/);
      var prenom = parts[0];
      var nom = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];

      if (btn) btn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (label) label.textContent = 'Création du compte...';

      window.civitrack.call('auth.register', {
        prenom: prenom,
        nom: nom,
        email: email,
        telephone: phone || null,
        adresse: '',
        password: pwd
      }).then(function (res) {
        window.civitrack.navigate(res.defaultRoute || '/citizen/dashboard');
      }).catch(function (err) {
        showToast((err && err.message) ? err.message : 'Erreur lors de l\'inscription', true);
      }).finally(function () {
        if (btn) btn.disabled = false;
        if (spinner) spinner.hidden = true;
        if (label) label.textContent = 'Créer mon compte';
      });
    });
  };

  /* --- PUBLIC: MAP --- */
  HANDLERS.civitrack_carte_publique = function (ctx) {
    var searchEl = cloneClean($('map-search-input'));
    var clearSearchBtn = cloneClean($('clear-search-btn'));
    var geoSuggestMenu = $('map-geo-suggestions');
    var addressBanner = $('map-address-banner');
    var addressBannerText = $('map-address-banner-text');
    var clearAddressBtn = cloneClean($('clear-address-focus-btn'));
    var catEl = cloneClean($('filter-category'));
    var statusEl = cloneClean($('filter-status'));
    var dateEl = cloneClean($('filter-date'));
    var zoneEl = cloneClean($('filter-zone'));
    var mCatEl = cloneClean($('m-filter-category'));
    var mStatusEl = cloneClean($('m-filter-status'));
    var mDateEl = cloneClean($('m-filter-date'));
    var mZoneEl = cloneClean($('m-filter-zone'));
    var applyBtn = cloneClean($('apply-filters-btn'));
    var resetBtn = cloneClean($('reset-filters-btn'));
    var mApplyBtn = cloneClean($('m-apply-filters-btn'));
    var mResetBtn = cloneClean($('m-reset-filters-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-btn'));
    var retryBtn = cloneClean($('retry-map-btn'));
    var zoomInBtn = cloneClean($('zoom-in-btn'));
    var zoomOutBtn = cloneClean($('zoom-out-btn'));
    var locateBtn = cloneClean($('locate-btn'));

    var leafletCanvas = $('leaflet-map-canvas');
    var mapViewport = $('map-viewport');
    var markersLayer = $('map-markers-layer');
    var previewCard = $('desktop-preview-card');
    var mobilePreviewCard = $('mobile-preview-card');
    var emptyOverlay = $('map-empty-overlay');
    var loadingOverlay = $('map-loading-overlay');
    var errorOverlay = $('map-error-overlay');
    var countText = $('result-count-text');
    var chipsEl = $('active-filter-chips');
    var zoomLabel = $('zoom-level-label');
    var attributionCaption = $('map-attribution-caption');
    var mobileBackdrop = $('mobile-filters-backdrop');

    var stateStrip = document.querySelector('[aria-label="Simulation d\'état de carte"]');
    if (stateStrip) stateStrip.hidden = true;
    document.querySelectorAll('[data-map-state]').forEach(function (b) { cloneClean(b); });

    var STATUS_COLORS = {
      VALIDE: '#2878C8',
      AFFECTE_AU_SERVICE_COMPETENT: '#142D4E',
      INTERVENTION_PROGRAMMEE: '#D97706',
      EN_COURS_INTERVENTION: '#B45309',
      RESOLU: '#0F766E'
    };

    var reports = [];
    var zonesById = {};
    var selectedId = null;
    var userClosedPreview = false;
    var focusedAddress = null;
    var geoSuggestItems = [];
    var geoTimer = null;
    var fallbackZoom = 1;
    var hasDoneInitialFit = false;

    var leafletMap = null;
    var leafletMarkerGroup = null;
    var leafletFocusGroup = null;
    var leafletMarkersById = Object.create(null);

    if (typeof L !== 'undefined' && leafletCanvas) {
      try {
        leafletMap = L.map(leafletCanvas, {
          zoomControl: false,
          center: [36.812, 10.186],
          zoom: 12
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 19
        }).addTo(leafletMap);
        leafletMarkerGroup = L.layerGroup().addTo(leafletMap);
        leafletFocusGroup = L.layerGroup().addTo(leafletMap);
        if (mapViewport) mapViewport.hidden = true;

        var updateLeafletZoomLabel = function () {
          if (!zoomLabel || !leafletMap) return;
          var pct = Math.round(Math.pow(2, leafletMap.getZoom() - 12) * 100);
          zoomLabel.textContent = pct + '%';
        };
        leafletMap.on('zoomend', updateLeafletZoomLabel);
        updateLeafletZoomLabel();

        leafletMap.on('click', function () {
          if (geoSuggestMenu) geoSuggestMenu.hidden = true;
          if (selectedId !== null) {
            userClosedPreview = true;
            selectedId = null;
            updateSelectionOnly();
          }
        });
      } catch (_) {
        leafletMap = null;
      }
    }

    if (!leafletMap) {
      if (leafletCanvas) leafletCanvas.hidden = true;
      if (mapViewport) mapViewport.hidden = false;
      if (attributionCaption) {
        attributionCaption.textContent = 'Fond schématique local — carte OpenStreetMap indisponible hors ligne.';
      }
    }

    function applyFallbackZoom(delta) {
      fallbackZoom = Math.max(0.7, Math.min(1.75, fallbackZoom + delta));
      if (mapViewport) mapViewport.style.transform = 'scale(' + fallbackZoom.toFixed(2) + ')';
      if (zoomLabel) zoomLabel.textContent = Math.round(fallbackZoom * 100) + '%';
    }

    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', function () {
        if (leafletMap) leafletMap.zoomIn();
        else applyFallbackZoom(0.15);
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', function () {
        if (leafletMap) leafletMap.zoomOut();
        else applyFallbackZoom(-0.15);
      });
    }
    if (locateBtn) {
      locateBtn.addEventListener('click', function () {
        clearFocusedAddress();
        if (leafletMap) {
          var visible = getFiltered();
          fitLeafletToReports(visible);
        } else {
          fallbackZoom = 1;
          applyFallbackZoom(0);
        }
        showToast('Carte recentrée sur les signalements publics.');
      });
    }

    function fitLeafletToReports(list) {
      if (!leafletMap) return;
      var coords = (list || []).filter(function (r) {
        return isFinite(Number(r.latitude)) && isFinite(Number(r.longitude));
      }).map(function (r) {
        return [Number(r.latitude), Number(r.longitude)];
      });
      if (coords.length > 1) {
        leafletMap.fitBounds(L.latLngBounds(coords), { padding: [48, 48], maxZoom: 15, animate: true });
      } else if (coords.length === 1) {
        leafletMap.setView(coords[0], 14, { animate: true });
      } else {
        leafletMap.setView([36.812, 10.186], 12, { animate: true });
      }
    }

    function syncToMobile() {
      if (mCatEl && catEl) mCatEl.value = catEl.value;
      if (mStatusEl && statusEl) mStatusEl.value = statusEl.value;
      if (mDateEl && dateEl) mDateEl.value = dateEl.value;
      if (mZoneEl && zoneEl) mZoneEl.value = zoneEl.value;
    }

    function syncFromMobile() {
      if (catEl && mCatEl) catEl.value = mCatEl.value;
      if (statusEl && mStatusEl) statusEl.value = mStatusEl.value;
      if (dateEl && mDateEl) dateEl.value = mDateEl.value;
      if (zoneEl && mZoneEl) zoneEl.value = mZoneEl.value;
    }

    function clearFocusedAddress() {
      focusedAddress = null;
      if (leafletFocusGroup) leafletFocusGroup.clearLayers();
      if (addressBanner) addressBanner.hidden = true;
    }

    function renderFocusedAddressPin() {
      if (leafletFocusGroup) leafletFocusGroup.clearLayers();
      if (!focusedAddress) {
        if (addressBanner) addressBanner.hidden = true;
        return;
      }
      if (addressBannerText) {
        addressBannerText.textContent = 'Adresse localisée : ' + focusedAddress.label +
          (focusedAddress.zoneName ? ' (' + focusedAddress.zoneName + ')' : '');
      }
      if (addressBanner) {
        addressBanner.hidden = false;
        hydrateIconsNow(addressBanner);
      }
      if (leafletMap && leafletFocusGroup) {
        var targetIcon = L.divIcon({
          className: 'ct-focus-address-pin',
          html: '<div style="width:28px;height:28px;border-radius:9999px;background:#DC2626;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(20,45,78,0.35);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;display:block;"></span></div>',
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });
        L.marker([focusedAddress.lat, focusedAddress.lng], { icon: targetIcon, zIndexOffset: 900 })
          .bindTooltip(focusedAddress.label, { direction: 'top', offset: [0, -14] })
          .addTo(leafletFocusGroup);
      }
    }

    function applyFocusedAddress(item, rawQuery) {
      if (!item || !isFinite(Number(item.latitude)) || !isFinite(Number(item.longitude))) return;
      var lat = Number(item.latitude);
      var lng = Number(item.longitude);
      var label = item.formatted || rawQuery || (lat.toFixed(5) + ', ' + lng.toFixed(5));
      focusedAddress = {
        lat: lat,
        lng: lng,
        label: label,
        zoneName: item.suggestedZoneName || null
      };
      if (geoSuggestMenu) geoSuggestMenu.hidden = true;

      var qLower = (label || '').trim().toLowerCase();
      var hasLiteralMatch = qLower && reports.some(function (r) {
        var hay = ((r.reference || '') + ' ' + (r.titre || '') + ' ' + (r.adresse || '')).toLowerCase();
        return hay.indexOf(qLower) >= 0;
      });
      if (searchEl) {
        searchEl.value = hasLiteralMatch ? label : '';
      }

      render();
      renderFocusedAddressPin();
      if (leafletMap) {
        leafletMap.setView([lat, lng], 15, { animate: true });
      }
    }

    function lookupAndFocusAddress(query) {
      var q = (query || '').trim();
      if (q.length < 2) return;
      if (geoSuggestItems.length > 0 && geoSuggestMenu && !geoSuggestMenu.hidden) {
        applyFocusedAddress(geoSuggestItems[0], q);
        return;
      }
      callGeoApi('geocode', { text: q, limit: 5 })
        .then(function (res) {
          var list = res && Array.isArray(res.suggestions) ? res.suggestions : [];
          if (list.length > 0) {
            applyFocusedAddress(list[0], q);
          } else {
            showToast((res && res.message) ? res.message : 'Aucune adresse trouvée pour « ' + q + ' ».', true);
          }
        })
        .catch(function () {
          showToast('Service de géocodage Geoapify indisponible.', true);
        });
    }

    function hideGeoSuggestions() {
      if (geoSuggestMenu) {
        geoSuggestMenu.hidden = true;
      }
    }

    function resetAllFilters() {
      if (searchEl) searchEl.value = '';
      if (catEl) catEl.value = '';
      if (statusEl) statusEl.value = '';
      if (dateEl) dateEl.value = '';
      if (zoneEl) zoneEl.value = '';
      clearFocusedAddress();
      hideGeoSuggestions();
      syncToMobile();
      render();
      if (leafletMap) fitLeafletToReports(getFiltered());
    }

    function getFiltered() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var cat = catEl ? catEl.value : '';
      var st = statusEl ? statusEl.value : '';
      var dt = dateEl ? dateEl.value : '';
      var zn = zoneEl ? zoneEl.value : '';
      return reports.filter(function (r) {
        if (q) {
          var hay = ((r.reference || '') + ' ' + (r.titre || '') + ' ' + (r.adresse || '') + ' ' + typeLabel(r.typeProbleme)).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        if (cat && cat !== 'all' && r.typeProbleme !== cat && typeLabel(r.typeProbleme) !== cat) return false;
        if (st && st !== 'all' && r.statut !== st) return false;
        if (zn && zn !== 'all' && String(r.idZone) !== String(zn)) return false;
        if (dt && dt !== 'all' && !matchesDateFilter(r.dateCreation, dt)) return false;
        return true;
      });
    }

    function renderChips() {
      if (!chipsEl) return;
      var chips = [];
      var q = ((searchEl && searchEl.value) || '').trim();
      if (q) chips.push({ key: 'query', label: 'Recherche : « ' + q + ' »' });
      if (catEl && catEl.value) chips.push({ key: 'category', label: typeLabel(catEl.value) });
      if (statusEl && statusEl.value) chips.push({ key: 'status', label: statusMeta(statusEl.value).label });
      if (dateEl && dateEl.value) {
        var dLabels = { today: 'Aujourd\'hui', '7d': '7 derniers jours', '30d': '30 derniers jours' };
        chips.push({ key: 'date', label: dLabels[dateEl.value] || dateEl.value });
      }
      if (zoneEl && zoneEl.value) {
        var zObj = zonesById[zoneEl.value];
        chips.push({ key: 'zone', label: zObj ? zObj.nom : ('Zone #' + zoneEl.value) });
      }
      chipsEl.innerHTML = '';
      chips.forEach(function (c) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Retirer le filtre ' + c.label);
        btn.className = 'inline-flex items-center gap-xs px-sm py-0.5 rounded-full bg-light-primary-container border border-primary-blue/30 text-primary-navy text-caption hover:bg-light-primary-container/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring';
        btn.innerHTML = '<span>' + esc(c.label) + '</span><span class="material-symbols-outlined text-sm" aria-hidden="true">close</span>';
        btn.addEventListener('click', function () {
          if (c.key === 'query' && searchEl) searchEl.value = '';
          if (c.key === 'category' && catEl) catEl.value = '';
          if (c.key === 'status' && statusEl) statusEl.value = '';
          if (c.key === 'date' && dateEl) dateEl.value = '';
          if (c.key === 'zone' && zoneEl) zoneEl.value = '';
          syncToMobile();
          render();
        });
        chipsEl.appendChild(btn);
      });
      hydrateIconsNow(chipsEl);
    }

    function buildPreviewHtml(report) {
      var meta = statusMeta(report.statut);
      var z = zonesById[report.idZone];
      return (
        '<div class="flex items-start justify-between gap-sm">' +
          '<div class="min-w-0">' +
            '<span class="font-stat text-caption text-primary-hover block">#' + esc(report.reference) + '</span>' +
            '<h3 class="text-card-title text-primary-navy">' + esc(report.titre) + '</h3>' +
          '</div>' +
          '<button type="button" data-close-preview aria-label="Fermer l\'aperçu" class="w-9 h-9 rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant flex items-center justify-center shrink-0">' +
            '<span class="material-symbols-outlined text-lg" aria-hidden="true">close</span>' +
          '</button>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-xs">' +
          renderBadge(meta, true) +
          '<span class="px-sm py-0.5 rounded-full bg-light-surface-variant border border-border-subtle text-caption text-light-on-surface-variant">' + esc(typeLabel(report.typeProbleme)) + '</span>' +
        '</div>' +
        '<div class="space-y-xs text-caption text-light-on-surface-variant">' +
          '<p class="flex items-center gap-xs"><span class="material-symbols-outlined text-sm text-primary-blue shrink-0" aria-hidden="true">location_on</span><span>' + esc(report.adresse || (z ? z.nom : 'Localisation GPS')) + '</span></p>' +
          '<p class="flex items-center gap-xs"><span class="material-symbols-outlined text-sm text-primary-blue shrink-0" aria-hidden="true">calendar_today</span><span class="font-stat">' + esc(fmtDate(report.dateCreation)) + '</span></p>' +
        '</div>' +
        '<div class="pt-xs">' +
          '<button type="button" data-preview-details class="w-full min-h-[42px] px-md rounded-DEFAULT bg-primary-blue hover:bg-primary-hover text-light-on-primary text-button flex items-center justify-center gap-xs">' +
            '<span>Voir les détails</span>' +
            '<span class="material-symbols-outlined text-base" aria-hidden="true">chevron_right</span>' +
          '</button>' +
        '</div>'
      );
    }

    function renderPreview(report) {
      if (!report) {
        if (previewCard) {
          previewCard.hidden = true;
          previewCard.innerHTML = '';
        }
        if (mobilePreviewCard) {
          mobilePreviewCard.hidden = true;
          mobilePreviewCard.innerHTML = '';
        }
        return;
      }
      var inner = buildPreviewHtml(report);
      if (previewCard) {
        previewCard.innerHTML = '<div class="p-lg space-y-sm">' + inner + '</div>';
        previewCard.hidden = false;
        hydrateIconsNow(previewCard);
      }
      if (mobilePreviewCard) {
        mobilePreviewCard.innerHTML = inner;
        mobilePreviewCard.hidden = false;
        hydrateIconsNow(mobilePreviewCard);
      }
      [previewCard, mobilePreviewCard].forEach(function (card) {
        if (!card) return;
        var closeBtn = card.querySelector('[data-close-preview]');
        if (closeBtn) {
          closeBtn.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            userClosedPreview = true;
            selectedId = null;
            updateSelectionOnly();
          });
        }
        var openBtn = card.querySelector('[data-preview-details]');
        if (openBtn) {
          openBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            navToDetail(report.id, ctx);
          });
        }
      });
    }

    function computeCoords(items) {
      if (!items.length) return [];
      var lats = items.map(function (i) { return Number(i.latitude) || 36.8; });
      var lngs = items.map(function (i) { return Number(i.longitude) || 10.18; });
      var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
      var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
      var latSpan = Math.max(0.01, maxLat - minLat);
      var lngSpan = Math.max(0.01, maxLng - minLng);
      return items.map(function (r, idx) {
        var x = maxLng === minLng ? (20 + (idx * 17) % 60) : (14 + ((r.longitude - minLng) / lngSpan) * 72);
        var y = maxLat === minLat ? (22 + (idx * 19) % 56) : (16 + (1 - (r.latitude - minLat) / latSpan) * 68);
        return { report: r, x: Math.max(8, Math.min(92, x)), y: Math.max(10, Math.min(88, y)) };
      });
    }

    function updateSelectionOnly() {
      var list = getFiltered();
      var sel = selectedId !== null ? (list.find(function (r) { return r.id === selectedId; }) || null) : null;
      if (!sel) selectedId = null;

      if (leafletMap) {
        Object.keys(leafletMarkersById).forEach(function (idKey) {
          var entry = leafletMarkersById[idKey];
          if (!entry) return;
          var active = Number(idKey) === selectedId;
          entry.marker.setRadius(active ? 12 : 9);
          entry.marker.setStyle({
            color: active ? '#142D4E' : '#FFFFFF',
            weight: active ? 3.5 : 2,
            fillColor: entry.color,
            fillOpacity: active ? 1 : 0.92
          });
          if (active) entry.marker.bringToFront();
        });
      } else if (markersLayer) {
        markersLayer.querySelectorAll('[data-map-id]').forEach(function (btn) {
          var active = Number(btn.getAttribute('data-map-id')) === selectedId;
          btn.className = 'absolute pointer-events-auto flex items-center justify-center rounded-full shadow-md transition-transform ' +
            (active ? 'w-11 h-11 bg-primary-navy text-light-on-primary ring-4 ring-primary-blue/35 scale-110 z-20' : 'w-9 h-9 bg-surface text-primary-blue border-2 border-primary-blue hover:scale-110 z-10');
        });
      }

      renderPreview(sel);
    }

    function render() {
      if (clearSearchBtn) {
        clearSearchBtn.hidden = !((searchEl && searchEl.value) || '').trim();
        hydrateIconsNow(clearSearchBtn);
      }
      renderChips();
      var list = getFiltered();
      if (countText) countText.textContent = list.length + (list.length > 1 ? ' signalements visibles' : ' signalement visible');
      if (emptyOverlay) {
        emptyOverlay.hidden = list.length > 0;
        if (list.length === 0) hydrateIconsNow(emptyOverlay);
      }

      if (selectedId !== null && !list.some(function (r) { return r.id === selectedId; })) {
        selectedId = null;
      }

      if (leafletMap && leafletMarkerGroup) {
        leafletMarkerGroup.clearLayers();
        leafletMarkersById = Object.create(null);

        list.forEach(function (r) {
          var lat = Number(r.latitude);
          var lng = Number(r.longitude);
          if (!isFinite(lat) || !isFinite(lng)) return;
          var color = STATUS_COLORS[r.statut] || '#64748B';
          var active = r.id === selectedId;
          var marker = L.circleMarker([lat, lng], {
            radius: active ? 12 : 9,
            color: active ? '#142D4E' : '#FFFFFF',
            weight: active ? 3.5 : 2,
            fillColor: color,
            fillOpacity: active ? 1 : 0.92
          });
          marker.bindTooltip('#' + r.reference + ' — ' + r.titre, {
            direction: 'top',
            offset: [0, -10]
          });
          marker.on('click', function (ev) {
            if (L.DomEvent && L.DomEvent.stopPropagation) L.DomEvent.stopPropagation(ev);
            userClosedPreview = false;
            selectedId = r.id;
            updateSelectionOnly();
          });
          marker.addTo(leafletMarkerGroup);
          if (active) marker.bringToFront();
          leafletMarkersById[r.id] = { marker: marker, color: color };
        });

        renderFocusedAddressPin();
        if (!hasDoneInitialFit && list.length > 0 && !focusedAddress) {
          hasDoneInitialFit = true;
          fitLeafletToReports(list);
        }
      } else if (markersLayer) {
        var points = computeCoords(list);
        markersLayer.innerHTML = points.map(function (pt) {
          var r = pt.report;
          var active = r.id === selectedId;
          var ic = TYPE_ICONS[r.typeProbleme] || 'location_on';
          return '<button type="button" data-map-id="' + r.id + '" style="left:' + pt.x.toFixed(1) + '%;top:' + pt.y.toFixed(1) + '%;transform:translate(-50%,-50%);" ' +
            'class="absolute pointer-events-auto flex items-center justify-center rounded-full shadow-md transition-transform ' +
            (active ? 'w-11 h-11 bg-primary-navy text-light-on-primary ring-4 ring-primary-blue/35 scale-110 z-20' : 'w-9 h-9 bg-surface text-primary-blue border-2 border-primary-blue hover:scale-110 z-10') +
            '" title="' + esc(r.reference + ' — ' + r.titre) + '">' +
            '<span class="material-symbols-outlined text-lg" aria-hidden="true">' + esc(ic) + '</span>' +
            '</button>';
        }).join('');
        hydrateIconsNow(markersLayer);

        var buttons = markersLayer.querySelectorAll('[data-map-id]');
        for (var i = 0; i < buttons.length; i++) {
          buttons[i].addEventListener('click', function (ev) {
            ev.stopPropagation();
            userClosedPreview = false;
            selectedId = Number(this.getAttribute('data-map-id'));
            updateSelectionOnly();
          });
        }
      }

      var sel = selectedId !== null ? (list.find(function (r) { return r.id === selectedId; }) || null) : null;
      renderPreview(sel);
    }

    function populateFilterSelects(zones) {
      var zOpts = '<option value="">Toutes les zones</option>' + zones.map(function (z) {
        return '<option value="' + z.id + '">' + esc(z.nom) + '</option>';
      }).join('');
      var cOpts = '<option value="">Toutes les catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
      var sOpts = '<option value="">Tous les statuts</option>' +
        ['VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU'].map(function (s) {
          return '<option value="' + s + '">' + esc(statusMeta(s).shortLabel) + '</option>';
        }).join('');
      [zoneEl, mZoneEl].forEach(function (el) { if (el) el.innerHTML = zOpts; });
      [catEl, mCatEl].forEach(function (el) { if (el) el.innerHTML = cOpts; });
      [statusEl, mStatusEl].forEach(function (el) { if (el) el.innerHTML = sOpts; });
    }

    function loadData() {
      if (loadingOverlay) loadingOverlay.hidden = false;
      if (errorOverlay) errorOverlay.hidden = true;
      Promise.all([
        window.civitrack.call('signalements.public', {}),
        window.civitrack.call('zones.list', {})
      ]).then(function (arr) {
        reports = Array.isArray(arr[0]) ? arr[0] : [];
        var zones = Array.isArray(arr[1]) ? arr[1] : [];
        zonesById = {};
        zones.forEach(function (z) { zonesById[z.id] = z; });
        populateFilterSelects(zones);
        userClosedPreview = false;
        selectedId = reports.length ? reports[0].id : null;
        render();
      }).catch(function (err) {
        if (errorOverlay) errorOverlay.hidden = false;
        showToast((err && err.message) ? err.message : 'Erreur de chargement de la carte', true);
      }).finally(function () {
        if (loadingOverlay) loadingOverlay.hidden = true;
      });
    }

    [catEl, statusEl, dateEl, zoneEl].forEach(function (el) {
      if (el) el.addEventListener('change', function () {
        syncToMobile();
        render();
        if (leafletMap && !focusedAddress) fitLeafletToReports(getFiltered());
      });
    });

    if (searchEl) {
      searchEl.addEventListener('input', function () {
        render();
        if (geoTimer) clearTimeout(geoTimer);
        var q = (searchEl.value || '').trim();
        if (q.length < 3) {
          geoSuggestItems = [];
          hideGeoSuggestions();
          return;
        }
        geoTimer = setTimeout(function () {
          var center = leafletMap ? leafletMap.getCenter() : { lat: 36.812, lng: 10.186 };
          callGeoApi('autocomplete', { text: q, lat: center.lat, lng: center.lng, limit: 5 })
            .then(function (res) {
              var list = res && Array.isArray(res.suggestions) ? res.suggestions : [];
              geoSuggestItems = list;
              if (!geoSuggestMenu || !list.length) {
                hideGeoSuggestions();
                return;
              }
              geoSuggestMenu.innerHTML = list.map(function (item, idx) {
                return '<button type="button" data-map-geo-idx="' + idx + '" class="w-full text-left px-md py-sm text-body-md hover:bg-light-surface-variant flex items-center justify-between gap-sm">' +
                  '<span class="flex items-center gap-xs min-w-0">' +
                    '<span class="material-symbols-outlined text-base text-primary-blue shrink-0" aria-hidden="true">location_on</span>' +
                    '<span class="truncate text-primary-navy">' + esc(item.formatted) + '</span>' +
                  '</span>' +
                  (item.suggestedZoneName ? '<span class="text-caption font-bold text-primary-blue shrink-0">' + esc(item.suggestedZoneName) + '</span>' : '') +
                '</button>';
              }).join('');
              geoSuggestMenu.hidden = false;
              hydrateIconsNow(geoSuggestMenu);
              geoSuggestMenu.querySelectorAll('[data-map-geo-idx]').forEach(function (btn) {
                btn.addEventListener('click', function (ev) {
                  ev.stopPropagation();
                  var item = list[Number(this.getAttribute('data-map-geo-idx'))];
                  applyFocusedAddress(item, q);
                });
              });
            })
            .catch(function () {
              geoSuggestItems = [];
              hideGeoSuggestions();
            });
        }, 300);
      });
      searchEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          lookupAndFocusAddress(searchEl.value);
        } else if (ev.key === 'Escape') {
          hideGeoSuggestions();
        }
      });
    }

    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', function () {
        if (searchEl) searchEl.value = '';
        geoSuggestItems = [];
        hideGeoSuggestions();
        render();
      });
    }
    if (clearAddressBtn) {
      clearAddressBtn.addEventListener('click', function () {
        clearFocusedAddress();
        if (leafletMap) fitLeafletToReports(getFiltered());
      });
    }
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        syncToMobile();
        render();
        var q = (searchEl && searchEl.value || '').trim();
        if (q.length >= 3 && getFiltered().length === 0) {
          lookupAndFocusAddress(q);
        } else if (leafletMap && !focusedAddress) {
          fitLeafletToReports(getFiltered());
        }
      });
    }
    if (mApplyBtn) mApplyBtn.addEventListener('click', function () {
      syncFromMobile();
      if (mobileBackdrop) mobileBackdrop.hidden = true;
      render();
      if (leafletMap && !focusedAddress) fitLeafletToReports(getFiltered());
    });
    [resetBtn, emptyResetBtn].forEach(function (btn) {
      if (btn) btn.addEventListener('click', resetAllFilters);
    });
    if (mResetBtn) mResetBtn.addEventListener('click', function () {
      resetAllFilters();
      if (mobileBackdrop) mobileBackdrop.hidden = true;
    });
    if (retryBtn) retryBtn.addEventListener('click', loadData);

    document.addEventListener('click', function (ev) {
      if (geoSuggestMenu && !geoSuggestMenu.hidden &&
          !ev.target.closest('#map-geo-suggestions') &&
          !ev.target.closest('#map-search-input')) {
        hideGeoSuggestions();
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (geoSuggestMenu && !geoSuggestMenu.hidden) {
        hideGeoSuggestions();
        return;
      }
      if (selectedId !== null) {
        userClosedPreview = true;
        selectedId = null;
        updateSelectionOnly();
      }
    });

    loadData();
  };

  /* --- PUBLIC: REPORT DETAIL --- */
  HANDLERS.civitrack_d_tails_du_signalement_public = function (ctx) {
    var loadedEl = $('state-loaded');
    var loadingEl = $('state-loading');
    var notFoundEl = $('state-not-found');
    var unavailEl = $('state-unavailable');
    var errEl = $('state-api-error');

    function setState(mode) {
      if (loadedEl) loadedEl.hidden = mode !== 'loaded';
      if (loadingEl) loadingEl.hidden = mode !== 'loading';
      if (notFoundEl) notFoundEl.hidden = mode !== 'notfound';
      if (unavailEl) unavailEl.hidden = mode !== 'unavailable';
      if (errEl) errEl.hidden = mode !== 'error';
    }

    function renderDetail(detail) {
      var s = detail.signalement;
      if (!s) { setState('notfound'); return; }
      var meta = statusMeta(s.statut);
      var zone = detail.zone;
      var service = detail.service;
      var hist = Array.isArray(detail.historique) ? detail.historique : [];
      var comments = Array.isArray(detail.commentaires) ? detail.commentaires : [];
      var confCount = Number(detail.confirmationsCount || 0);
      var hasConfirmed = Boolean(detail.hasConfirmed);

      if (loadedEl) {
        var headerSec = loadedEl.querySelector('section');
        if (headerSec) {
          headerSec.innerHTML =
            '<div class="flex flex-wrap items-center justify-between gap-sm">' +
              '<div class="flex flex-wrap items-center gap-sm">' +
                '<span class="inline-flex items-center px-sm py-xs rounded-sm bg-light-surface-variant border border-border-subtle font-stat text-label-md text-primary-navy tabular-nums">#' + esc(s.reference) + '</span>' +
                '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-surface-variant border border-border-subtle text-caption text-light-on-surface-variant">' +
                  '<span class="material-symbols-outlined text-sm text-primary-blue" aria-hidden="true">' + esc(TYPE_ICONS[s.typeProbleme] || 'report_problem') + '</span>' +
                  '<span>' + esc(typeLabel(s.typeProbleme)) + '</span>' +
                '</span>' +
                (service ? '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-primary-container text-caption text-primary-navy">Service : ' + esc(service.nom) + '</span>' : '') +
              '</div>' +
              '<div class="flex flex-wrap items-center gap-sm">' +
                renderBadge(meta, false) +
                (s.priorite ? '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-surface-variant border border-border-default text-label-md text-light-on-surface-variant">Priorité : ' + esc(prioLabel(s.priorite)) + '</span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="space-y-xs">' +
              '<h1 class="font-display text-page-title text-primary-navy text-balance">' + esc(s.titre) + '</h1>' +
              '<div class="flex flex-wrap items-center gap-md text-light-on-surface-variant">' +
                '<span class="inline-flex items-center gap-xs"><span class="material-symbols-outlined text-base text-light-outline" aria-hidden="true">calendar_today</span><span class="text-body-md">Créé le ' + esc(fmtDate(s.dateCreation)) + '</span></span>' +
                '<span class="inline-flex items-center gap-xs"><span class="material-symbols-outlined text-base text-light-outline" aria-hidden="true">location_on</span><span class="text-body-md">' + esc(s.adresse || (zone ? zone.nom : 'Non précisée')) + '</span></span>' +
              '</div>' +
            '</div>';
        }

        var descTitle = $('section-description-title');
        if (descTitle && descTitle.parentElement) {
          var pDesc = descTitle.parentElement.querySelector('p');
          if (pDesc) pDesc.textContent = s.description || 'Aucune description fournie.';

          var detailMetaValues = descTitle.parentElement.querySelectorAll('dl dd');
          if (detailMetaValues.length > 0) detailMetaValues[0].textContent = fmtDate(s.dateCreation);
          if (detailMetaValues.length > 1) detailMetaValues[1].textContent = typeLabel(s.typeProbleme);
          if (detailMetaValues.length > 2) detailMetaValues[2].textContent = '#' + (s.reference || '—');
        }

        var timelineTitle = $('section-timeline-title');
        if (timelineTitle && timelineTitle.parentElement && timelineTitle.parentElement.parentElement) {
          var ol = timelineTitle.parentElement.parentElement.querySelector('ol');
          if (ol) {
            ol.innerHTML = hist.length ? hist.map(function (h, idx) {
              var hm = statusMeta(h.nouveauStatut);
              var isLast = idx === hist.length - 1;
              return '<li class="relative flex gap-md ' + (isLast ? '' : 'pb-lg') + '">' +
                '<div class="flex flex-col items-center shrink-0">' +
                  '<span class="w-8 h-8 rounded-full bg-secondary-teal text-light-on-primary flex items-center justify-center z-10">' +
                    '<span class="material-symbols-outlined text-base" aria-hidden="true">' + esc(hm.icon) + '</span>' +
                  '</span>' +
                  (isLast ? '' : '<span class="w-0.5 flex-1 bg-secondary-teal/40 mt-xs" aria-hidden="true"></span>') +
                '</div>' +
                '<div class="flex-1 min-w-0 pt-xs space-y-xs">' +
                  '<div class="flex flex-wrap items-center justify-between gap-xs">' +
                    '<span class="text-label-lg text-primary-navy">' + esc(hm.label) + '</span>' +
                    '<time class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDateTime(h.dateModification)) + '</time>' +
                  '</div>' +
                  (h.commentaire ? '<p class="text-body-md text-light-on-surface-variant">' + esc(h.commentaire) + '</p>' : '') +
                '</div>' +
              '</li>';
            }).join('') : '<li class="text-body-md text-light-on-surface-variant">Aucun historique disponible.</li>';
          }
        }

        var locTitle = $('section-location-title');
        if (locTitle && locTitle.parentElement) {
          var locBox = locTitle.parentElement;
          var locParas = locBox.querySelectorAll('dd, p');
          if (locParas.length > 0) locParas[0].textContent = (s.adresse || '—') + (zone ? ' (' + zone.nom + ')' : '');
          if (locParas.length > 1) locParas[1].textContent = Number(s.latitude).toFixed(5) + ', ' + Number(s.longitude).toFixed(5);
        }

        // Inject or update live Attachments + Community Confirmation & Comments card cleanly inside main column
        var mainCol = loadedEl.querySelector('.lg\\:col-span-8');
        if (mainCol) {
          var pieces = Array.isArray(detail.piecesJointes) ? detail.piecesJointes : [];
          var attCard = $('live-public-attachments-card');
          if (pieces.length) {
            if (!attCard) {
              attCard = document.createElement('section');
              attCard.id = 'live-public-attachments-card';
              attCard.className = 'bg-surface rounded-md border border-border-subtle shadow-sm p-lg sm:p-2xl space-y-md';
              mainCol.appendChild(attCard);
            }
            attCard.innerHTML = '<h2 class="font-section text-section-heading text-primary-navy">Photos jointes (' + pieces.length + ')</h2>' +
              '<div id="live-public-attachments-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-md">' +
              pieces.map(function (pj) {
                return '<figure class="rounded-DEFAULT border border-border-subtle bg-light-surface-variant overflow-hidden">' +
                  '<div class="aspect-video bg-main-background flex items-center justify-center"><img data-pj-img="' + pj.id + '" alt="' + esc(pj.description || pj.nomFichier) + '" class="w-full h-full object-cover" hidden></div>' +
                  '<figcaption class="p-sm text-caption text-primary-navy">' + esc(pj.description || pj.nomFichier || 'Photo') + '</figcaption>' +
                '</figure>';
              }).join('') +
              '</div>';
            fetchAttachmentDataUrls(pieces).then(function (urlMap) {
              pieces.forEach(function (pj) {
                var img = attCard.querySelector('[data-pj-img="' + pj.id + '"]');
                if (img && urlMap[pj.id]) {
                  img.src = urlMap[pj.id];
                  img.hidden = false;
                }
              });
            });
          } else if (attCard) {
            attCard.remove();
          }

          var commCard = $('live-public-community-card');
          if (!commCard) {
            commCard = document.createElement('section');
            commCard.id = 'live-public-community-card';
            commCard.className = 'bg-surface rounded-md border border-border-subtle shadow-sm p-lg sm:p-2xl space-y-lg';
            mainCol.appendChild(commCard);
          }
          var canConfirm = ctx && ctx.authenticated && ctx.role === 'CITOYEN';
          var canComment = ctx && ctx.authenticated;
          commCard.innerHTML =
            '<div class="flex flex-wrap items-center justify-between gap-md pb-md border-b border-border-subtle">' +
              '<div>' +
                '<h2 class="font-section text-section-heading text-primary-navy">Confirmations &amp; Commentaires</h2>' +
                '<p class="text-body-md text-light-on-surface-variant"><span class="font-stat text-primary-navy">' + confCount + '</span> confirmation(s) citoyenne(s) enregistrée(s).</p>' +
              '</div>' +
              (canConfirm
                ? '<button id="live-confirm-public-btn" type="button" ' + (hasConfirmed ? 'disabled ' : '') +
                  'class="min-h-[44px] px-lg rounded-DEFAULT bg-secondary-teal text-light-on-primary text-button disabled:opacity-60 inline-flex items-center gap-xs">' +
                  '<span class="material-symbols-outlined text-lg" aria-hidden="true">task_alt</span>' +
                  '<span>' + (hasConfirmed ? 'Déjà confirmé' : 'Confirmer ce problème') + '</span></button>'
                : '') +
            '</div>' +
            '<div class="space-y-md">' +
              (comments.length
                ? comments.map(function (c) {
                    return '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-xs">' +
                      '<div class="flex items-center justify-between gap-sm text-caption text-light-on-surface-variant">' +
                        '<span class="text-label-md text-primary-navy">' + esc(c.auteurNom || 'Utilisateur') + ' (' + esc(c.roleAuteur || 'CITOYEN') + ')</span>' +
                        '<span class="font-stat">' + esc(fmtDateTime(c.dateCreation)) + '</span>' +
                      '</div>' +
                      '<p class="text-body-md text-light-on-surface">' + esc(c.contenu) + '</p>' +
                    '</div>';
                  }).join('')
                : '<p class="text-body-md text-light-on-surface-variant">Aucun commentaire pour le moment.</p>') +
            '</div>' +
            (canComment
              ? '<form id="live-public-comment-form" class="space-y-sm pt-md border-t border-border-subtle">' +
                  '<label for="live-public-comment-input" class="block text-label-md text-primary-navy">Ajouter un commentaire</label>' +
                  '<textarea id="live-public-comment-input" rows="2" required placeholder="Votre observation..." class="w-full rounded-DEFAULT border border-border-default bg-surface p-md text-body-md"></textarea>' +
                  '<div class="flex justify-end"><button type="submit" class="min-h-[44px] px-lg rounded-DEFAULT bg-primary-blue text-light-on-primary text-button">Publier</button></div>' +
                '</form>'
              : '<p class="text-caption text-light-on-surface-variant">Connectez-vous pour confirmer ou commenter ce signalement.</p>');

          var confirmBtn = $('live-confirm-public-btn');
          if (confirmBtn && !hasConfirmed) {
            confirmBtn.addEventListener('click', function () {
              confirmBtn.disabled = true;
              window.civitrack.call('signalements.confirmer', { idSignalement: s.id, commentaire: '' })
                .then(function () {
                  showToast('Confirmation enregistrée.');
                  loadDetail(s.id);
                })
                .catch(function (err) {
                  confirmBtn.disabled = false;
                  showToast((err && err.message) ? err.message : 'Erreur lors de la confirmation', true);
                });
            });
          }
          var cForm = $('live-public-comment-form');
          if (cForm) {
            cForm.addEventListener('submit', function (ev) {
              ev.preventDefault();
              var inp = $('live-public-comment-input');
              var txt = inp ? inp.value.trim() : '';
              if (!txt) return;
              window.civitrack.call('signalements.commenter', { idSignalement: s.id, contenu: txt })
                .then(function () {
                  showToast('Commentaire publié.');
                  loadDetail(s.id);
                })
                .catch(function (err) {
                  showToast((err && err.message) ? err.message : 'Erreur lors de l\'envoi du commentaire', true);
                });
            });
          }
        }
      }
      setState('loaded');
    }

    function loadDetail(id) {
      setState('loading');
      window.civitrack.call('signalements.detail', { idSignalement: Number(id) })
        .then(renderDetail)
        .catch(function (err) {
          var msg = (err && err.message ? err.message : '').toLowerCase();
          if (msg.indexOf('introuvable') >= 0 || msg.indexOf('404') >= 0) setState('notfound');
          else if (msg.indexOf('accessible') >= 0 || msg.indexOf('refus') >= 0 || msg.indexOf('403') >= 0) setState('unavailable');
          else setState('error');
        });
    }

    function loadInitial() {
      var targetId = ctx && ctx.selectedSignalementId;
      if (targetId) {
        loadDetail(targetId);
        return;
      }
      setState('loading');
      window.civitrack.call('signalements.public', {})
        .then(function (list) {
          var arr = Array.isArray(list) ? list : [];
          var ref = ctx && ctx.selectedReference ? String(ctx.selectedReference).toUpperCase() : '';
          var matched = ref ? arr.find(function (x) { return (x.reference || '').toUpperCase() === ref; }) : null;
          if (matched) loadDetail(matched.id);
          else if (arr.length > 0) loadDetail(arr[0].id);
          else setState('notfound');
        })
        .catch(function () { setState('error'); });
    }

    loadInitial();

    var retryBtn = cloneClean($('retry-load-btn'));
    if (retryBtn) retryBtn.addEventListener('click', loadInitial);
  };

  /* --- PUBLIC: ANONYMOUS TRACKING --- */
  HANDLERS.civitrack_suivi_anonyme = function (ctx) {
    var form = cloneClean($('tracking-form'));
    var refEl = $('track-ref');
    var codeEl = $('track-code');
    var errRef = $('err-track-ref');
    var errCode = $('err-track-code');
    var loadBanner = $('track-loading-banner');
    var errGeneric = $('track-error-generic');
    var errNet = $('track-error-network');
    var resultSec = $('track-result-section');
    var linkBtn = cloneClean($('link-account-btn'));
    var lastVerified = null;

    if (!form) return;

    function hideAlerts() {
      if (errRef) errRef.hidden = true;
      if (errCode) errCode.hidden = true;
      if (errGeneric) errGeneric.hidden = true;
      if (errNet) errNet.hidden = true;
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      hideAlerts();
      var ref = (refEl && refEl.value || '').trim().toUpperCase();
      var code = (codeEl && codeEl.value || '').trim();
      if (!ref) {
        if (errRef) { errRef.textContent = 'Référence requise.'; errRef.hidden = false; }
        return;
      }
      if (!code) {
        if (errCode) { errCode.textContent = 'Code secret requis.'; errCode.hidden = false; }
        return;
      }
      if (loadBanner) loadBanner.hidden = false;

      window.civitrack.call('signalements.trackAnonymous', { reference: ref, codeSuivi: code })
        .then(function (sig) {
          lastVerified = { reference: ref, codeSuivi: code, signalement: sig };
          if (resultSec) {
            resultSec.hidden = false;
            var meta = statusMeta(sig.statut);
            var hdr = resultSec.querySelector('article header');
            if (hdr) {
              hdr.innerHTML =
                '<div class="flex flex-wrap items-center justify-between gap-sm">' +
                  '<span class="font-stat text-label-lg text-primary-navy bg-light-surface-variant px-sm py-xs rounded-sm border border-border-subtle tabular-nums">' + esc(sig.reference) + '</span>' +
                  renderBadge(meta, false) +
                '</div>' +
                '<h2 class="font-display text-section-heading text-primary-navy text-balance">' + esc(sig.titre) + '</h2>' +
                '<p class="font-stat text-caption text-light-on-surface-variant tabular-nums flex items-center gap-xs">' +
                  '<span class="material-symbols-outlined text-base" aria-hidden="true">calendar_today</span>' +
                  '<span>Créé le ' + esc(fmtDateTime(sig.dateCreation)) + '</span>' +
                '</p>';
            }
            var stSec = resultSec.querySelector('section[aria-label="Statut actuel"]');
            if (stSec) {
              var h3 = stSec.querySelector('h3');
              var p = stSec.querySelector('p');
              if (h3) h3.textContent = 'Statut actuel : ' + meta.label;
              if (p) p.textContent = sig.description || 'Dossier enregistré dans CiviTrack.';
            }
          }
          showToast('Signalement vérifié : ' + sig.reference);
        })
        .catch(function (err) {
          if (errGeneric) errGeneric.hidden = false;
          showToast((err && err.message) ? err.message : 'Référence ou code secret invalide', true);
        })
        .finally(function () {
          if (loadBanner) loadBanner.hidden = true;
        });
    });

    var toggleVisBtn = cloneClean($('toggle-code-visibility'));
    var toggleVisIcon = $('toggle-code-icon');
    var resetTrackBtn = cloneClean($('reset-tracking-btn'));

    if (toggleVisBtn && codeEl) {
      toggleVisBtn.addEventListener('click', function () {
        var show = codeEl.type === 'password';
        codeEl.type = show ? 'text' : 'password';
        toggleVisBtn.setAttribute('aria-pressed', String(show));
        if (toggleVisIcon) toggleVisIcon.textContent = show ? 'visibility_off' : 'visibility';
      });
    }

    function resetTracking() {
      lastVerified = null;
      hideAlerts();
      if (refEl) { refEl.value = ''; refEl.focus(); }
      if (codeEl) { codeEl.value = ''; codeEl.type = 'password'; }
      if (toggleVisIcon) toggleVisIcon.textContent = 'visibility';
      if (toggleVisBtn) toggleVisBtn.setAttribute('aria-pressed', 'false');
      if (resultSec) resultSec.hidden = true;
    }

    if (resetTrackBtn) resetTrackBtn.addEventListener('click', resetTracking);
    document.querySelectorAll('[data-retry-tracking]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        hideAlerts();
        if (refEl) refEl.focus();
      });
    });

    if (linkBtn) {
      linkBtn.addEventListener('click', function () {
        if (!ctx || !ctx.authenticated || ctx.role !== 'CITOYEN') {
          window.civitrack.navigate('/login');
          return;
        }
        if (!lastVerified) {
          showToast('Vérifiez d\'abord votre référence et votre code secret.', true);
          return;
        }
        window.civitrack.call('signalements.linkAnonymous', {
          reference: lastVerified.reference,
          codeSuivi: lastVerified.codeSuivi
        }).then(function (sig) {
          showToast('Signalement ' + sig.reference + ' rattaché à votre compte !');
          window.civitrack.navigate('/citizen/reports');
        }).catch(function (err) {
          showToast((err && err.message) ? err.message : 'Impossible de rattacher le signalement', true);
        });
      });
    }
  };

  /* --- PUBLIC: CREATE REPORT WIZARD (6 STEPS) --- */
  HANDLERS.civitrack_cr_er_un_signalement = function (ctx) {
    var STEPS = [
      { num: 1, label: 'Description' },
      { num: 2, label: 'Localisation' },
      { num: 3, label: 'Détails' },
      { num: 4, label: 'Photos' },
      { num: 5, label: 'Vérification' },
      { num: 6, label: 'Confirmation' }
    ];
    var currentStep = 1;
    var activeQuestionnaire = null;
    var zones = [];
    var currentOpId = uuidv4();
    var isSubmitting = false;
    var selectedPhotos = [];

    var stepper = $('wizard-stepper');
    var stepCounter = $('step-counter-badge');
    var wizardFooter = $('wizard-footer');
    var prevBtn = cloneClean($('prev-step-btn'));
    var nextBtn = cloneClean($('next-step-btn'));
    var submitBtn = cloneClean($('submit-report-btn'));
    var retryBtn = cloneClean($('retry-submit-btn'));
    var backToReviewBtn = cloneClean($('back-to-review-btn'));
    var restartWizardBtn = cloneClean($('restart-wizard-btn'));
    var qRetryBtn = cloneClean($('q-retry-btn'));

    var fTitre = $('f-titre');
    var fDesc = $('f-desc');
    var catSelect = $('f-category');
    var locLat = $('loc-lat');
    var locLng = $('loc-lng');
    var locAddress = $('loc-address');
    var zoneEl = $('loc-zone');
    var locSearchInput = $('loc-search-input');
    var locSearchBtn = cloneClean($('loc-search-btn'));
    var locGpsBtn = cloneClean($('loc-gps-btn'));
    var mapBox = $('wizard-map-box');
    var wizardLeafletHost = $('wizard-leaflet-map');
    var wizardFallbackSvg = $('wizard-fallback-svg');
    var mapMarker = $('wizard-map-marker');

    var qContainer = $('q-questions-container');
    var qLoad = $('q-loading-state');
    var qErr = $('q-error-state');
    var qSubtitle = $('q-category-subtitle');

    var photoInput = cloneClean($('photo-file-input'));
    var photoDropzone = $('photo-dropzone');
    var photosList = $('photos-preview-list');
    var errPhotos = $('err-photos');

    var reviewContent = $('review-summary-content');
    var loadingView = $('submit-loading-view');
    var successView = $('submit-success-view');
    var errorView = $('submit-error-view');
    var resRef = $('res-reference');
    var errOperationId = $('err-operation-id');
    var resDate = $('res-date');
    var resAnonBox = $('res-anonymous-box');
    var resSecret = $('res-secret-code');
    var resCitActions = $('res-citizen-actions');

    if (catSelect) {
      catSelect.innerHTML = '<option value="">Sélectionner une catégorie...</option>' +
        Object.keys(TYPE_LABELS).map(function (k) {
          return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
        }).join('');
    }

    function updateCounters() {
      if ($('titre-counter') && fTitre) $('titre-counter').textContent = (fTitre.value || '').length + ' / 120';
      if ($('desc-counter') && fDesc) $('desc-counter').textContent = (fDesc.value || '').length + ' / 1000';
    }
    if (fTitre) fTitre.addEventListener('input', updateCounters);
    if (fDesc) fDesc.addEventListener('input', updateCounters);
    updateCounters();

    var lastAutoAddress = '';
    var geoSuggestTimer = null;
    var wizardMap = null;
    var wizardMarker = null;
    var geoSuggestMenu = $('geo-autocomplete-menu');
    if (!geoSuggestMenu && locSearchInput && locSearchInput.parentElement) {
      locSearchInput.parentElement.classList.add('relative');
      geoSuggestMenu = document.createElement('div');
      geoSuggestMenu.id = 'geo-autocomplete-menu';
      geoSuggestMenu.hidden = true;
      geoSuggestMenu.className = 'absolute left-0 right-0 top-full mt-xs z-30 rounded-DEFAULT border border-border-default bg-surface shadow-lg divide-y divide-border-subtle max-h-56 overflow-y-auto';
      locSearchInput.parentElement.appendChild(geoSuggestMenu);
    }

    if (typeof L !== 'undefined' && wizardLeafletHost) {
      try {
        wizardMap = L.map(wizardLeafletHost, {
          center: [36.8065, 10.1815],
          zoom: 13
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 19
        }).addTo(wizardMap);

        var pinIcon = L.divIcon({
          className: 'ct-custom-map-pin',
          html: '<svg width="32" height="40" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.37 0 0 5.37 0 12c0 8.5 12 18 12 18s12-9.5 12-18c0-6.63-5.37-12-12-12z" fill="#DC2626" stroke="#FFFFFF" stroke-width="2"/><circle cx="12" cy="11.5" r="4" fill="#FFFFFF"/></svg>',
          iconSize: [32, 40],
          iconAnchor: [16, 40]
        });
        wizardMarker = L.marker([36.8065, 10.1815], {
          icon: pinIcon,
          draggable: true
        }).addTo(wizardMap);

        if (wizardFallbackSvg) wizardFallbackSvg.hidden = true;
        if (mapMarker) mapMarker.hidden = true;

        wizardMap.on('click', function (ev) {
          var lat = Number(ev.latlng.lat.toFixed(6));
          var lng = Number(ev.latlng.lng.toFixed(6));
          setCoords(lat, lng, null, null, null, true);
          reverseLookupCoords(lat, lng);
        });

        wizardMarker.on('dragend', function () {
          var pos = wizardMarker.getLatLng();
          var lat = Number(pos.lat.toFixed(6));
          var lng = Number(pos.lng.toFixed(6));
          setCoords(lat, lng, null, null, null, true);
          reverseLookupCoords(lat, lng);
        });
      } catch (_) {
        wizardMap = null;
      }
    }

    if (!wizardMap && wizardLeafletHost) {
      wizardLeafletHost.hidden = true;
    }

    function coordsToPercent(lat, lng) {
      var xPct = Math.max(5, Math.min(95, ((Number(lng) - 10.12) / 0.13) * 100));
      var yPct = Math.max(8, Math.min(92, ((36.86 - Number(lat)) / 0.11) * 100));
      return { xPct: xPct, yPct: yPct };
    }

    function applyZoneHint(suggestion) {
      if (!suggestion || !suggestion.suggestedZoneId || !zoneEl) return;
      var targetVal = String(suggestion.suggestedZoneId);
      for (var i = 0; i < zoneEl.options.length; i++) {
        if (zoneEl.options[i].value === targetVal) {
          zoneEl.value = targetVal;
          break;
        }
      }
    }

    function setCoords(lat, lng, xPct, yPct, msg, skipZoom) {
      var numLat = Number(lat);
      var numLng = Number(lng);
      if (locLat) locLat.value = numLat.toFixed(5);
      if (locLng) locLng.value = numLng.toFixed(5);
      if (wizardMap && wizardMarker) {
        wizardMarker.setLatLng([numLat, numLng]);
        if (skipZoom) {
          wizardMap.panTo([numLat, numLng], { animate: true });
        } else {
          wizardMap.setView([numLat, numLng], Math.max(wizardMap.getZoom(), 15), { animate: true });
        }
      } else if (mapMarker) {
        mapMarker.style.left = (xPct != null ? xPct : 50).toFixed(1) + '%';
        mapMarker.style.top = (yPct != null ? yPct : 50).toFixed(1) + '%';
        mapMarker.hidden = false;
      }
      if ($('loc-status-banner') && $('loc-status-text')) {
        $('loc-status-text').textContent = msg || ('Position sélectionnée : ' + numLat.toFixed(5) + ', ' + numLng.toFixed(5));
        $('loc-status-banner').hidden = false;
        hydrateIconsNow($('loc-status-banner'));
      }
      if ($('err-location')) $('err-location').hidden = true;
    }

    function applyGeoResult(item, customPrefix) {
      if (!item || typeof item.latitude !== 'number' || typeof item.longitude !== 'number') return;
      var pos = coordsToPercent(item.latitude, item.longitude);
      if (locAddress && item.formatted) {
        locAddress.value = item.formatted;
        lastAutoAddress = item.formatted;
      }
      if (locSearchInput && item.formatted) {
        locSearchInput.value = item.formatted;
      }
      applyZoneHint(item);
      setCoords(
        item.latitude,
        item.longitude,
        pos.xPct,
        pos.yPct,
        (customPrefix ? customPrefix + ' : ' : 'Adresse localisée : ') + (item.formatted || (item.latitude.toFixed(5) + ', ' + item.longitude.toFixed(5))),
        false
      );
      if (geoSuggestMenu) geoSuggestMenu.hidden = true;
    }

    function reverseLookupCoords(lat, lng) {
      callGeoApi('reverse', { lat: lat, lng: lng })
        .then(function (res) {
          var list = res && Array.isArray(res.suggestions) ? res.suggestions : [];
          if (list.length > 0) {
            var best = list[0];
            if (locAddress && best.formatted && (!locAddress.value.trim() || locAddress.value.trim() === lastAutoAddress)) {
              locAddress.value = best.formatted;
              lastAutoAddress = best.formatted;
            }
            applyZoneHint(best);
            if ($('loc-status-text') && best.formatted) {
              $('loc-status-text').textContent = 'Adresse détectée : ' + best.formatted + ' (' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5) + ')';
            }
          }
        })
        .catch(function () {
          // Graceful fallback: keep manual coordinates and address
        });
    }

    if (mapBox && !wizardMap) {
      mapBox.addEventListener('click', function (ev) {
        var rect = mapBox.getBoundingClientRect();
        var xPct = Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100));
        var yPct = Math.max(8, Math.min(92, ((ev.clientY - rect.top) / rect.height) * 100));
        var lat = 36.86 - (yPct / 100) * 0.11;
        var lng = 10.12 + (xPct / 100) * 0.13;
        setCoords(lat, lng, xPct, yPct, null, true);
        reverseLookupCoords(lat, lng);
      });
    }
    if (locGpsBtn) {
      locGpsBtn.addEventListener('click', function () {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            function (pos) {
              var pt = coordsToPercent(pos.coords.latitude, pos.coords.longitude);
              setCoords(pos.coords.latitude, pos.coords.longitude, pt.xPct, pt.yPct,
                'Position GPS détectée (' + pos.coords.latitude.toFixed(5) + ', ' + pos.coords.longitude.toFixed(5) + ').');
              reverseLookupCoords(pos.coords.latitude, pos.coords.longitude);
            },
            function () {
              setCoords(36.8065, 10.1815, 50, 50, 'Position centrée sur Tunis (36.80650, 10.18150).');
              reverseLookupCoords(36.8065, 10.1815);
            },
            { timeout: 4000 }
          );
        } else {
          setCoords(36.8065, 10.1815, 50, 50, 'Position centrée sur Tunis (36.80650, 10.18150).');
          reverseLookupCoords(36.8065, 10.1815);
        }
      });
    }
    if (locSearchInput) {
      locSearchInput.addEventListener('input', function () {
        if (geoSuggestTimer) clearTimeout(geoSuggestTimer);
        var q = (locSearchInput.value || '').trim();
        if (q.length < 3) {
          if (geoSuggestMenu) { geoSuggestMenu.hidden = true; geoSuggestMenu.innerHTML = ''; }
          return;
        }
        geoSuggestTimer = setTimeout(function () {
          var biasLat = locLat && locLat.value ? Number(locLat.value) : 36.8065;
          var biasLng = locLng && locLng.value ? Number(locLng.value) : 10.1815;
          callGeoApi('autocomplete', { text: q, lat: biasLat, lng: biasLng, limit: 5 })
            .then(function (res) {
              var list = res && Array.isArray(res.suggestions) ? res.suggestions : [];
              if (!geoSuggestMenu || !list.length) {
                if (geoSuggestMenu) geoSuggestMenu.hidden = true;
                return;
              }
              geoSuggestMenu.innerHTML = list.map(function (item, idx) {
                return '<button type="button" data-geo-idx="' + idx + '" class="w-full text-left px-md py-sm text-body-md hover:bg-light-surface-variant flex items-center justify-between gap-sm">' +
                  '<span class="truncate text-primary-navy">' + esc(item.formatted) + '</span>' +
                  '<span class="text-caption font-stat text-light-on-surface-variant shrink-0">' + Number(item.latitude).toFixed(4) + ', ' + Number(item.longitude).toFixed(4) + '</span>' +
                '</button>';
              }).join('');
              geoSuggestMenu.hidden = false;
              hydrateIconsNow(geoSuggestMenu);
              geoSuggestMenu.querySelectorAll('[data-geo-idx]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                  var item = list[Number(this.getAttribute('data-geo-idx'))];
                  applyGeoResult(item, 'Adresse sélectionnée');
                });
              });
            })
            .catch(function () {
              if (geoSuggestMenu) geoSuggestMenu.hidden = true;
            });
        }, 300);
      });
      locSearchInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && locSearchBtn) {
          ev.preventDefault();
          locSearchBtn.click();
        } else if (ev.key === 'Escape' && geoSuggestMenu) {
          geoSuggestMenu.hidden = true;
        }
      });
    }
    document.addEventListener('click', function (ev) {
      if (geoSuggestMenu && !geoSuggestMenu.hidden &&
          !ev.target.closest('#geo-autocomplete-menu') &&
          !ev.target.closest('#loc-search-input')) {
        geoSuggestMenu.hidden = true;
      }
    });
    if (locSearchBtn) {
      locSearchBtn.addEventListener('click', function () {
        var q = (locSearchInput && locSearchInput.value || '').trim();
        if (!q) return;
        if (geoSuggestMenu) geoSuggestMenu.hidden = true;
        callGeoApi('geocode', { text: q, limit: 5 })
          .then(function (res) {
            var list = res && Array.isArray(res.suggestions) ? res.suggestions : [];
            if (list.length > 0) {
              applyGeoResult(list[0], 'Adresse localisée');
              return;
            }
            if (locAddress && !locAddress.value.trim()) locAddress.value = q;
            var fallbackMsg = (res && res.fallbackUsed && res.message)
              ? res.message
              : ('Adresse renseignée manuellement : ' + q);
            var curLat = locLat && locLat.value ? Number(locLat.value) : 36.8065;
            var curLng = locLng && locLng.value ? Number(locLng.value) : 10.1815;
            var pt = coordsToPercent(curLat, curLng);
            setCoords(curLat, curLng, pt.xPct, pt.yPct, fallbackMsg);
          })
          .catch(function () {
            if (locAddress && !locAddress.value.trim()) locAddress.value = q;
            setCoords(36.8065, 10.1815, 50, 50, 'Adresse renseignée : ' + q);
          });
      });
    }

    function renderQuestionnaireForCategory() {
      if (!qContainer) return;
      if (!activeQuestionnaire || !Array.isArray(activeQuestionnaire.questions)) return;
      var tp = catSelect && catSelect.value ? toTypeEnum(catSelect.value) : null;
      if (qSubtitle) {
        qSubtitle.textContent = tp ? ('Questions pour : ' + typeLabel(tp)) : 'Questions complémentaires sur le problème signalé.';
      }
      var qs = activeQuestionnaire.questions;
      qContainer.innerHTML = qs.map(function (q) {
        var code = q.code || q.id;
        var label = q.label || q.libelle || code;
        var opts = Array.isArray(q.options) ? q.options : [];
        var existingVal = qContainer._saved && qContainer._saved[code] ? qContainer._saved[code] : '';
        return '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-sm" data-question-item="' + esc(code) + '">' +
          '<label class="block text-label-md text-primary-navy">' + esc(label) + ' <span class="text-light-error">*</span></label>' +
          '<select data-q-code="' + esc(code) + '" class="w-full min-h-[44px] rounded-DEFAULT border border-border-default bg-surface px-md text-body-md">' +
            '<option value="">Sélectionner une réponse...</option>' +
            opts.map(function (opt) {
              var val = typeof opt === 'object' ? opt.value : opt;
              var txt = typeof opt === 'object' ? opt.label : opt;
              var sel = existingVal === val ? ' selected' : '';
              return '<option value="' + esc(val) + '"' + sel + '>' + esc(txt) + '</option>';
            }).join('') +
          '</select>' +
        '</div>';
      }).join('');
      qContainer.querySelectorAll('[data-q-code]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          qContainer._saved = qContainer._saved || {};
          qContainer._saved[sel.getAttribute('data-q-code')] = sel.value;
        });
      });
    }

    function loadMetadata() {
      if (qLoad) qLoad.hidden = false;
      if (qErr) qErr.hidden = true;
      Promise.all([
        window.civitrack.call('zones.list', {}),
        window.civitrack.call('questionnaire.active', {})
      ]).then(function (arr) {
        zones = Array.isArray(arr[0]) ? arr[0] : [];
        activeQuestionnaire = arr[1];
        if (zoneEl) {
          zoneEl.innerHTML = '<option value="">Sélectionner une zone...</option>' + zones.map(function (z) {
            return '<option value="' + z.id + '">' + esc(z.nom + ' (' + (ZONE_TYPE_LABELS[z.typeZone] || z.typeZone) + ')') + '</option>';
          }).join('');
          if (zones.length > 0 && !zoneEl.value) zoneEl.value = String(zones[0].id);
        }
        renderQuestionnaireForCategory();
      }).catch(function () {
        if (qErr) qErr.hidden = false;
      }).finally(function () {
        if (qLoad) qLoad.hidden = true;
      });
    }
    if (qRetryBtn) qRetryBtn.addEventListener('click', loadMetadata);
    if (catSelect) catSelect.addEventListener('change', renderQuestionnaireForCategory);
    loadMetadata();

    function renderPhotosPreview() {
      if (!photosList) return;
      if (!selectedPhotos.length) {
        photosList.innerHTML = '';
        return;
      }
      photosList.innerHTML = selectedPhotos.map(function (p, idx) {
        return '<div class="flex items-center justify-between gap-md p-md rounded-DEFAULT border border-border-subtle bg-surface">' +
          '<div class="flex items-center gap-md min-w-0">' +
            '<img src="' + esc(p.base64Data) + '" alt="' + esc(p.nomFichier) + '" class="w-16 h-16 object-cover rounded-sm border border-border-subtle shrink-0">' +
            '<div class="min-w-0">' +
              '<p class="text-label-md text-primary-navy truncate">' + esc(p.nomFichier) + '</p>' +
              '<p class="text-caption text-light-on-surface-variant">' + Math.max(1, Math.round((p.size || 0) / 1024)) + ' Ko</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" data-remove-photo="' + idx + '" class="min-h-[36px] px-sm rounded-DEFAULT border border-border-default text-light-error hover:bg-light-error-container text-label-md shrink-0">Retirer</button>' +
        '</div>';
      }).join('');
      photosList.querySelectorAll('[data-remove-photo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(this.getAttribute('data-remove-photo'));
          selectedPhotos.splice(idx, 1);
          renderPhotosPreview();
        });
      });
    }

    function handlePhotoFiles(files) {
      if (!files || !files.length) return;
      if (errPhotos) errPhotos.hidden = true;
      var remaining = Math.max(0, 3 - selectedPhotos.length);
      if (remaining === 0) {
        if (errPhotos) { errPhotos.textContent = 'Maximum 3 photos par signalement.'; errPhotos.hidden = false; }
        return;
      }
      var list = Array.prototype.slice.call(files, 0, remaining);
      Promise.all(list.map(readImageFileAsBase64))
        .then(function (items) {
          items.forEach(function (it) { selectedPhotos.push(it); });
          renderPhotosPreview();
        })
        .catch(function (err) {
          if (errPhotos) {
            errPhotos.textContent = (err && err.message) ? err.message : 'Erreur fichier image';
            errPhotos.hidden = false;
          }
        });
    }
    if (photoInput) {
      photoInput.addEventListener('change', function () {
        handlePhotoFiles(photoInput.files);
        photoInput.value = '';
      });
    }
    if (photoDropzone) {
      photoDropzone.addEventListener('dragover', function (ev) { ev.preventDefault(); photoDropzone.classList.add('border-primary-blue'); });
      photoDropzone.addEventListener('dragleave', function () { photoDropzone.classList.remove('border-primary-blue'); });
      photoDropzone.addEventListener('drop', function (ev) {
        ev.preventDefault();
        photoDropzone.classList.remove('border-primary-blue');
        if (ev.dataTransfer && ev.dataTransfer.files) handlePhotoFiles(ev.dataTransfer.files);
      });
    }

    function collectAnswers() {
      var ans = [];
      if (!qContainer) return ans;
      qContainer.querySelectorAll('[data-question-item]').forEach(function (item) {
        var code = item.getAttribute('data-question-item');
        var sel = item.querySelector('[data-q-code]');
        if (sel && sel.value) {
          ans.push({ codeQuestion: code, valeurReponse: sel.value, labelQuestion: item.querySelector('label').textContent.replace('*', '').trim(), labelReponse: sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : sel.value });
        }
      });
      return ans;
    }

    function validateStep(step) {
      if (step === 1) {
        var ok = true;
        var t = (fTitre && fTitre.value || '').trim();
        var d = (fDesc && fDesc.value || '').trim();
        var c = catSelect ? catSelect.value : '';
        if ($('err-titre')) { $('err-titre').hidden = t.length >= 3; $('err-titre').textContent = 'Veuillez saisir un titre (min. 3 caractères).'; }
        if ($('err-desc')) { $('err-desc').hidden = d.length >= 5; $('err-desc').textContent = 'Veuillez décrire le problème (min. 5 caractères).'; }
        if ($('err-category')) { $('err-category').hidden = Boolean(c); $('err-category').textContent = 'Veuillez sélectionner une catégorie.'; }
        if (t.length < 3 || d.length < 5 || !c) ok = false;
        return ok;
      }
      if (step === 2) {
        var lat = parseFloat(locLat && locLat.value || '');
        var lng = parseFloat(locLng && locLng.value || '');
        if (isNaN(lat) || isNaN(lng)) {
          setCoords(36.8065, 10.1815, 50, 50, 'Position par défaut appliquée (36.80650, 10.18150).');
        }
        return true;
      }
      if (step === 3) {
        var qs = activeQuestionnaire && Array.isArray(activeQuestionnaire.questions) ? activeQuestionnaire.questions : [];
        var ans = collectAnswers();
        if (qs.length > 0 && ans.length < qs.length) {
          showToast('Veuillez répondre à toutes les questions complémentaires.', true);
          return false;
        }
        return true;
      }
      return true;
    }

    function renderReview() {
      if (!reviewContent) return;
      var tp = toTypeEnum(catSelect && catSelect.value);
      var zObj = zones.find(function (z) { return String(z.id) === String(zoneEl ? zoneEl.value : ''); });
      var ans = collectAnswers();
      reviewContent.innerHTML =
        '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-sm">' +
          '<p class="text-caption text-light-on-surface-variant">Signalement</p>' +
          '<h3 class="text-card-title text-primary-navy">' + esc((fTitre && fTitre.value || '').trim()) + '</h3>' +
          '<p class="text-body-md text-light-on-surface">' + esc((fDesc && fDesc.value || '').trim()) + '</p>' +
          '<p class="text-caption text-primary-navy font-bold">Catégorie : ' + esc(typeLabel(tp)) + '</p>' +
        '</div>' +
        '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-xs">' +
          '<p class="text-caption text-light-on-surface-variant">Localisation</p>' +
          '<p class="text-body-md text-primary-navy">' + esc((locAddress && locAddress.value || '').trim() || 'Tunis') + (zObj ? ' — ' + esc(zObj.nom) : '') + '</p>' +
          '<p class="font-stat text-caption text-light-on-surface-variant">' + esc(locLat && locLat.value || '36.80650') + ', ' + esc(locLng && locLng.value || '10.18150') + '</p>' +
        '</div>' +
        '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-xs">' +
          '<p class="text-caption text-light-on-surface-variant">Questionnaire (' + ans.length + ' réponses)</p>' +
          ans.map(function (a) {
            return '<div class="flex justify-between gap-md text-caption"><span class="text-light-on-surface-variant">' + esc(a.labelQuestion) + '</span><span class="text-primary-navy font-bold">' + esc(a.labelReponse) + '</span></div>';
          }).join('') +
        '</div>' +
        '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle">' +
          '<p class="text-caption text-light-on-surface-variant">Pièces jointes : <strong class="text-primary-navy">' + selectedPhotos.length + ' photo(s)</strong></p>' +
        '</div>';
    }

    function goToStep(step) {
      currentStep = Math.max(1, Math.min(6, step));
      for (var i = 1; i <= 6; i++) {
        var panel = $('step-panel-' + i);
        if (panel) panel.hidden = i !== currentStep;
      }
      if (stepCounter) stepCounter.textContent = 'Étape ' + currentStep + ' sur 6';
      if (stepper) {
        stepper.innerHTML = STEPS.map(function (st) {
          var active = st.num === currentStep;
          var done = st.num < currentStep;
          return '<li class="flex items-center gap-xs p-xs rounded-DEFAULT ' + (active ? 'bg-light-primary-container text-primary-navy font-bold' : (done ? 'text-secondary-teal' : 'text-light-on-surface-variant')) + '">' +
            '<span class="w-6 h-6 rounded-full flex items-center justify-center text-caption font-stat ' + (active ? 'bg-primary-blue text-light-on-primary' : (done ? 'bg-secondary-teal text-light-on-primary' : 'bg-light-surface-variant border border-border-default')) + '">' + st.num + '</span>' +
            '<span class="text-caption truncate">' + esc(st.label) + '</span>' +
          '</li>';
        }).join('');
      }
      if (prevBtn) prevBtn.hidden = currentStep <= 1 || currentStep >= 6;
      if (nextBtn) nextBtn.hidden = currentStep >= 5;
      if (submitBtn) submitBtn.hidden = currentStep !== 5;
      if (wizardFooter) wizardFooter.hidden = currentStep === 6;
      if (currentStep === 2 && wizardMap) {
        setTimeout(function () {
          if (wizardMap) wizardMap.invalidateSize();
        }, 60);
      }
      if (currentStep === 3) renderQuestionnaireForCategory();
      if (currentStep === 5) renderReview();
      hydrateIconsNow(document);
    }

    if (nextBtn) nextBtn.addEventListener('click', function () {
      if (validateStep(currentStep)) goToStep(currentStep + 1);
    });
    if (prevBtn) prevBtn.addEventListener('click', function () { goToStep(currentStep - 1); });
    if (backToReviewBtn) backToReviewBtn.addEventListener('click', function () { goToStep(5); });
    if (restartWizardBtn) restartWizardBtn.addEventListener('click', function () {
      if (fTitre) fTitre.value = '';
      if (fDesc) fDesc.value = '';
      if (catSelect) catSelect.value = '';
      if (locAddress) locAddress.value = '';
      selectedPhotos = [];
      if (qContainer) qContainer._saved = {};
      currentOpId = uuidv4();
      updateCounters();
      renderPhotosPreview();
      goToStep(1);
    });

    function doSubmit() {
      if (isSubmitting) return;
      var titre = (fTitre && fTitre.value || '').trim();
      var desc = (fDesc && fDesc.value || '').trim();
      var tp = toTypeEnum(catSelect && catSelect.value);
      var lat = parseFloat((locLat && locLat.value) || '36.8065') || 36.8065;
      var lng = parseFloat((locLng && locLng.value) || '10.1815') || 10.1815;
      var adresse = (locAddress && locAddress.value || '').trim();
      var idZone = Number((zoneEl && zoneEl.value) || (zones[0] ? zones[0].id : 1));
      if (!titre || !desc) {
        showToast('Veuillez renseigner un titre et une description à l\'étape 1.', true);
        goToStep(1);
        return;
      }
      var isCitizen = ctx && ctx.authenticated && ctx.role === 'CITOYEN';
      var creeAnonymement = !isCitizen;
      var codeSuivi = creeAnonymement ? generateTrackingCode() : null;
      var reponses = collectAnswers().map(function (a) {
        return { codeQuestion: a.codeQuestion, valeurReponse: a.valeurReponse };
      });

      isSubmitting = true;
      if (submitBtn) submitBtn.disabled = true;
      goToStep(6);
      if (loadingView) loadingView.hidden = false;
      if (successView) successView.hidden = true;
      if (errorView) errorView.hidden = true;

      window.civitrack.call('signalements.create', {
        idOperation: currentOpId,
        titre: titre,
        description: desc,
        typeProbleme: tp,
        latitude: lat,
        longitude: lng,
        adresse: adresse || 'Tunis',
        idZone: idZone,
        creeAnonymement: creeAnonymement,
        codeSuivi: codeSuivi,
        reponsesQuestionnaire: reponses
      }).then(function (created) {
        if (!selectedPhotos.length) return { created: created, uploadFailures: 0 };
        var uploadFailures = 0;
        return selectedPhotos.reduce(function (chain, ph) {
          return chain.then(function () {
            return window.civitrack.call('piecesJointes.upload', {
              idSignalement: created.id,
              categoriePieceJointe: 'AVANT_INTERVENTION',
              nomFichier: ph.nomFichier,
              contentType: ph.contentType,
              base64Data: ph.base64Data,
              description: 'Photo jointe lors du signalement',
              codeSuivi: codeSuivi
            }).catch(function () {
              uploadFailures += 1;
            });
          });
        }, Promise.resolve()).then(function () {
          return { created: created, uploadFailures: uploadFailures };
        });
      }).then(function (result) {
        var created = result.created;
        var uploadFailures = result.uploadFailures || 0;
        if (loadingView) loadingView.hidden = true;
        if (successView) successView.hidden = false;
        if (resRef) resRef.textContent = created.reference || '—';
        if (resDate) resDate.textContent = fmtDateTime(created.dateCreation);
        if (resAnonBox) resAnonBox.hidden = !creeAnonymement;
        if (resSecret && codeSuivi) resSecret.textContent = codeSuivi;
        if (resCitActions) resCitActions.hidden = creeAnonymement;
        currentOpId = uuidv4();
        selectedPhotos = [];
        if (uploadFailures > 0) {
          showToast('Signalement créé (' + created.reference + '), mais ' + uploadFailures + ' photo(s) n\'ont pas pu être téléversées.', true);
        } else {
          showToast('Signalement enregistré avec succès : ' + created.reference);
        }
      }).catch(function (err) {
        if (loadingView) loadingView.hidden = true;
        if (errorView) errorView.hidden = false;
        if (errOperationId) errOperationId.textContent = currentOpId;
        showToast((err && err.message) ? err.message : 'Erreur lors de la création', true);
      }).finally(function () {
        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
      });
    }

    if (submitBtn) submitBtn.addEventListener('click', doSubmit);
    if (retryBtn) retryBtn.addEventListener('click', doSubmit);
    goToStep(1);
  };

  /* --- SHARED: NOTIFICATIONS --- */
  HANDLERS.civitrack_centre_de_notifications = function (ctx) {
    var container = $('notif-groups-container');
    var emptyEl = $('notif-empty-state');
    var noResEl = $('notif-no-results-state');
    var sumTotal = $('sum-total');
    var sumUnread = $('sum-unread');
    var sumRead = $('sum-read');
    var countLbl = $('notif-count-label');
    var markAllBtn = cloneClean($('mark-all-read-btn'));
    var searchEl = cloneClean($('notif-search-input'));
    var clearSearchBtn = cloneClean($('notif-clear-search-btn'));
    var statusEl = cloneClean($('notif-status-select'));
    var catEl = cloneClean($('notif-category-select'));
    var sortEl = cloneClean($('notif-sort-select'));
    var resetBtn = cloneClean($('notif-reset-btn'));
    var noResResetBtn = cloneClean($('notif-no-results-reset-btn'));
    var items = [];

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var st = statusEl ? statusEl.value : 'all';
      var cat = catEl ? catEl.value : 'all';
      var sortDir = sortEl ? sortEl.value : 'desc';
      if (clearSearchBtn) clearSearchBtn.hidden = !q;
      var unread = items.filter(function (n) { return !n.dateLecture; }).length;
      if (sumTotal) sumTotal.textContent = String(items.length);
      if (sumUnread) sumUnread.textContent = String(unread);
      if (sumRead) sumRead.textContent = String(items.length - unread);

      var filtered = items.filter(function (n) {
        if (st === 'unread' && n.dateLecture) return false;
        if (st === 'read' && !n.dateLecture) return false;
        if (cat && cat !== 'all' && n.type !== cat) return false;
        if (q && ((n.titre || '') + ' ' + (n.contenu || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      filtered.sort(function (a, b) {
        var da = parseDate(a.dateCreation), db = parseDate(b.dateCreation);
        var diff = (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
        return sortDir === 'asc' ? -diff : diff;
      });
      if (countLbl) countLbl.textContent = filtered.length + ' notification(s)';
      if (emptyEl) emptyEl.hidden = items.length > 0;
      if (noResEl) noResEl.hidden = !(items.length > 0 && filtered.length === 0);
      if (!container) return;

      container.innerHTML = filtered.map(function (n) {
        var isRead = Boolean(n.dateLecture);
        return '<article class="p-lg rounded-md border ' + (isRead ? 'bg-surface border-border-subtle' : 'bg-light-primary-container/35 border-primary-blue/35') + ' flex flex-col sm:flex-row sm:items-center justify-between gap-md">' +
          '<div class="space-y-xs min-w-0">' +
            '<div class="flex flex-wrap items-center gap-sm">' +
              '<span class="px-sm py-xs rounded-full text-caption ' + (isRead ? 'bg-light-surface-variant text-light-on-surface-variant' : 'bg-primary-blue text-light-on-primary') + '">' + (isRead ? 'Lue' : 'Non lue') + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant">' + esc(n.type || '') + ' • ' + esc(fmtDateTime(n.dateCreation)) + '</span>' +
            '</div>' +
            '<h4 class="text-card-title text-primary-navy">' + esc(n.titre) + '</h4>' +
            '<p class="text-body-md text-light-on-surface-variant">' + esc(n.contenu) + '</p>' +
          '</div>' +
          '<div class="flex items-center gap-sm shrink-0">' +
            (n.idSignalement ? '<button type="button" data-notif-open="' + n.idSignalement + '" class="min-h-[40px] px-md rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">Voir dossier</button>' : '') +
            (!isRead ? '<button type="button" data-notif-read="' + n.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Marquer lue</button>' : '') +
          '</div>' +
        '</article>';
      }).join('');

      container.querySelectorAll('[data-notif-read]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-notif-read'));
          window.civitrack.call('notifications.markRead', { idNotification: id })
            .then(function () { load(); refreshHeaderNotifications(ctx); })
            .catch(function (err) { showToast(err.message || 'Erreur', true); });
        });
      });
      container.querySelectorAll('[data-notif-open]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          navToDetail(Number(this.getAttribute('data-notif-open')), ctx);
        });
      });
    }

    function load() {
      window.civitrack.call('notifications.list', {})
        .then(function (data) {
          items = Array.isArray(data) ? data : [];
          render();
        })
        .catch(function (err) { showToast(err.message || 'Erreur chargement notifications', true); });
    }

    if (markAllBtn) {
      markAllBtn.addEventListener('click', function () {
        window.civitrack.call('notifications.markAllRead', {})
          .then(function () {
            showToast('Toutes les notifications ont été marquées comme lues.');
            load();
            refreshHeaderNotifications(ctx);
          })
          .catch(function (err) { showToast(err.message || 'Erreur', true); });
      });
    }
    function resetFilters() {
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = 'all';
      if (catEl) catEl.value = 'all';
      if (sortEl) sortEl.value = 'desc';
      render();
    }
    [searchEl, statusEl, catEl, sortEl].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (searchEl) searchEl.addEventListener('input', render);
    if (clearSearchBtn) clearSearchBtn.addEventListener('click', function () {
      if (searchEl) searchEl.value = '';
      render();
    });
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (noResResetBtn) noResResetBtn.addEventListener('click', resetFilters);
    load();
  };

  /* --- SHARED: PROFILE --- */
  HANDLERS.civitrack_mon_profil = function (ctx) {
    var personalForm = cloneClean($('personal-info-form'));
    var pwdForm = cloneClean($('password-form'));
    var savePrefsBtn = cloneClean($('save-prefs-btn'));
    var resetPrefsBtn = cloneClean($('reset-prefs-btn'));
    var editPersonalBtn = cloneClean($('edit-personal-btn'));
    var summaryEditBtn = cloneClean($('summary-edit-btn'));
    var cancelPersonalBtn = cloneClean($('cancel-personal-btn'));
    var sessionLogoutBtn = cloneClean($('session-logout-btn'));
    var menuLogoutBtn = cloneClean($('menu-logout-btn'));
    var logoutModalClose = cloneClean($('logout-modal-close'));
    var logoutCancelBtn = cloneClean($('logout-cancel-btn'));
    var logoutConfirmBtn = cloneClean($('logout-confirm-btn'));
    var logoutBackdrop = $('logout-modal-backdrop');
    var loadedUser = null;

    var tabPairs = [
      { tab: cloneClean($('tab-personal')), panel: $('panel-personal') },
      { tab: cloneClean($('tab-notifications')), panel: $('panel-notifications') },
      { tab: cloneClean($('tab-security')), panel: $('panel-security') }
    ].filter(function (p) { return p.tab && p.panel; });

    function activateTab(activeTab) {
      tabPairs.forEach(function (p) {
        var on = p.tab === activeTab;
        p.tab.setAttribute('aria-selected', String(on));
        p.tab.classList.toggle('border-primary-blue', on);
        p.tab.classList.toggle('text-primary-navy', on);
        p.tab.classList.toggle('border-transparent', !on);
        p.tab.classList.toggle('text-light-on-surface-variant', !on);
        p.panel.hidden = !on;
      });
    }
    tabPairs.forEach(function (p) {
      p.tab.addEventListener('click', function () { activateTab(p.tab); });
    });

    function setPersonalEditMode(editing) {
      ['input-first-name', 'input-last-name', 'input-phone', 'input-address'].forEach(function (id) {
        var el = $(id);
        if (el) {
          el.disabled = !editing;
          el.readOnly = !editing;
        }
      });
      if ($('personal-form-actions')) $('personal-form-actions').hidden = !editing;
      if (editPersonalBtn) editPersonalBtn.hidden = editing;
    }

    function renderNotifPrefs(u) {
      var listEl = $('notif-prefs-list');
      if (!listEl) return;
      var isCitizen = (u && u.role === 'CITOYEN');
      var inAppChecked = isCitizen ? (u.notificationsInApp !== false) : true;
      var emailChecked = isCitizen ? Boolean(u.notificationsEmail) : false;
      var smsChecked = isCitizen ? Boolean(u.notificationsSMS) : false;

      function buildCheckCell(id, label, checked, disabled) {
        return '<div class="sm:col-span-2 flex items-center justify-between sm:justify-center gap-sm">' +
          '<label for="' + id + '" class="sm:hidden text-caption text-light-on-surface-variant cursor-pointer">' + esc(label) + '</label>' +
          '<input id="' + id + '" type="checkbox" aria-label="' + esc(label) + '"' +
            ' class="w-5 h-5 ' + (disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer') + '"' +
            (checked ? ' checked' : '') +
            (disabled ? ' disabled aria-disabled="true"' : '') + '>' +
        '</div>';
      }

      var descText = isCitizen
        ? 'Alertes en temps réel dans l\'application, mises à jour par e-mail et alertes critiques par SMS.'
        : 'Les alertes dans l\'application sont actives par défaut pour votre espace. Les options par e-mail, SMS et rayon sont réservées aux comptes citoyens.';

      var html = '<div class="p-lg bg-surface grid grid-cols-1 sm:grid-cols-12 gap-md items-center">' +
        '<div class="sm:col-span-6 space-y-xs">' +
          '<p class="text-label-lg text-primary-navy">Alertes et suivi des signalements</p>' +
          '<p class="text-caption text-light-on-surface-variant">' + esc(descText) + '</p>' +
        '</div>' +
        buildCheckCell('pref-inapp', 'Dans l\'application', inAppChecked, !isCitizen) +
        buildCheckCell('pref-email', 'Par e-mail', emailChecked, !isCitizen) +
        buildCheckCell('pref-sms', 'Par SMS', smsChecked, !isCitizen) +
      '</div>';

      if (isCitizen) {
        html += '<div class="p-lg flex flex-wrap items-center justify-between gap-md bg-light-surface-variant">' +
          '<div class="space-y-xs">' +
            '<label for="pref-rayon" class="block text-label-lg text-primary-navy">Rayon de notification géographique</label>' +
            '<span class="block text-caption text-light-on-surface-variant">Distance autour de vos signalements (km).</span>' +
          '</div>' +
          '<div class="flex items-center gap-sm">' +
            '<input id="pref-rayon" type="number" min="1" max="50" value="' + Number(u.rayonNotification || 2) + '" class="w-24 min-h-[40px] px-sm rounded-DEFAULT border border-border-default bg-surface font-stat text-body-md">' +
            '<span class="text-caption text-light-on-surface-variant">km</span>' +
          '</div>' +
        '</div>';
      }

      listEl.innerHTML = html;

      [savePrefsBtn, resetPrefsBtn].forEach(function (btn) {
        if (!btn) return;
        btn.disabled = !isCitizen;
        btn.classList.toggle('opacity-60', !isCitizen);
        btn.classList.toggle('cursor-not-allowed', !isCitizen);
      });
    }

    function populateProfile(u) {
      loadedUser = u;
      var full = ((u.prenom || '') + ' ' + (u.nom || '')).trim() || 'Utilisateur';
      var initials = ((u.prenom || 'U').charAt(0) + (u.nom || '').charAt(0)).toUpperCase();
      if ($('summary-avatar')) $('summary-avatar').textContent = initials;
      if ($('summary-full-name')) $('summary-full-name').textContent = full;
      if ($('summary-email')) $('summary-email').textContent = u.email || '';
      if ($('summary-role-badge-text')) $('summary-role-badge-text').textContent = roleLabelFr(u.role || (ctx && ctx.role));
      if ($('header-role-badge-text')) $('header-role-badge-text').textContent = 'Espace ' + roleLabelFr(u.role || (ctx && ctx.role));
      if ($('summary-space-label')) $('summary-space-label').textContent = 'Espace ' + roleLabelFr(u.role || (ctx && ctx.role));
      if ($('summary-member-since')) $('summary-member-since').textContent = 'Membre depuis ' + fmtDate(u.dateCreation);
      if ($('input-first-name')) $('input-first-name').value = u.prenom || '';
      if ($('input-last-name')) $('input-last-name').value = u.nom || '';
      if ($('input-email')) $('input-email').value = u.email || '';
      if ($('input-phone')) $('input-phone').value = u.telephone || '';
      if ($('input-address')) $('input-address').value = u.adresse || '';
      renderNotifPrefs(u);

      var roleGrid = $('role-info-grid');
      if (roleGrid) {
        var rows = [];
        if (u.role === 'CITOYEN') {
          rows.push(['Points civiques', String(u.points || 0) + ' pts']);
          rows.push(['Rayon de notification', String(u.rayonNotification || 2) + ' km']);
        } else {
          rows.push(['Matricule', u.matricule || '—']);
          rows.push(['Fonction', u.fonction || '—']);
          rows.push(['Service ID', u.idService != null ? String(u.idService) : 'Administration Centrale']);
        }
        roleGrid.innerHTML = rows.map(function (r) {
          return '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle">' +
            '<p class="text-caption text-light-on-surface-variant">' + esc(r[0]) + '</p>' +
            '<p class="text-card-title text-primary-navy mt-xs">' + esc(r[1]) + '</p>' +
          '</div>';
        }).join('');
      }
      setPersonalEditMode(false);
    }

    window.civitrack.call('auth.me', {})
      .then(populateProfile)
      .catch(function (err) { showToast(err.message || 'Erreur chargement profil', true); });

    if (editPersonalBtn) editPersonalBtn.addEventListener('click', function () { setPersonalEditMode(true); });
    if (summaryEditBtn) summaryEditBtn.addEventListener('click', function () {
      if (tabPairs[0]) activateTab(tabPairs[0].tab);
      setPersonalEditMode(true);
    });
    if (cancelPersonalBtn) cancelPersonalBtn.addEventListener('click', function () {
      if (loadedUser) populateProfile(loadedUser);
      setPersonalEditMode(false);
    });

    if (personalForm) {
      personalForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        window.civitrack.call('auth.updateProfile', {
          prenom: $('input-first-name') ? $('input-first-name').value.trim() : '',
          nom: $('input-last-name') ? $('input-last-name').value.trim() : '',
          telephone: $('input-phone') ? $('input-phone').value.trim() : '',
          adresse: $('input-address') ? $('input-address').value.trim() : ''
        }).then(function (u) {
          populateProfile(u);
          showToast('Profil mis à jour.');
        }).catch(function (err) {
          showToast(err.message || 'Erreur mise à jour profil', true);
        });
      });
    }

    if (savePrefsBtn) {
      savePrefsBtn.addEventListener('click', function () {
        if (loadedUser && loadedUser.role !== 'CITOYEN') {
          showToast('Les préférences de notification personnalisées sont réservées aux comptes citoyens.');
          return;
        }
        var inAppEl = $('pref-inapp');
        var emailEl = $('pref-email');
        var smsEl = $('pref-sms');
        var rayonEl = $('pref-rayon');
        var payload = {
          notificationsInApp: inAppEl ? inAppEl.checked : true,
          notificationsEmail: emailEl ? emailEl.checked : false,
          notificationsSMS: smsEl ? smsEl.checked : false
        };
        if (rayonEl) payload.rayonNotification = Math.max(1, Math.min(50, Number(rayonEl.value) || 2));
        window.civitrack.call('auth.updateProfile', payload).then(function (u) {
          populateProfile(u);
          showToast('Préférences de notification enregistrées.');
        }).catch(function (err) {
          showToast(err.message || 'Erreur mise à jour préférences', true);
        });
      });
    }
    if (resetPrefsBtn) {
      resetPrefsBtn.addEventListener('click', function () {
        if (loadedUser) renderNotifPrefs(loadedUser);
        showToast('Préférences restaurées.');
      });
    }

    if (pwdForm) {
      pwdForm.querySelectorAll('[data-toggle-pwd]').forEach(function (tBtn) {
        var targetId = tBtn.getAttribute('data-toggle-pwd');
        bindPasswordToggle(tBtn, $(targetId), tBtn.querySelector('.material-symbols-outlined'));
      });
      pwdForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var cur = $('pwd-current') ? $('pwd-current').value : '';
        var nw = $('pwd-new') ? $('pwd-new').value : '';
        var cf = $('pwd-confirm') ? $('pwd-confirm').value : '';
        if (nw.length < 6) {
          showToast('Le nouveau mot de passe doit contenir au moins 6 caractères.', true);
          return;
        }
        if (nw !== cf) {
          showToast('La confirmation du mot de passe ne correspond pas.', true);
          return;
        }
        window.civitrack.call('auth.changePassword', { currentPassword: cur, newPassword: nw })
          .then(function () {
            pwdForm.reset();
            showToast('Mot de passe modifié avec succès.');
          })
          .catch(function (err) {
            showToast(err.message || 'Erreur changement de mot de passe', true);
          });
      });
    }

    function openLogout() { openDlg('logout-modal'); }
    function closeLogout() { closeDlg('logout-modal'); }
    if (sessionLogoutBtn) sessionLogoutBtn.addEventListener('click', openLogout);
    if (menuLogoutBtn) menuLogoutBtn.addEventListener('click', openLogout);
    if (logoutModalClose) logoutModalClose.addEventListener('click', closeLogout);
    if (logoutCancelBtn) logoutCancelBtn.addEventListener('click', closeLogout);
    if (logoutBackdrop) logoutBackdrop.addEventListener('click', function (ev) {
      if (ev.target === logoutBackdrop) closeLogout();
    });
    if (logoutConfirmBtn) {
      logoutConfirmBtn.addEventListener('click', function () {
        closeLogout();
        window.civitrack.call('auth.logout', {});
      });
    }
  };

  /* --- CITIZEN: DASHBOARD --- */
  HANDLERS.civitrack_tableau_de_bord_citoyen = function (ctx) {
    var displayName = (ctx && ctx.displayName) ? String(ctx.displayName).trim() : '';
    var h2 = document.querySelector('main h2[data-design-text-token="page-title"]');
    if (displayName) {
      if (h2) h2.textContent = 'Bonjour, ' + displayName;
      document.querySelectorAll('[data-citizen-profile-name]').forEach(function (el) {
        el.textContent = displayName;
      });
      var avatar = $('profile-avatar-initials');
      if (avatar) {
        avatar.textContent = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
          .map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
      }
    }

    function loadNotificationPreview() {
      var preview = $('notif-preview-items');
      var badge = $('notif-unread-badge');
      var bell = $('notif-bell-btn');
      var dropdown = $('notif-dropdown');
      var heading = dropdown ? dropdown.querySelector('h2') : null;
      if (!preview) return;

      window.civitrack.call('notifications.list', {})
        .then(function (data) {
          var notifications = Array.isArray(data) ? data.slice() : [];
          var unreadCount = notifications.filter(function (item) { return !item.dateLecture; }).length;

          if (badge) {
            badge.textContent = String(unreadCount);
            badge.hidden = unreadCount === 0;
          }
          if (bell) {
            bell.setAttribute('aria-label', unreadCount > 0
              ? 'Notifications, ' + unreadCount + ' non lues'
              : 'Notifications');
          }
          if (heading) heading.textContent = unreadCount > 0
            ? 'Notifications (' + unreadCount + ' non lues)'
            : 'Notifications';

          notifications.sort(function (a, b) {
            var da = parseDate(a.dateCreation);
            var db = parseDate(b.dateCreation);
            return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
          });

          var latest = notifications.slice(0, 3);
          if (!latest.length) {
            preview.innerHTML = '<p class="py-md text-caption text-light-on-surface-variant">Vous n\'avez aucune notification.</p>';
            return;
          }

          preview.innerHTML = latest.map(function (item) {
            var unread = !item.dateLecture;
            var inner =
              '<div class="flex items-start gap-sm">' +
                '<span class="w-2.5 h-2.5 rounded-full ' + (unread ? 'bg-primary-blue' : 'bg-border-default') + ' mt-1.5 shrink-0" aria-hidden="true"></span>' +
                '<div class="space-y-xs min-w-0">' +
                  '<p class="text-label-lg ' + (unread ? 'text-primary-navy' : 'text-light-on-surface-variant') + '">' + esc(item.titre || 'Notification') + '</p>' +
                  '<p class="text-caption text-light-on-surface-variant">' + esc(item.contenu || '') + '</p>' +
                  '<p class="text-caption text-light-outline">' + esc(fmtDateTime(item.dateCreation)) + '</p>' +
                '</div>' +
              '</div>';

            if (item.idSignalement) {
              return '<button type="button" data-notif-preview-open="' + Number(item.idSignalement) + '" class="block w-full text-left p-md hover:bg-light-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">' + inner + '</button>';
            }
            return '<div class="p-md">' + inner + '</div>';
          }).join('');

          preview.querySelectorAll('[data-notif-preview-open]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              navToDetail(Number(this.getAttribute('data-notif-preview-open')), ctx);
            });
          });
        })
        .catch(function () {
          if (badge) badge.hidden = true;
          if (bell) bell.setAttribute('aria-label', 'Notifications');
          if (heading) heading.textContent = 'Notifications';
          preview.innerHTML = '<p class="py-md text-caption text-light-on-surface-variant">Notifications indisponibles pour le moment.</p>';
        });
    }

    loadNotificationPreview();
    var defBox = $('reports-state-default');
    var loadBox = $('reports-state-loading');
    var emptyBox = $('reports-state-empty');
    var errBox = $('reports-state-error');
    var retryBtn = cloneClean($('reports-retry-btn'));

    var previewStrip = document.querySelector('[aria-label="Prévisualisation des états de la liste"]');
    if (previewStrip) previewStrip.hidden = true;
    document.querySelectorAll('[data-reports-state]').forEach(function (b) { cloneClean(b); });

    var actSec = document.querySelector('section[aria-labelledby="recent-activity-heading"]');
    var actBody = actSec ? actSec.querySelector('header + div') : null;

    function load() {
      if (errBox) errBox.hidden = true;
      if (emptyBox) emptyBox.hidden = true;
      if (defBox) defBox.hidden = true;
      if (loadBox) loadBox.hidden = false;

      window.civitrack.call('signalements.mine', {})
        .then(function (list) {
          var reports = Array.isArray(list) ? list : [];
          if (loadBox) loadBox.hidden = true;
          var pending = reports.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; }).length;
          var resolved = reports.filter(function (r) { return r.statut === 'RESOLU'; }).length;
          var inProg = reports.filter(function (r) {
            return r.statut === 'VALIDE' || r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' ||
              r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION';
          }).length;

          var cards = document.querySelectorAll('section[aria-labelledby="overview-heading"] article[data-component-id="card-statistic"]');
          var vals = [reports.length, pending, inProg, resolved];
          var caps = ['Dossiers enregistrés', 'En file de validation', 'Pris en charge', 'Clôturés par l\'administration'];
          for (var i = 0; i < cards.length && i < 4; i++) {
            var stat = cards[i].querySelector('[data-design-text-token="stat-lg"]');
            var cap = cards[i].querySelector('[data-design-text-token="caption"]');
            if (stat) stat.textContent = String(vals[i]);
            if (cap) cap.textContent = caps[i];
          }

          if (emptyBox) emptyBox.hidden = reports.length > 0;
          if (defBox) {
            defBox.hidden = reports.length === 0;
            if (reports.length > 0) {
              defBox.innerHTML = '<div class="divide-y divide-border-subtle">' +
                reports.slice(0, 5).map(function (r) {
                  return '<div class="py-lg first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-md hover:bg-light-surface-variant/60">' +
                    '<div class="space-y-xs min-w-0">' +
                      '<div class="flex flex-wrap items-center gap-sm">' +
                        '<span class="font-stat text-label-md text-primary-navy">#' + esc(r.reference) + '</span>' +
                        renderBadge(statusMeta(r.statut), true) +
                      '</div>' +
                      '<h4 class="text-card-title text-primary-navy truncate">' + esc(r.titre) + '</h4>' +
                      '<p class="text-caption text-light-on-surface-variant">' + esc(typeLabel(r.typeProbleme)) + ' • ' + esc(fmtDate(r.dateCreation)) + '</p>' +
                    '</div>' +
                    '<button type="button" data-open-cit-detail="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant text-label-md shrink-0">Voir le détail</button>' +
                  '</div>';
                }).join('') +
              '</div>';
              defBox.querySelectorAll('[data-open-cit-detail]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                  window.civitrack.navigate('/citizen/reports/detail', { idSignalement: Number(this.getAttribute('data-open-cit-detail')) });
                });
              });
            }
          }

          if (actBody) {
            if (reports.length > 0) {
              var sorted = reports.slice().sort(function (a, b) {
                var ta = parseDate(a.dateModification || a.dateCreation);
                var tb = parseDate(b.dateModification || b.dateCreation);
                return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
              }).slice(0, 5);
              actBody.className = 'divide-y divide-border-subtle';
              actBody.innerHTML = sorted.map(function (r) {
                var meta = statusMeta(r.statut);
                return '<div class="py-sm first:pt-0 last:pb-0 flex items-start justify-between gap-sm">' +
                  '<div class="min-w-0 space-y-xs">' +
                    '<p class="text-label-md text-primary-navy truncate">' + esc(r.reference + ' — ' + r.titre) + '</p>' +
                    '<p class="text-caption text-light-on-surface-variant">' + esc(meta.label) + ' • ' + esc(fmtDateTime(r.dateModification || r.dateCreation)) + '</p>' +
                  '</div>' +
                  renderBadge(meta, true) +
                '</div>';
              }).join('');
            } else {
              actBody.className = 'py-xl px-md text-center space-y-sm bg-light-surface-variant rounded-DEFAULT border border-dashed border-border-default';
              actBody.innerHTML =
                '<span class="material-symbols-outlined text-3xl text-light-outline" aria-hidden="true">history</span>' +
                '<p class="text-label-lg text-primary-navy">Aucune activité récente</p>' +
                '<p class="text-caption text-light-on-surface-variant">Vos prochains signalements et changements de statut apparaîtront ici.</p>';
            }
          }
        })
        .catch(function () {
          if (loadBox) loadBox.hidden = true;
          if (errBox) errBox.hidden = false;
        });
    }

    if (retryBtn) retryBtn.addEventListener('click', load);
    load();
  };

  /* --- CITIZEN: MY REPORTS --- */
  HANDLERS.civitrack_mes_signalements = function (ctx) {
    var displayName = (ctx && ctx.displayName) ? String(ctx.displayName).trim() : '';
    if (displayName) {
      document.querySelectorAll('[data-citizen-profile-name]').forEach(function (el) {
        el.textContent = displayName;
      });
      var avatar = $('profile-avatar-initials');
      if (avatar) {
        avatar.textContent = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
          .map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
      }
    }

    function loadNotificationPreview() {
      var preview = $('notif-preview-items');
      var badge = $('notif-unread-badge');
      var bell = $('notif-bell-btn');
      var dropdown = $('notif-dropdown');
      var heading = dropdown ? dropdown.querySelector('h2') : null;
      if (!preview) return;

      window.civitrack.call('notifications.list', {})
        .then(function (data) {
          var notifications = Array.isArray(data) ? data.slice() : [];
          var unreadCount = notifications.filter(function (item) { return !item.dateLecture; }).length;
          if (badge) {
            badge.textContent = String(unreadCount);
            badge.hidden = unreadCount === 0;
          }
          if (bell) {
            bell.setAttribute('aria-label', unreadCount > 0
              ? 'Notifications, ' + unreadCount + ' non lues'
              : 'Notifications');
          }
          if (heading) {
            heading.textContent = unreadCount > 0
              ? 'Notifications (' + unreadCount + ' non lues)'
              : 'Notifications';
          }
          notifications.sort(function (a, b) {
            var da = parseDate(a.dateCreation);
            var db = parseDate(b.dateCreation);
            return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
          });

          var latest = notifications.slice(0, 3);
          if (!latest.length) {
            preview.innerHTML = '<p class="py-md text-caption text-light-on-surface-variant">Vous n\'avez aucune notification.</p>';
            return;
          }
          preview.innerHTML = latest.map(function (item) {
            var unread = !item.dateLecture;
            var inner =
              '<div class="flex items-start gap-sm">' +
                '<span class="w-2.5 h-2.5 rounded-full ' + (unread ? 'bg-primary-blue' : 'bg-border-default') + ' mt-1.5 shrink-0" aria-hidden="true"></span>' +
                '<div class="space-y-xs min-w-0">' +
                  '<p class="text-label-lg ' + (unread ? 'text-primary-navy' : 'text-light-on-surface-variant') + '">' + esc(item.titre || 'Notification') + '</p>' +
                  '<p class="text-caption text-light-on-surface-variant">' + esc(item.contenu || '') + '</p>' +
                  '<p class="text-caption text-light-outline">' + esc(fmtDateTime(item.dateCreation)) + '</p>' +
                '</div>' +
              '</div>';
            return item.idSignalement
              ? '<button type="button" data-notif-preview-open="' + Number(item.idSignalement) + '" class="block w-full text-left p-md hover:bg-light-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">' + inner + '</button>'
              : '<div class="p-md">' + inner + '</div>';
          }).join('');
          preview.querySelectorAll('[data-notif-preview-open]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              navToDetail(Number(this.getAttribute('data-notif-preview-open')), ctx);
            });
          });
        })
        .catch(function () {
          if (badge) badge.hidden = true;
          if (bell) bell.setAttribute('aria-label', 'Notifications');
          if (heading) heading.textContent = 'Notifications';
          preview.innerHTML = '<p class="py-md text-caption text-light-on-surface-variant">Notifications indisponibles pour le moment.</p>';
        });
    }

    loadNotificationPreview();

    var searchEl = cloneClean($('search-reports-input'));
    var clearSearchEl = cloneClean($('clear-search-btn'));
    var statusEl = cloneClean($('filter-status-select'));
    var categoryEl = cloneClean($('filter-category-select'));
    var periodEl = cloneClean($('filter-period-select'));
    var resetEl = cloneClean($('reset-filters-btn'));
    var noResultsResetEl = cloneClean($('no-results-reset-btn'));
    var retryEl = cloneClean($('reports-retry-btn'));
    var prevEl = cloneClean($('pagination-prev-btn'));
    var nextEl = cloneClean($('pagination-next-btn'));

    var tableBody = $('reports-table-body');
    var cardsEl = $('reports-cards-list');
    var defaultPanel = $('panel-state-default');
    var noResultsPanel = $('panel-state-no-results');
    var emptyPanel = $('panel-state-empty');
    var loadingPanel = $('panel-state-loading');
    var errorPanel = $('panel-state-error');
    var pagination = $('reports-pagination');
    var pageNumbers = $('pagination-page-numbers');
    var rangeText = $('pagination-range-text');
    var mobileSummary = $('pagination-mobile-summary');
    var countText = $('results-count-text');
    var chipsBar = $('active-filters-bar');
    var chipsEl = $('active-filters-chips');
    var summaryDefault = $('summary-default');
    var summarySkeleton = $('summary-skeleton');
    var pageSize = 5;
    var currentPage = 1;
    var reports = [];

    if (categoryEl) {
      categoryEl.innerHTML = '<option value="">Toutes les catégories</option>' +
        Object.keys(TYPE_LABELS).map(function (key) {
          return '<option value="' + esc(key) + '">' + esc(TYPE_LABELS[key]) + '</option>';
        }).join('');
    }
    if (statusEl) {
      statusEl.innerHTML = '<option value="">Tous les statuts</option>' +
        Object.keys(STATUS_MAP).map(function (key) {
          return '<option value="' + esc(key) + '">' + esc(STATUS_MAP[key].shortLabel) + '</option>';
        }).join('');
    }

    function setSummaryVisible(loaded) {
      if (summarySkeleton) summarySkeleton.hidden = loaded;
      if (summaryDefault) summaryDefault.hidden = !loaded;
    }

    function updateSummary() {
      var pending = reports.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; }).length;
      var active = reports.filter(function (r) {
        return r.statut === 'VALIDE' || r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' ||
          r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION';
      }).length;
      var resolved = reports.filter(function (r) { return r.statut === 'RESOLU'; }).length;
      if ($('summary-val-total')) $('summary-val-total').textContent = String(reports.length);
      if ($('summary-val-pending')) $('summary-val-pending').textContent = String(pending);
      if ($('summary-val-progress')) $('summary-val-progress').textContent = String(active);
      if ($('summary-val-resolved')) $('summary-val-resolved').textContent = String(resolved);
    }

    function inSelectedPeriod(dateValue, period) {
      var days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 0;
      if (!days) return true;
      var date = parseDate(dateValue);
      if (!date) return false;
      return (Date.now() - date.getTime()) <= days * 86400000;
    }

    function filteredReports() {
      var query = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var status = statusEl ? statusEl.value : '';
      var category = categoryEl ? categoryEl.value : '';
      var period = periodEl ? periodEl.value : '';
      return reports.filter(function (r) {
        var searchText = [r.reference, r.titre, r.adresse, r.zoneNom].filter(Boolean).join(' ').toLowerCase();
        if (query && searchText.indexOf(query) < 0) return false;
        if (status && r.statut !== status) return false;
        if (category && r.typeProbleme !== category) return false;
        if (!inSelectedPeriod(r.dateCreation, period)) return false;
        return true;
      });
    }

    function renderFilterChips() {
      if (!chipsBar || !chipsEl) return;
      var chips = [];
      var query = ((searchEl && searchEl.value) || '').trim();
      if (query) chips.push('Recherche : « ' + query + ' »');
      if (statusEl && statusEl.value) chips.push('Statut : ' + (statusMeta(statusEl.value).label || statusEl.value));
      if (categoryEl && categoryEl.value) chips.push('Catégorie : ' + typeLabel(categoryEl.value));
      if (periodEl && periodEl.value) {
        var labels = { '7d': '7 derniers jours', '30d': '30 derniers jours', '90d': '3 derniers mois' };
        chips.push('Période : ' + labels[periodEl.value]);
      }
      chipsBar.hidden = chips.length === 0;
      chipsEl.innerHTML = chips.map(function (label) {
        return '<span class="inline-flex items-center px-sm py-xs rounded-full bg-light-surface-variant border border-border-subtle text-caption text-light-on-surface-variant">' + esc(label) + '</span>';
      }).join('');
      if (clearSearchEl) clearSearchEl.hidden = !query;
    }

    function renderPagination(total, startIndex, endIndex) {
      var totalPages = Math.max(1, Math.ceil(total / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      if (pagination) pagination.hidden = total <= pageSize;
      if (rangeText) rangeText.textContent = total
        ? (startIndex + 1) + '–' + endIndex + ' sur ' + total + ' dossiers'
        : '0 dossier';
      if (mobileSummary) mobileSummary.textContent = 'Page ' + currentPage + ' / ' + totalPages;
      if (prevEl) {
        prevEl.disabled = currentPage <= 1;
        prevEl.setAttribute('aria-disabled', currentPage <= 1 ? 'true' : 'false');
      }
      if (nextEl) {
        nextEl.disabled = currentPage >= totalPages;
        nextEl.setAttribute('aria-disabled', currentPage >= totalPages ? 'true' : 'false');
      }
      if (pageNumbers) {
        pageNumbers.innerHTML = '';
        if (totalPages > 1) {
          for (var page = 1; page <= totalPages; page++) {
            (function (pageNumber) {
              var button = document.createElement('button');
              button.type = 'button';
              button.textContent = String(pageNumber);
              button.setAttribute('aria-label', pageNumber === currentPage
                ? 'Page ' + pageNumber + ', page actuelle'
                : 'Aller à la page ' + pageNumber);
              if (pageNumber === currentPage) button.setAttribute('aria-current', 'page');
              button.className = pageNumber === currentPage
                ? 'inline-flex items-center justify-center min-w-[36px] h-9 px-sm rounded-DEFAULT bg-primary-blue text-light-on-primary font-stat focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring'
                : 'inline-flex items-center justify-center min-w-[36px] h-9 px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy font-stat hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring';
              button.addEventListener('click', function () {
                currentPage = pageNumber;
                render();
              });
              pageNumbers.appendChild(button);
            })(page);
          }
        }
      }
    }

    function render() {
      var list = filteredReports();
      updateSummary();
      renderFilterChips();
      if (countText) {
        countText.textContent = list.length + (list.length > 1 ? ' signalements affichés' : ' signalement affiché') +
          ' sur ' + reports.length;
      }

      if (emptyPanel) emptyPanel.hidden = reports.length > 0;
      if (noResultsPanel) noResultsPanel.hidden = !(reports.length > 0 && list.length === 0);
      if (defaultPanel) defaultPanel.hidden = list.length === 0;
      if (errorPanel) errorPanel.hidden = true;
      if (loadingPanel) loadingPanel.hidden = true;

      if (list.length === 0) {
        if (tableBody) tableBody.innerHTML = '';
        if (cardsEl) cardsEl.innerHTML = '';
        if (pagination) pagination.hidden = true;
        renderPagination(0, 0, 0);
        return;
      }

      var totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      var startIndex = (currentPage - 1) * pageSize;
      var endIndex = Math.min(startIndex + pageSize, list.length);
      var pageItems = list.slice(startIndex, endIndex);

      if (tableBody) {
        tableBody.innerHTML = pageItems.map(function (r) {
          var priority = r.priorite || r.prioriteSuggeree || '';
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="pl-lg pr-sm py-lg whitespace-nowrap"><span class="font-stat text-label-md text-primary-navy">#' + esc(r.reference) + '</span></td>' +
            '<td class="px-sm py-lg"><span class="text-body-md text-light-on-surface font-bold block">' + esc(r.titre) + '</span></td>' +
            '<td class="px-sm py-lg whitespace-nowrap"><span class="text-body-md text-light-on-surface-variant">' + esc(typeLabel(r.typeProbleme)) + '</span></td>' +
            '<td class="px-sm py-lg whitespace-nowrap"><span class="text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDate(r.dateCreation)) + '</span></td>' +
            '<td class="px-sm py-lg"><span class="text-caption text-light-on-surface-variant">' + esc(r.zoneNom || r.adresse || '—') + '</span></td>' +
            '<td class="px-sm py-lg whitespace-nowrap">' + renderBadge(statusMeta(r.statut), true) + '</td>' +
            '<td class="px-sm py-lg whitespace-nowrap"><span class="text-caption text-light-on-surface-variant">' + esc(priority ? prioLabel(priority) : '—') + '</span></td>' +
            '<td class="pl-sm pr-lg py-lg text-right whitespace-nowrap"><button type="button" data-cit-rep="' + Number(r.id) + '" class="min-h-[36px] px-md rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">Ouvrir</button></td>' +
          '</tr>';
        }).join('');
      }

      if (cardsEl) {
        cardsEl.innerHTML = pageItems.map(function (r) {
          var priority = r.priorite || r.prioriteSuggeree || '';
          return '<article class="p-lg space-y-md">' +
            '<div class="flex items-center justify-between gap-sm"><span class="font-stat text-label-md text-primary-navy">#' + esc(r.reference) + '</span>' + renderBadge(statusMeta(r.statut), true) + '</div>' +
            '<h4 class="text-card-title text-primary-navy">' + esc(r.titre) + '</h4>' +
            '<dl class="grid grid-cols-1 sm:grid-cols-2 gap-xs text-caption text-light-on-surface-variant">' +
              '<div><dt class="inline font-bold text-primary-navy">Catégorie : </dt><dd class="inline">' + esc(typeLabel(r.typeProbleme)) + '</dd></div>' +
              '<div><dt class="inline font-bold text-primary-navy">Date : </dt><dd class="inline">' + esc(fmtDate(r.dateCreation)) + '</dd></div>' +
              '<div class="sm:col-span-2"><dt class="inline font-bold text-primary-navy">Zone : </dt><dd class="inline">' + esc(r.zoneNom || r.adresse || '—') + '</dd></div>' +
              '<div><dt class="inline font-bold text-primary-navy">Priorité : </dt><dd class="inline">' + esc(priority ? prioLabel(priority) : '—') + '</dd></div>' +
            '</dl>' +
            '<div class="flex justify-end"><button type="button" data-cit-rep="' + Number(r.id) + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Voir le détail</button></div>' +
          '</article>';
        }).join('');
      }

      if (tableBody) {
        tableBody.querySelectorAll('[data-cit-rep]').forEach(function (button) {
          button.addEventListener('click', function () {
            navToDetail(Number(this.getAttribute('data-cit-rep')), ctx);
          });
        });
      }
      if (cardsEl) {
        cardsEl.querySelectorAll('[data-cit-rep]').forEach(function (button) {
          button.addEventListener('click', function () {
            navToDetail(Number(this.getAttribute('data-cit-rep')), ctx);
          });
        });
      }
      renderPagination(list.length, startIndex, endIndex);
    }

    function resetFilters() {
      currentPage = 1;
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = '';
      if (categoryEl) categoryEl.value = '';
      if (periodEl) periodEl.value = '';
      render();
    }

    function load() {
      if (loadingPanel) loadingPanel.hidden = false;
      if (errorPanel) errorPanel.hidden = true;
      if (defaultPanel) defaultPanel.hidden = true;
      if (emptyPanel) emptyPanel.hidden = true;
      if (noResultsPanel) noResultsPanel.hidden = true;
      if (pagination) pagination.hidden = true;
      setSummaryVisible(false);

      window.civitrack.call('signalements.mine', {})
        .then(function (data) {
          reports = Array.isArray(data) ? data : [];
          currentPage = 1;
          setSummaryVisible(true);
          render();
        })
        .catch(function () {
          if (loadingPanel) loadingPanel.hidden = true;
          if (errorPanel) errorPanel.hidden = false;
          setSummaryVisible(false);
        });
    }

    [searchEl, statusEl, categoryEl, periodEl].forEach(function (element) {
      if (element) {
        element.addEventListener('change', function () {
          currentPage = 1;
          render();
        });
      }
    });
    if (searchEl) searchEl.addEventListener('input', function () {
      currentPage = 1;
      render();
    });
    if (clearSearchEl) clearSearchEl.addEventListener('click', function () {
      if (searchEl) searchEl.value = '';
      currentPage = 1;
      render();
      if (searchEl) searchEl.focus();
    });
    if (resetEl) resetEl.addEventListener('click', resetFilters);
    if (noResultsResetEl) noResultsResetEl.addEventListener('click', resetFilters);
    if (prevEl) prevEl.addEventListener('click', function () {
      if (currentPage > 1) { currentPage--; render(); }
    });
    if (nextEl) nextEl.addEventListener('click', function () {
      var totalPages = Math.max(1, Math.ceil(filteredReports().length / pageSize));
      if (currentPage < totalPages) { currentPage++; render(); }
    });
    if (retryEl) retryEl.addEventListener('click', load);

    // Preserve the user's filters when opening a report, but replace the page's old local renderer.
    load();
  };
  HANDLERS.civitrack_d_tails_du_signalement_citoyen = function (ctx) {
    var commentForm = cloneClean($('comment-form'));
    var contestForm = cloneClean($('contest-form'));
    var btnConfirm = cloneClean($('btn-open-confirm'));
    var btnContest = cloneClean($('btn-open-contest'));
    var confirmSubmitBtn = cloneClean($('confirm-dialog-submit'));
    var confirmCloseBtn = cloneClean($('confirm-dialog-close'));
    var confirmCancelBtn = cloneClean($('confirm-dialog-cancel'));
    var contestCloseBtn = cloneClean($('contest-dialog-close'));
    var contestCancelBtn = cloneClean($('contest-dialog-cancel'));
    var modalBackdrop = $('modal-backdrop');

    var btnAddPhotos = cloneClean($('btn-open-add-photos'));
    var photoPanel = $('photo-update-panel');
    var photoInput = cloneClean($('photo-update-input'));
    var photoPreviews = $('photo-update-previews');
    var photoCancelBtn = cloneClean($('photo-update-cancel-btn'));
    var photoPrepareBtn = cloneClean($('photo-update-prepare-btn'));
    var photoConfirmStep = $('photo-update-confirm-step');
    var photoBackBtn = cloneClean($('photo-update-back-btn'));
    var photoSubmitBtn = cloneClean($('photo-update-submit-btn'));
    var pendingUploads = [];
    var currentSignalement = null;
    var qLookup = {};

    window.civitrack.call('questionnaire.active', {}).then(function (def) {
      if (def && Array.isArray(def.questions)) {
        def.questions.forEach(function (q) {
          var optMap = {};
          (q.options || []).forEach(function (o) { optMap[o.value] = o.label; });
          qLookup[q.code] = { label: q.label, options: optMap };
        });
      }
    }).catch(function () {});

    function renderPendingUploads() {
      if (!photoPreviews) return;
      photoPreviews.hidden = !pendingUploads.length;
      if (photoPrepareBtn) photoPrepareBtn.disabled = !pendingUploads.length;
      photoPreviews.innerHTML = pendingUploads.map(function (p, idx) {
        return '<div class="p-sm rounded-DEFAULT border border-border-subtle bg-surface flex items-center justify-between gap-sm">' +
          '<div class="flex items-center gap-sm min-w-0">' +
            '<img src="' + esc(p.base64Data) + '" alt="' + esc(p.nomFichier) + '" class="w-14 h-14 object-cover rounded-sm shrink-0">' +
            '<span class="text-caption text-primary-navy truncate">' + esc(p.nomFichier) + '</span>' +
          '</div>' +
          '<button type="button" data-rm-pending="' + idx + '" class="text-caption text-light-error px-xs">Retirer</button>' +
        '</div>';
      }).join('');
      photoPreviews.querySelectorAll('[data-rm-pending]').forEach(function (b) {
        b.addEventListener('click', function () {
          pendingUploads.splice(Number(this.getAttribute('data-rm-pending')), 1);
          renderPendingUploads();
        });
      });
    }

    var viewContent = $('view-detail-content');
    var viewLoading = $('view-loading');
    var viewNotFound = $('view-not-found');
    var viewDenied = $('view-denied');
    var viewError = $('view-error');
    var detailRetryBtn = cloneClean($('detail-retry-btn'));

    function setViewState(mode) {
      if (viewLoading) viewLoading.hidden = mode !== 'loading';
      if (viewContent) viewContent.hidden = mode !== 'content';
      if (viewNotFound) viewNotFound.hidden = mode !== 'notfound';
      if (viewDenied) viewDenied.hidden = mode !== 'denied';
      if (viewError) viewError.hidden = mode !== 'error';
    }

    function load(id) {
      setViewState('loading');
      window.civitrack.call('signalements.detail', { idSignalement: Number(id) })
        .then(function (d) {
          var s = d && d.signalement;
          currentSignalement = s;
          if (!s) {
            setViewState('notfound');
            return;
          }
          var meta = statusMeta(s.statut);
          if ($('hdr-reference')) $('hdr-reference').textContent = s.reference || '—';
          if ($('confirm-dialog-ref')) $('confirm-dialog-ref').textContent = '#' + (s.reference || '—');
          if ($('hdr-status-label')) $('hdr-status-label').textContent = meta.label;
          if ($('hdr-status-icon')) $('hdr-status-icon').textContent = meta.icon;
          if ($('hdr-status-badge')) $('hdr-status-badge').className = 'inline-flex items-center gap-xs px-md py-xs rounded-full ' + meta.cls;
          if ($('hdr-title')) $('hdr-title').textContent = s.titre || 'Signalement';
          if ($('hdr-meta')) $('hdr-meta').textContent = typeLabel(s.typeProbleme) + ' • Créé le ' + fmtDate(s.dateCreation);

          var hasDesc = Boolean(s.description && String(s.description).trim());
          if ($('description-body')) {
            $('description-body').textContent = hasDesc ? s.description : '';
            $('description-body').hidden = !hasDesc;
          }
          if ($('description-empty')) $('description-empty').hidden = hasDesc;

          if ($('ov-reference')) $('ov-reference').textContent = s.reference || '—';
          if ($('ov-category')) $('ov-category').textContent = typeLabel(s.typeProbleme);
          if ($('ov-status-wrap')) $('ov-status-wrap').innerHTML = renderBadge(meta, false);
          if ($('ov-created')) $('ov-created').textContent = fmtDateTime(s.dateCreation);
          if ($('ov-updated')) $('ov-updated').textContent = fmtDateTime(s.dateModification || s.dateDecision || s.dateCreation);
          if ($('ov-priority')) $('ov-priority').textContent = prioLabel(s.priorite || s.prioriteSuggeree);

          var zone = d.zone;
          var hasLoc = Boolean(s.adresse || zone || (s.latitude != null && s.longitude != null));
          if ($('location-content')) $('location-content').hidden = !hasLoc;
          if ($('location-empty')) $('location-empty').hidden = hasLoc;
          if ($('loc-map-label')) {
            $('loc-map-label').textContent = (s.latitude != null && s.longitude != null)
              ? Number(s.latitude).toFixed(5) + ', ' + Number(s.longitude).toFixed(5)
              : (zone ? zone.nom : 'Localisation');
          }
          if ($('loc-address')) $('loc-address').textContent = s.adresse || '—';
          if ($('loc-zone')) $('loc-zone').textContent = zone ? zone.nom : (s.idZone ? ('Zone #' + s.idZone) : '—');
          if ($('loc-zone-row')) $('loc-zone-row').hidden = !zone && !s.idZone;

          var hist = Array.isArray(d.historique) ? d.historique : [];
          var histList = $('history-timeline');
          var histEmpty = $('history-empty');
          if (histEmpty) histEmpty.hidden = hist.length > 0;
          if (histList) {
            histList.hidden = hist.length === 0;
            histList.innerHTML = hist.map(function (h, idx) {
              var hm = statusMeta(h.nouveauStatut);
              var isLast = idx === hist.length - 1;
              return '<li class="relative flex gap-md ' + (isLast ? '' : 'pb-md border-l-2 border-border-subtle ml-3 pl-lg') + '">' +
                '<div class="space-y-xs min-w-0 flex-1">' +
                  '<div class="flex flex-wrap items-center justify-between gap-xs">' +
                    '<span class="text-label-md text-primary-navy">' + esc(hm.label) + '</span>' +
                    '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDateTime(h.dateModification)) + '</span>' +
                  '</div>' +
                  (h.commentaire ? '<p class="text-caption text-light-on-surface-variant">' + esc(h.commentaire) + '</p>' : '') +
                '</div>' +
              '</li>';
            }).join('');
          }

          var qList = $('questionnaire-list');
          var qEmpty = $('questionnaire-empty');
          var reps = Array.isArray(d.reponses) ? d.reponses : [];
          if (qList) {
            if (qEmpty) qEmpty.hidden = reps.length > 0;
            qList.innerHTML = reps.map(function (r) {
              var qInfo = qLookup[r.codeQuestion];
              var qLbl = qInfo ? qInfo.label : r.codeQuestion;
              var valLbl = (qInfo && qInfo.options && qInfo.options[r.valeurReponse]) ? qInfo.options[r.valeurReponse] : r.valeurReponse;
              return '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle flex justify-between gap-md">' +
                '<span class="text-label-md text-primary-navy">' + esc(qLbl) + '</span>' +
                '<span class="text-body-md text-light-on-surface text-right">' + esc(valLbl) + '</span>' +
              '</div>';
            }).join('');
          }

          var pieces = Array.isArray(d.piecesJointes) ? d.piecesJointes : [];
          var attList = $('attachments-list');
          var attEmpty = $('attachments-empty');
          var attCount = $('attachments-count');
          if (attCount) attCount.textContent = pieces.length + (pieces.length > 1 ? ' pièces jointes' : ' pièce jointe');
          if (attEmpty) attEmpty.hidden = pieces.length > 0;
          if (attList) {
            attList.innerHTML = pieces.map(function (pj) {
              return '<figure class="rounded-DEFAULT border border-border-subtle bg-light-surface-variant overflow-hidden">' +
                '<div class="aspect-video bg-main-background flex items-center justify-center"><img data-cit-pj="' + pj.id + '" alt="' + esc(pj.description || pj.nomFichier) + '" class="w-full h-full object-cover" hidden></div>' +
                '<figcaption class="p-sm flex items-center justify-between gap-xs text-caption">' +
                  '<span class="text-primary-navy truncate">' + esc(pj.description || pj.nomFichier) + '</span>' +
                  '<span class="font-stat text-light-outline shrink-0">' + esc(fmtDate(pj.dateAjout)) + '</span>' +
                '</figcaption>' +
              '</figure>';
            }).join('');
            fetchAttachmentDataUrls(pieces).then(function (urlMap) {
              pieces.forEach(function (pj) {
                var img = attList.querySelector('[data-cit-pj="' + pj.id + '"]');
                if (img && urlMap[pj.id]) { img.src = urlMap[pj.id]; img.hidden = false; }
              });
            });
          }

          var cList = $('comments-list');
          var cEmpty = $('comments-empty');
          var comments = Array.isArray(d.commentaires) ? d.commentaires : [];
          if (cList) {
            if (cEmpty) cEmpty.hidden = comments.length > 0;
            cList.innerHTML = comments.map(function (c) {
              return '<div class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle space-y-xs">' +
                '<div class="flex items-center justify-between text-caption text-light-on-surface-variant">' +
                  '<span class="text-label-md text-primary-navy">' + esc(c.auteurNom || 'Utilisateur') + ' (' + esc(c.roleAuteur || '') + ')</span>' +
                  '<span class="font-stat">' + esc(fmtDateTime(c.dateCreation)) + '</span>' +
                '</div>' +
                '<p class="text-body-md text-light-on-surface">' + esc(c.contenu) + '</p>' +
              '</div>';
            }).join('');
          }

          var confCount = Number(d.confirmationsCount || 0);
          var hasConfirmed = Boolean(d.hasConfirmed);
          if ($('citizen-confirmation-panel')) {
            $('citizen-confirmation-panel').hidden = !hasConfirmed && confCount === 0;
          }
          if ($('citizen-confirmation-status-text')) {
            $('citizen-confirmation-status-text').textContent = hasConfirmed
              ? 'Vous avez confirmé que le problème est toujours présent (' + confCount + ' confirmation(s) au total)'
              : (confCount + ' confirmation(s) citoyenne(s) enregistrée(s)');
          }

          var canConfirm = s.statut === 'VALIDE' ||
            s.statut === 'AFFECTE_AU_SERVICE_COMPETENT' ||
            s.statut === 'INTERVENTION_PROGRAMMEE' ||
            s.statut === 'EN_COURS_INTERVENTION';
          var canContest = s.statut === 'RESOLU';
          var conts = Array.isArray(d.contestations) ? d.contestations : [];
          var hasPendingContest = conts.some(function (c) { return c.statutContestation === 'EN_ATTENTE'; });

          if (btnContest) {
            btnContest.hidden = !canContest;
            btnContest.disabled = hasPendingContest;
          }
          if (btnConfirm) {
            btnConfirm.hidden = !canConfirm;
            btnConfirm.disabled = hasConfirmed;
            if ($('btn-open-confirm-label')) {
              $('btn-open-confirm-label').textContent = hasConfirmed
                ? 'Confirmation déjà enregistrée'
                : 'Confirmer que le problème est toujours présent';
            }
          }
          if ($('citizen-contestation-pending-notice')) {
            $('citizen-contestation-pending-notice').hidden = !hasPendingContest;
          }
          setViewState('content');
        })
        .catch(function (err) {
          var msg = (err && err.message ? err.message : '').toLowerCase();
          if (msg.indexOf('403') >= 0 || msg.indexOf('refus') >= 0 || msg.indexOf('autoris') >= 0) {
            setViewState('denied');
          } else if (msg.indexOf('404') >= 0 || msg.indexOf('introuvable') >= 0) {
            setViewState('notfound');
          } else {
            setViewState('error');
          }
          showToast((err && err.message) ? err.message : 'Erreur chargement dossier', true);
        });
    }

    if (btnAddPhotos && photoPanel) {
      btnAddPhotos.addEventListener('click', function () {
        photoPanel.hidden = !photoPanel.hidden;
        if (photoConfirmStep) photoConfirmStep.hidden = true;
      });
    }
    if (photoCancelBtn && photoPanel) {
      photoCancelBtn.addEventListener('click', function () {
        pendingUploads = [];
        renderPendingUploads();
        photoPanel.hidden = true;
      });
    }
    if (photoInput) {
      photoInput.addEventListener('change', function () {
        if ($('photo-update-error')) $('photo-update-error').hidden = true;
        var files = Array.prototype.slice.call(photoInput.files || [], 0, 3);
        Promise.all(files.map(readImageFileAsBase64))
          .then(function (items) {
            pendingUploads = pendingUploads.concat(items).slice(0, 3);
            renderPendingUploads();
          })
          .catch(function (err) {
            if ($('photo-update-error-text')) $('photo-update-error-text').textContent = (err && err.message) || 'Erreur image';
            if ($('photo-update-error')) $('photo-update-error').hidden = false;
          });
        photoInput.value = '';
      });
    }
    if (photoPrepareBtn && photoConfirmStep) {
      photoPrepareBtn.addEventListener('click', function () {
        if (!pendingUploads.length) return;
        if ($('photo-update-confirm-summary')) {
          $('photo-update-confirm-summary').textContent = pendingUploads.length + ' photo(s) prête(s) à être ajoutée(s) au signalement.';
        }
        photoConfirmStep.hidden = false;
      });
    }
    if (photoBackBtn && photoConfirmStep) {
      photoBackBtn.addEventListener('click', function () { photoConfirmStep.hidden = true; });
    }
    if (photoSubmitBtn) {
      photoSubmitBtn.addEventListener('click', function () {
        if (!currentSignalement || !pendingUploads.length) return;
        photoSubmitBtn.disabled = true;
        pendingUploads.reduce(function (chain, ph) {
          return chain.then(function () {
            return window.civitrack.call('piecesJointes.upload', {
              idSignalement: currentSignalement.id,
              categoriePieceJointe: 'AVANT_INTERVENTION',
              nomFichier: ph.nomFichier,
              contentType: ph.contentType,
              base64Data: ph.base64Data,
              description: 'Photo ajoutée par le citoyen'
            });
          });
        }, Promise.resolve()).then(function () {
          pendingUploads = [];
          renderPendingUploads();
          if (photoConfirmStep) photoConfirmStep.hidden = true;
          if (photoPanel) photoPanel.hidden = true;
          showToast('Photos enregistrées sur le dossier.');
          load(currentSignalement.id);
        }).catch(function (err) {
          showToast((err && err.message) || 'Erreur envoi photos', true);
        }).finally(function () {
          photoSubmitBtn.disabled = false;
        });
      });
    }

    if (commentForm) {
      commentForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentSignalement) return;
        var txt = ($('comment-textarea') && $('comment-textarea').value || '').trim();
        if (!txt) return;
        window.civitrack.call('signalements.commenter', { idSignalement: currentSignalement.id, contenu: txt })
          .then(function () {
            if ($('comment-textarea')) $('comment-textarea').value = '';
            showToast('Commentaire ajouté.');
            load(currentSignalement.id);
          })
          .catch(function (err) { showToast(err.message || 'Erreur ajout commentaire', true); });
      });
    }

    if (btnContest) {
      btnContest.addEventListener('click', function () { openDlg('dialog-contest-resolution'); });
    }
    if (btnConfirm) {
      btnConfirm.addEventListener('click', function () {
        if ($('dialog-confirm-resolution')) openDlg('dialog-confirm-resolution');
        else if (currentSignalement) {
          window.civitrack.call('signalements.confirmer', { idSignalement: currentSignalement.id, commentaire: 'Problème toujours constaté' })
            .then(function () { showToast('Confirmation enregistrée.'); load(currentSignalement.id); })
            .catch(function (err) { showToast(err.message || 'Erreur confirmation', true); });
        }
      });
    }
    if (confirmSubmitBtn) {
      confirmSubmitBtn.addEventListener('click', function () {
        if (!currentSignalement) return;
        window.civitrack.call('signalements.confirmer', { idSignalement: currentSignalement.id, commentaire: 'Problème toujours présent confirmé par le citoyen' })
          .then(function () {
            closeDlg('dialog-confirm-resolution');
            showToast('Confirmation enregistrée.');
            load(currentSignalement.id);
          })
          .catch(function (err) { showToast(err.message || 'Erreur confirmation', true); });
      });
    }
    [confirmCloseBtn, confirmCancelBtn].forEach(function (b) {
      if (b) b.addEventListener('click', function () { closeDlg('dialog-confirm-resolution'); });
    });
    [contestCloseBtn, contestCancelBtn].forEach(function (b) {
      if (b) b.addEventListener('click', function () { closeDlg('dialog-contest-resolution'); });
    });
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', function (ev) {
        if (ev.target === modalBackdrop) {
          closeDlg('dialog-confirm-resolution');
          closeDlg('dialog-contest-resolution');
        }
      });
    }
    if (contestForm) {
      contestForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentSignalement) return;
        var reasonEl = contestForm.querySelector('#contest-reason');
        var detailEl = contestForm.querySelector('#contest-explanation') || contestForm.querySelector('textarea');
        var motif = ((reasonEl ? reasonEl.value : '') + ' — ' + (detailEl ? detailEl.value.trim() : '')).trim();
        window.civitrack.call('contestations.create', { idSignalement: currentSignalement.id, motif: motif })
          .then(function () {
            closeDlg('dialog-contest-resolution');
            contestForm.reset();
            showToast('Contestation soumise à l\'administration.');
            load(currentSignalement.id);
          })
          .catch(function (err) { showToast(err.message || 'Impossible de soumettre la contestation', true); });
      });
    }

    function loadInitial() {
      var id = ctx && ctx.selectedSignalementId;
      if (id) {
        load(id);
        return;
      }
      setViewState('loading');
      window.civitrack.call('signalements.mine', {}).then(function (list) {
        if (Array.isArray(list) && list.length > 0) load(list[0].id);
        else setViewState('notfound');
      }).catch(function (err) {
        setViewState('error');
        showToast((err && err.message) ? err.message : 'Erreur chargement dossier', true);
      });
    }

    if (detailRetryBtn) detailRetryBtn.addEventListener('click', loadInitial);
    loadInitial();
  };

  /* --- AGENT: DASHBOARD --- */
  HANDLERS.civitrack_tableau_de_bord_agent = function () {
    var searchEl = cloneClean($('filter-search'));
    var statusEl = cloneClean($('filter-status'));
    var catEl = cloneClean($('filter-category'));
    var periodEl = cloneClean($('filter-period'));
    var clearBtn = cloneClean($('clear-filters-btn'));
    var tbody = $('queue-table-body');
    var mobileEl = $('queue-mobile-cards');
    var emptyEl = $('queue-empty-state');
    var countLbl = $('queue-count-label');
    var intListEl = $('agent-interventions-list');
    var statusBarsEl = $('agent-status-bars');
    var statusSubEl = $('agent-status-subtitle');
    var timelineEl = $('agent-activity-timeline');
    var reports = [];
    var ints = [];
    var serviceName = '';

    if (catEl) {
      catEl.innerHTML = '<option value="">Toutes catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
    }
    if (statusEl) {
      statusEl.innerHTML = '<option value="">Tous statuts</option>' +
        ['AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU', 'REJETE'].map(function (k) {
          return '<option value="' + k + '">' + esc(statusMeta(k).shortLabel) + '</option>';
        }).join('');
    }

    function matchesPeriod(dateStr, pVal) {
      if (!pVal || !dateStr) return true;
      var t = new Date(dateStr).getTime();
      if (isNaN(t)) return true;
      var days = pVal === 'today' ? 1 : pVal === '7d' ? 7 : pVal === '30d' ? 30 : 365;
      return t >= Date.now() - days * 86400000;
    }

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var st = statusEl ? statusEl.value : '';
      var cat = catEl ? catEl.value : '';
      var per = periodEl ? periodEl.value : '';
      var list = reports.filter(function (r) {
        if (q && ((r.reference || '') + ' ' + (r.titre || '') + ' ' + (r.adresse || '') + ' ' + typeLabel(r.typeProbleme)).toLowerCase().indexOf(q) < 0) return false;
        if (st && r.statut !== st) return false;
        if (cat && r.typeProbleme !== cat) return false;
        if (per && !matchesPeriod(r.dateCreation, per)) return false;
        return true;
      });
      if (countLbl) countLbl.textContent = list.length + ' dossier(s)';
      if (emptyEl) emptyEl.hidden = list.length > 0;
      if (tbody) {
        tbody.innerHTML = list.slice(0, 10).map(function (r) {
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy whitespace-nowrap">' + esc(r.reference) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(typeLabel(r.typeProbleme)) + '</td>' +
            '<td class="px-lg py-md text-body-md text-light-on-surface-variant">' + esc(r.adresse || '—') + '</td>' +
            '<td class="px-lg py-md text-caption whitespace-nowrap">' + esc(fmtDate(r.dateCreation)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + esc(prioLabel(r.priorite || r.prioriteSuggeree)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + renderBadge(statusMeta(r.statut), true) + '</td>' +
            '<td class="px-lg py-md text-right whitespace-nowrap"><button type="button" data-agt-sig="' + r.id + '" class="min-h-[36px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Intervention</button></td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = list.slice(0, 10).map(function (r) {
          return '<div class="p-lg space-y-sm"><div class="flex justify-between"><span class="font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</span>' + renderBadge(statusMeta(r.statut), true) + '</div><p class="text-card-title text-primary-navy">' + esc(r.titre) + '</p><button type="button" data-agt-sig="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Ouvrir</button></div>';
        }).join('');
      }
      document.querySelectorAll('[data-agt-sig]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          window.civitrack.navigate('/agent/interventions/detail', { idSignalement: Number(this.getAttribute('data-agt-sig')) });
        });
      });
    }

    function renderSidePanels() {
      var repMap = {};
      reports.forEach(function (r) { repMap[r.id] = r; });

      if (intListEl) {
        intListEl.innerHTML = ints.length ? ints.slice(0, 4).map(function (i) {
          var rep = repMap[i.idSignalement];
          var iMeta = intStatusMeta(i.statut);
          return '<article class="p-lg rounded-md border border-border-subtle bg-surface space-y-md">' +
            '<div class="flex flex-wrap items-center justify-between gap-sm">' +
              '<span class="font-stat text-label-md text-primary-navy bg-light-surface-variant px-sm py-xs rounded-sm border border-border-subtle tabular-nums">' + esc((rep && rep.reference) || ('INT-' + i.id)) + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDateTime(i.dateProgrammation)) + '</span>' +
            '</div>' +
            '<div class="space-y-xs">' +
              '<h4 class="text-card-title text-primary-navy">' + esc((rep && rep.titre) || ('Intervention #' + i.id)) + '</h4>' +
              '<div class="flex flex-wrap items-center gap-sm pt-xs">' + renderBadge(iMeta, true) + (rep ? renderBadge(statusMeta(rep.statut), true) : '') + '</div>' +
            '</div>' +
            '<div class="flex justify-end pt-xs">' +
              '<button type="button" data-agt-int="' + i.id + '" data-agt-int-sig="' + (i.idSignalement || '') + '" class="min-h-[40px] inline-flex items-center gap-xs px-md rounded-DEFAULT bg-primary-blue text-light-on-primary hover:bg-primary-hover text-label-md">Consulter l\'intervention</button>' +
            '</div>' +
          '</article>';
        }).join('') : '<p class="text-body-md text-light-on-surface-variant py-md">Aucune intervention enregistrée pour votre service.</p>';

        intListEl.querySelectorAll('[data-agt-int]').forEach(function (b) {
          b.addEventListener('click', function () {
            window.civitrack.navigate('/agent/interventions/detail', {
              idIntervention: Number(this.getAttribute('data-agt-int')),
              idSignalement: Number(this.getAttribute('data-agt-int-sig')) || undefined
            });
          });
        });
      }

      if (statusSubEl) statusSubEl.textContent = (serviceName ? 'Service ' + serviceName + ' — ' : '') + reports.length + ' dossier(s)';
      if (statusBarsEl) {
        var keys = ['AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU', 'REJETE'];
        statusBarsEl.innerHTML = keys.map(function (k) {
          var cnt = reports.filter(function (r) { return r.statut === k; }).length;
          var pct = reports.length ? Math.round((cnt / reports.length) * 100) : 0;
          var meta = statusMeta(k);
          return '<div class="space-y-xs">' +
            '<div class="flex items-center justify-between gap-sm"><span class="text-label-md text-primary-navy">' + esc(meta.shortLabel) + '</span><span class="font-stat text-label-md text-primary-navy tabular-nums">' + cnt + '</span></div>' +
            '<div class="h-3 w-full rounded-full bg-light-surface-variant border border-border-subtle overflow-hidden"><div class="h-full rounded-full bg-primary-blue" style="width:' + pct + '%"></div></div>' +
          '</div>';
        }).join('');
      }

      if (timelineEl) {
        timelineEl.innerHTML = reports.length ? reports.slice(0, 5).map(function (r) {
          return '<li class="relative space-y-xs">' +
            '<span class="absolute -left-[25px] top-1 w-3.5 h-3.5 rounded-full bg-primary-blue border-2 border-surface"></span>' +
            '<div class="flex flex-wrap items-center justify-between gap-xs">' +
              '<span class="font-stat text-label-md text-primary-navy tabular-nums">' + esc(r.reference) + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDateTime(r.dateCreation)) + '</span>' +
            '</div>' +
            '<p class="text-body-md text-light-on-surface">' + esc(r.titre) + '</p>' +
            '<span class="inline-block text-caption text-primary-blue">Statut : ' + esc(statusMeta(r.statut).shortLabel) + '</span>' +
          '</li>';
        }).join('') : '<li class="text-caption text-light-on-surface-variant">Aucune activité récente enregistrée.</li>';
      }
    }

    Promise.all([
      window.civitrack.call('agent.stats', {}),
      window.civitrack.call('signalements.service', {}),
      window.civitrack.call('interventions.service', {}),
      window.civitrack.call('auth.me', {}).catch(function () { return null; })
    ]).then(function (arr) {
      var stats = arr[0] || {};
      reports = Array.isArray(arr[1]) ? arr[1] : [];
      ints = Array.isArray(arr[2]) ? arr[2] : [];
      serviceName = (arr[3] && arr[3].serviceNom) || (stats.service && stats.service.nom) || '';
      if (serviceName && $('agent-service-badge')) $('agent-service-badge').textContent = 'Service : ' + serviceName;
      if (serviceName && $('agent-scope-badge')) $('agent-scope-badge').textContent = 'Périmètre exclusif : ' + serviceName;

      var cards = document.querySelectorAll('section[aria-labelledby="kpi-overview-heading"] article[data-component-id="card-statistic"]');
      var vals = [
        stats.totalSignalements != null ? stats.totalSignalements : reports.length,
        reports.filter(function (r) { return r.statut === 'AFFECTE_AU_SERVICE_COMPETENT'; }).length,
        stats.interventionsEnCours != null ? stats.interventionsEnCours : ints.filter(function (i) { return i.statut === 'EN_COURS'; }).length,
        stats.interventionsTerminees != null ? stats.interventionsTerminees : ints.filter(function (i) { return i.statut === 'TERMINEE'; }).length
      ];
      for (var i = 0; i < cards.length && i < 4; i++) {
        var st = cards[i].querySelector('[data-design-text-token="stat-lg"]');
        if (st) st.textContent = String(vals[i]);
      }
      render();
      renderSidePanels();
    }).catch(function (err) { showToast(err.message || 'Erreur chargement tableau de bord agent', true); });

    [searchEl, statusEl, catEl, periodEl].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (searchEl) searchEl.addEventListener('input', render);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = '';
      if (catEl) catEl.value = '';
      if (periodEl) periodEl.value = '';
      render();
    });
  };

  /* --- AGENT: SERVICE REPORTS --- */
  HANDLERS.civitrack_signalements_du_service_agent = function () {
    var searchEl = cloneClean($('filter-search'));
    var statusEl = cloneClean($('filter-status'));
    var catEl = cloneClean($('filter-category'));
    var clearBtn = cloneClean($('clear-filters-btn'));
    var tbody = $('reports-table-body');
    var mobileEl = $('reports-mobile-cards');
    var emptyEl = $('reports-empty-state');
    var countLbl = $('reports-count-label');
    var reports = [];

    if (catEl) {
      catEl.innerHTML = '<option value="">Toutes catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
    }
    if (statusEl) {
      statusEl.innerHTML = '<option value="">Tous statuts</option>' +
        ['AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU'].map(function (k) {
          return '<option value="' + k + '">' + esc(statusMeta(k).shortLabel) + '</option>';
        }).join('');
    }

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var st = statusEl ? statusEl.value : '';
      var cat = catEl ? catEl.value : '';
      var list = reports.filter(function (r) {
        if (q && ((r.reference || '') + ' ' + (r.titre || '') + ' ' + (r.adresse || '')).toLowerCase().indexOf(q) < 0) return false;
        if (st && r.statut !== st) return false;
        if (cat && r.typeProbleme !== cat) return false;
        return true;
      });
      if (countLbl) countLbl.textContent = list.length + ' dossier(s)';
      if (emptyEl) emptyEl.hidden = list.length > 0;
      if (tbody) {
        tbody.innerHTML = list.map(function (r) {
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy whitespace-nowrap">' + esc(r.reference) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(typeLabel(r.typeProbleme)) + '</td>' +
            '<td class="px-lg py-md text-body-md text-light-on-surface-variant">' + esc(r.adresse || '—') + '</td>' +
            '<td class="px-lg py-md text-caption whitespace-nowrap">' + esc(fmtDate(r.dateCreation)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + esc(prioLabel(r.priorite || r.prioriteSuggeree)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + renderBadge(statusMeta(r.statut), true) + '</td>' +
            '<td class="px-lg py-md text-right whitespace-nowrap"><button type="button" data-srv-int="' + r.id + '" class="min-h-[36px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Gérer intervention</button></td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = list.map(function (r) {
          return '<div class="p-lg space-y-sm"><div class="flex justify-between"><span class="font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</span>' + renderBadge(statusMeta(r.statut), true) + '</div><p class="text-card-title text-primary-navy">' + esc(r.titre) + '</p><button type="button" data-srv-int="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Gérer intervention</button></div>';
        }).join('');
      }
      document.querySelectorAll('[data-srv-int]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          window.civitrack.navigate('/agent/interventions/detail', { idSignalement: Number(this.getAttribute('data-srv-int')) });
        });
      });
    }

    Promise.all([
      window.civitrack.call('signalements.service', {}),
      window.civitrack.call('agent.stats', {})
    ]).then(function (arr) {
      reports = Array.isArray(arr[0]) ? arr[0] : [];
      var stats = arr[1] || {};
      if ($('agent-service-badge') && stats.service && stats.service.nom) {
        $('agent-service-badge').textContent = 'Service : ' + stats.service.nom;
      }
      var cards = document.querySelectorAll('section[aria-labelledby="kpi-service-reports-heading"] article[data-component-id="card-statistic"]');
      var vals = [
        reports.length,
        reports.filter(function (r) { return r.statut === 'AFFECTE_AU_SERVICE_COMPETENT'; }).length,
        stats.interventionsPlanifiees || 0,
        stats.interventionsEnCours || 0
      ];
      for (var i = 0; i < cards.length && i < 4; i++) {
        var st = cards[i].querySelector('[data-design-text-token="stat-lg"]');
        if (st) st.textContent = String(vals[i]);
      }
      render();
    }).catch(function (err) { showToast(err.message || 'Erreur chargement dossiers service', true); });

    [searchEl, statusEl, catEl].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (searchEl) searchEl.addEventListener('input', render);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = '';
      if (catEl) catEl.value = '';
      render();
    });
  };

  /* --- AGENT: INTERVENTIONS LIST --- */
  HANDLERS['agent-interventions'] = function () {
    var searchEl = $('filter-search');
    var statusEl = $('filter-status');
    var clearBtn = $('clear-filters-btn');
    var tbody = $('interventions-table-body');
    var mobileEl = $('interventions-mobile-cards');
    var emptyEl = $('interventions-empty-state');
    var countLbl = $('interventions-count-label');
    var openProgBtn = $('open-programmer-btn');
    var closeProgBtn = $('close-programmer-btn');
    var cancelProgBtn = $('cancel-programmer-btn');
    var progForm = $('form-programmer');
    var progSigSelect = $('prog-signalement-select');

    var interventions = [];
    var sigById = {};
    var reports = [];

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var st = statusEl ? statusEl.value : '';
      var list = interventions.filter(function (it) {
        var sig = sigById[it.idSignalement] || {};
        if (q && ((it.nomEquipe || '') + ' ' + (sig.reference || '') + ' ' + (sig.titre || '')).toLowerCase().indexOf(q) < 0) return false;
        if (st && it.statut !== st) return false;
        return true;
      });
      if ($('kpi-int-total')) $('kpi-int-total').textContent = String(interventions.length);
      if ($('kpi-int-planned')) $('kpi-int-planned').textContent = String(interventions.filter(function (i) { return i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE'; }).length);
      if ($('kpi-int-running')) $('kpi-int-running').textContent = String(interventions.filter(function (i) { return i.statut === 'EN_COURS'; }).length);
      if ($('kpi-int-done')) $('kpi-int-done').textContent = String(interventions.filter(function (i) { return i.statut === 'TERMINEE'; }).length);
      if (countLbl) countLbl.textContent = list.length + ' intervention(s)';
      if ($('pagination-summary')) $('pagination-summary').textContent = list.length + ' sur ' + interventions.length;
      if (emptyEl) emptyEl.hidden = list.length > 0;

      if (tbody) {
        tbody.innerHTML = list.map(function (it) {
          var sig = sigById[it.idSignalement] || {};
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy">#' + it.id + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc((sig.reference || ('SIG-' + it.idSignalement)) + ' — ' + (sig.titre || '')) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(it.nomEquipe) + '</td>' +
            '<td class="px-lg py-md text-caption whitespace-nowrap">' + esc(fmtDateTime(it.dateProgrammation)) + '</td>' +
            '<td class="px-lg py-md font-stat text-body-md whitespace-nowrap">' + esc(it.dureeEstimee) + ' min</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + renderBadge(intStatusMeta(it.statut), false) + '</td>' +
            '<td class="px-lg py-md text-right whitespace-nowrap"><button type="button" data-int-open="' + it.id + '" data-int-sig="' + it.idSignalement + '" class="min-h-[36px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Détail</button></td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = list.map(function (it) {
          var sig = sigById[it.idSignalement] || {};
          return '<div class="p-lg space-y-sm"><div class="flex justify-between"><span class="font-stat text-label-md text-primary-navy">#' + it.id + ' • ' + esc(sig.reference || '') + '</span>' + renderBadge(intStatusMeta(it.statut), false) + '</div><p class="text-card-title text-primary-navy">' + esc(it.nomEquipe) + '</p><button type="button" data-int-open="' + it.id + '" data-int-sig="' + it.idSignalement + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Détail</button></div>';
        }).join('');
      }
      document.querySelectorAll('[data-int-open]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          window.civitrack.navigate('/agent/interventions/detail', {
            idIntervention: Number(this.getAttribute('data-int-open')),
            idSignalement: Number(this.getAttribute('data-int-sig'))
          });
        });
      });
    }

    function load() {
      Promise.all([
        window.civitrack.call('interventions.service', {}),
        window.civitrack.call('signalements.service', {}),
        window.civitrack.call('agent.stats', {})
      ]).then(function (arr) {
        interventions = Array.isArray(arr[0]) ? arr[0] : [];
        reports = Array.isArray(arr[1]) ? arr[1] : [];
        var stats = arr[2] || {};
        if ($('service-badge-label') && stats.service && stats.service.nom) {
          $('service-badge-label').textContent = 'Service : ' + stats.service.nom;
        }
        sigById = {};
        reports.forEach(function (r) { sigById[r.id] = r; });
        if (progSigSelect) {
          progSigSelect.innerHTML = '<option value="">Sélectionner un signalement...</option>' + reports.map(function (r) {
            return '<option value="' + r.id + '">' + esc(r.reference + ' — ' + r.titre) + '</option>';
          }).join('');
        }
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement interventions', true); });
    }

    if (openProgBtn) openProgBtn.addEventListener('click', function () { openDlg('dialog-programmer'); });
    if (closeProgBtn) closeProgBtn.addEventListener('click', function () { closeDlg('dialog-programmer'); });
    if (cancelProgBtn) cancelProgBtn.addEventListener('click', function () { closeDlg('dialog-programmer'); });
    if (progForm) {
      progForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        window.civitrack.call('interventions.programmer', {
          idSignalement: Number(progSigSelect.value),
          dateProgrammation: toIsoDateTime($('prog-date').value, $('prog-time').value),
          dureeEstimee: Number($('prog-duree').value || 60),
          nomEquipe: $('prog-equipe').value.trim(),
          observation: $('prog-observation').value.trim()
        }).then(function () {
          closeDlg('dialog-programmer');
          progForm.reset();
          showToast('Intervention programmée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur programmation', true); });
      });
    }
    [searchEl, statusEl].forEach(function (el) { if (el) el.addEventListener('change', render); });
    if (searchEl) searchEl.addEventListener('input', render);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = '';
      render();
    });
    load();
  };

  /* --- AGENT: INTERVENTION DETAIL --- */
  HANDLERS.civitrack_d_tails_de_l_intervention_agent = function (ctx) {
    var formProg = cloneClean($('form-programmer'));
    var formStart = cloneClean($('form-demarrer'));
    var formEnd = cloneClean($('form-terminer'));
    var formPostpone = cloneClean($('form-reporter'));
    var formCancel = cloneClean($('form-annuler'));
    var workForm = cloneClean($('work-details-form'));
    var postponeNoDate = cloneClean($('postpone-no-date'));
    var openPhotoBtn = cloneClean($('open-add-photo-btn'));
    var formPhoto = cloneClean($('form-add-photo'));
    var actionsBar = $('contextual-actions-bar');

    var currentInt = null;
    var currentSigId = ctx && ctx.selectedSignalementId ? Number(ctx.selectedSignalementId) : null;
    var currentIntId = ctx && ctx.selectedInterventionId ? Number(ctx.selectedInterventionId) : null;
    var serviceReports = [];
    var currentDetail = null;
    var agentStats = null;
    var photoDataCache = {};

    function renderPhotos() {
      var beforeGrid = $('before-photos-grid');
      var afterGrid = $('after-photos-grid');
      var afterEmpty = $('after-photos-empty');
      var beforeCount = $('before-photos-count');
      var afterCount = $('after-photos-count');
      var allPieces = currentDetail && Array.isArray(currentDetail.piecesJointes) ? currentDetail.piecesJointes : [];
      var bList = allPieces.filter(function (p) { return p.categoriePieceJointe !== 'APRES_INTERVENTION'; });
      var aList = allPieces.filter(function (p) { return p.categoriePieceJointe === 'APRES_INTERVENTION'; });
      if (beforeCount) beforeCount.textContent = bList.length + (bList.length > 1 ? ' photos' : ' photo');
      if (afterCount) afterCount.textContent = aList.length + (aList.length > 1 ? ' photos' : ' photo');

      function cardHtml(p, label, cls) {
        var cap = p.description || p.nomFichier || 'Photo';
        var src = photoDataCache[p.id] || '';
        return '<figure class="rounded-DEFAULT border border-border-subtle bg-light-surface-variant overflow-hidden flex flex-col">' +
          '<button type="button" data-open-lightbox="' + p.id + '" class="w-full aspect-video bg-main-background flex items-center justify-center overflow-hidden">' +
            (src
              ? '<img src="' + esc(src) + '" alt="' + esc(cap) + '" class="w-full h-full object-cover">'
              : '<span class="material-symbols-outlined text-3xl text-primary-blue" aria-hidden="true">photo_camera</span>') +
          '</button>' +
          '<figcaption class="p-md space-y-xs">' +
            '<div class="flex items-center justify-between gap-xs">' +
              '<span class="px-sm py-xs rounded-full text-label-md ' + cls + '">' + esc(label) + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(fmtDateTime(p.dateAjout)) + '</span>' +
            '</div>' +
            '<p class="text-body-md text-primary-navy">' + esc(cap) + '</p>' +
          '</figcaption>' +
        '</figure>';
      }

      if (beforeGrid) {
        beforeGrid.innerHTML = bList.length
          ? bList.map(function (p) { return cardHtml(p, 'Avant intervention', 'bg-light-primary-container text-primary-navy'); }).join('')
          : '<div class="sm:col-span-2 p-lg rounded-DEFAULT border border-dashed border-border-default bg-light-surface-variant text-center text-body-md text-light-on-surface-variant">Aucune photo avant intervention enregistrée.</div>';
      }
      if (afterGrid && afterEmpty) {
        if (!aList.length) {
          afterEmpty.hidden = false;
          afterGrid.hidden = true;
          afterGrid.innerHTML = '';
        } else {
          afterEmpty.hidden = true;
          afterGrid.hidden = false;
          afterGrid.innerHTML = aList.map(function (p) { return cardHtml(p, 'Après intervention', 'bg-light-tertiary-container text-teal-dark'); }).join('');
        }
      }
      document.querySelectorAll('[data-open-lightbox]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pjId = Number(this.getAttribute('data-open-lightbox'));
          var pj = allPieces.find(function (x) { return x.id === pjId; });
          if (!pj) return;
          if ($('lightbox-img')) $('lightbox-img').src = photoDataCache[pjId] || '';
          if ($('lightbox-type-badge')) $('lightbox-type-badge').textContent = pj.categoriePieceJointe === 'APRES_INTERVENTION' ? 'Après intervention' : 'Avant intervention';
          if ($('lightbox-title')) $('lightbox-title').textContent = pj.nomFichier || 'Photo';
          if ($('lightbox-caption')) $('lightbox-caption').textContent = pj.description || '';
          openDlg('dialog-photo-preview');
        });
      });

      var missing = allPieces.filter(function (p) { return !photoDataCache[p.id]; });
      if (missing.length) {
        fetchAttachmentDataUrls(missing).then(function (map) {
          var updated = false;
          Object.keys(map).forEach(function (k) { photoDataCache[k] = map[k]; updated = true; });
          if (updated) renderPhotos();
        });
      }
    }

    function renderRelatedReport(sig) {
      var relSec = document.querySelector('section[aria-labelledby="related-report-heading"]');
      if (!relSec) return;
      var refBadge = relSec.querySelector('header span.font-stat');
      if (refBadge) refBadge.textContent = sig ? sig.reference : '—';
      var bodyDiv = relSec.querySelector('header + div');
      if (!bodyDiv) return;
      if (!sig) {
        bodyDiv.innerHTML = '<p class="text-body-md text-light-on-surface-variant">Aucun signalement sélectionné pour ce service.</p>';
        return;
      }
      var sMeta = statusMeta(sig.statut);
      var pText = prioLabel(sig.priorite || sig.prioriteSuggeree);
      bodyDiv.innerHTML =
        '<div class="flex flex-wrap items-center gap-sm">' +
          renderBadge(sMeta, false) +
          '<span class="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-variant text-primary-navy border border-border-default text-label-md">' +
            '<span class="material-symbols-outlined text-sm" aria-hidden="true">priority_high</span>' +
            '<span>Priorité : ' + esc(pText) + '</span>' +
          '</span>' +
        '</div>' +
        '<dl class="space-y-md">' +
          '<div class="space-y-xs"><dt class="text-caption text-light-on-surface-variant">Catégorie</dt><dd class="text-card-title text-primary-navy">' + esc(typeLabel(sig.typeProbleme)) + '</dd></div>' +
          '<div class="space-y-xs"><dt class="text-caption text-light-on-surface-variant">Localisation</dt><dd class="text-body-md text-light-on-surface">' + esc(sig.adresse || 'Localisation GPS') + '</dd></div>' +
          '<div class="space-y-xs"><dt class="text-caption text-light-on-surface-variant">Résumé du signalement</dt><dd class="text-body-md text-light-on-surface-variant text-pretty">' + esc(sig.description || '—') + '</dd></div>' +
        '</dl>' +
        '<div class="pt-sm border-t border-border-subtle">' +
          '<button type="button" id="rel-open-signalement-btn" class="w-full min-h-[44px] inline-flex items-center justify-center gap-xs px-md rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant">' +
            '<span class="material-symbols-outlined text-lg text-primary-blue" aria-hidden="true">description</span>' +
            '<span class="text-label-lg">Consulter le signalement</span>' +
            '<span class="material-symbols-outlined text-lg text-light-outline" aria-hidden="true">chevron_right</span>' +
          '</button>' +
        '</div>';
      var openBtn = $('rel-open-signalement-btn');
      if (openBtn) {
        openBtn.addEventListener('click', function () { navToDetail(sig.id, ctx); });
      }
    }

    function renderHistory() {
      var listEl = $('history-timeline');
      if (!listEl) return;
      var entries = [];
      var hist = currentDetail && Array.isArray(currentDetail.historique) ? currentDetail.historique : [];
      if (hist.length) {
        entries = hist.map(function (h) {
          return {
            title: (h.ancienStatut || '—') + ' → ' + (h.nouveauStatut || '—'),
            dt: fmtDateTime(h.dateModification),
            actor: h.nomUtilisateur || 'Suivi municipal',
            note: h.commentaire || 'Transition enregistrée'
          };
        });
      } else if (currentInt) {
        entries.push({
          title: 'PLANIFICATION → ' + currentInt.statut,
          dt: fmtDateTime(currentInt.dateProgrammation),
          actor: (ctx && ctx.displayName) || 'Agent responsable',
          note: currentInt.observation || ('Intervention ' + (currentInt.nomEquipe || '#' + currentInt.id))
        });
      }
      if (!entries.length) {
        listEl.innerHTML = '<li class="text-body-md text-light-on-surface-variant">Aucun événement enregistré pour le moment.</li>';
        return;
      }
      listEl.innerHTML = entries.map(function (ev, idx) {
        var dotCls = idx === entries.length - 1 ? 'bg-primary-blue' : 'bg-border-strong';
        return '<li class="relative space-y-xs">' +
          '<span class="absolute -left-[25px] top-1 w-3.5 h-3.5 rounded-full border-2 border-surface ' + dotCls + '"></span>' +
          '<div class="flex flex-wrap items-center justify-between gap-xs">' +
            '<span class="font-stat text-label-md text-primary-navy">' + esc(ev.title) + '</span>' +
            '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums">' + esc(ev.dt) + '</span>' +
          '</div>' +
          '<p class="text-caption text-light-on-surface-variant">' + esc(ev.actor) + '</p>' +
          '<p class="text-body-md text-light-on-surface">' + esc(ev.note) + '</p>' +
        '</li>';
      }).join('');
    }

    function render() {
      var sig = (currentDetail && currentDetail.signalement) ||
        serviceReports.find(function (r) { return r.id === currentSigId; }) ||
        serviceReports[0] || null;
      var srv = (currentDetail && currentDetail.service) || (agentStats && agentStats.service) || null;
      var serviceName = (srv && srv.nom) ? srv.nom : 'Service technique';
      var agentName = (ctx && ctx.displayName) ? ctx.displayName : 'Agent du service';
      var intCode = currentInt ? ('INT-' + currentInt.id) : 'Nouvelle intervention';

      if ($('prog-report')) {
        $('prog-report').value = sig ? (sig.reference + ' — ' + sig.titre) : 'Aucun signalement disponible';
      }
      if ($('dialog-programmer-desc') && sig) {
        $('dialog-programmer-desc').textContent = 'Associez l\'intervention au signalement ' + sig.reference + ' et définissez la date prévue.';
      }

      var headerSec = document.querySelector('section[aria-label="En-tête de l\'intervention"]');
      if (headerSec) {
        var codeChip = headerSec.querySelector('span.font-stat');
        if (codeChip) codeChip.textContent = intCode;
        var srvChip = headerSec.querySelector('.bg-light-primary-container span.text-label-md');
        if (srvChip) srvChip.textContent = 'Service : ' + serviceName;
        var titleEl = headerSec.querySelector('h2[data-design-text-token="page-title"]');
        if (titleEl) titleEl.textContent = currentInt ? ('Intervention ' + intCode) : 'Programmer une intervention';
        var subEl = headerSec.querySelector('p[data-design-text-token="body-md"]');
        if (subEl) subEl.textContent = sig ? (sig.titre + ' — ' + (sig.adresse || typeLabel(sig.typeProbleme))) : 'Sélectionnez un signalement affecté à votre service.';
      }

      var ovSec = document.querySelector('section[aria-labelledby="overview-heading"]');
      if (ovSec) {
        var perim = ovSec.querySelector('header span.text-caption');
        if (perim) perim.textContent = 'Périmètre ' + serviceName;
        var dds = ovSec.querySelectorAll('dl dd');
        if (dds[0]) dds[0].textContent = intCode;
        if (dds[5]) dds[5].textContent = agentName;
        if (dds[6]) dds[6].textContent = serviceName;
      }

      renderRelatedReport(sig);
      renderPhotos();
      renderHistory();

      if (!currentInt) {
        if ($('header-status-badge')) $('header-status-badge').innerHTML = '<span class="px-md py-xs rounded-full bg-light-surface-variant text-label-md">Aucune intervention active</span>';
        if ($('overview-status-cell')) $('overview-status-cell').innerHTML = '<span class="text-body-md text-light-on-surface-variant">Non programmée</span>';
        if ($('overview-planned-dt')) $('overview-planned-dt').textContent = '—';
        if ($('overview-actual-start')) $('overview-actual-start').textContent = 'Non démarrée';
        if ($('overview-actual-end')) $('overview-actual-end').textContent = 'Non terminée';
        if ($('schedule-planned-date')) $('schedule-planned-date').textContent = 'Non déterminée';
        if ($('schedule-planned-time')) $('schedule-planned-time').textContent = '—';
        if ($('schedule-actual-start')) $('schedule-actual-start').textContent = 'Non démarrée';
        if ($('schedule-actual-end')) $('schedule-actual-end').textContent = 'En attente';
        if ($('work-timestamps-summary')) $('work-timestamps-summary').textContent = 'Non démarrée — En attente';
        if ($('schedule-postponed-box')) $('schedule-postponed-box').hidden = true;
        if ($('work-description')) $('work-description').value = '';
        if ($('work-observations')) $('work-observations').value = '';
        if (actionsBar) {
          actionsBar.innerHTML = sig
            ? '<button type="button" id="live-btn-prog" class="min-h-[44px] px-lg rounded-DEFAULT bg-primary-blue text-light-on-primary text-button">Programmer une intervention</button>'
            : '';
          if ($('live-btn-prog')) $('live-btn-prog').addEventListener('click', function () { openDlg('dialog-programmer'); });
        }
        return;
      }

      var meta = intStatusMeta(currentInt.statut);
      if ($('header-status-badge')) $('header-status-badge').innerHTML = renderBadge(meta, false);
      if ($('overview-status-cell')) $('overview-status-cell').innerHTML = renderBadge(meta, false);
      if ($('overview-planned-dt')) $('overview-planned-dt').textContent = fmtDateTime(currentInt.dateProgrammation);
      if ($('overview-actual-start')) $('overview-actual-start').textContent = currentInt.dateDebut ? fmtDateTime(currentInt.dateDebut) : 'Non démarrée';
      if ($('overview-actual-end')) $('overview-actual-end').textContent = currentInt.dateFin ? fmtDateTime(currentInt.dateFin) : 'Non terminée';
      if ($('schedule-planned-date')) $('schedule-planned-date').textContent = fmtDate(currentInt.dateProgrammation);
      if ($('schedule-planned-time')) $('schedule-planned-time').textContent = (fmtDateTime(currentInt.dateProgrammation).split('•')[1] || '—').trim();
      if ($('schedule-actual-start')) $('schedule-actual-start').textContent = currentInt.dateDebut ? fmtDateTime(currentInt.dateDebut) : 'Non démarrée';
      if ($('schedule-actual-end')) $('schedule-actual-end').textContent = currentInt.dateFin ? fmtDateTime(currentInt.dateFin) : 'En attente';
      if ($('work-timestamps-summary')) {
        $('work-timestamps-summary').textContent =
          (currentInt.dateDebut ? fmtDateTime(currentInt.dateDebut) : 'Non démarrée') + ' — ' +
          (currentInt.dateFin ? fmtDateTime(currentInt.dateFin) : 'En cours');
      }
      if ($('schedule-postponed-box')) {
        if (currentInt.statut === 'REPORTEE' && currentInt.observation) {
          $('schedule-postponed-box').hidden = false;
          if ($('schedule-postponed-text')) $('schedule-postponed-text').textContent = currentInt.observation;
        } else {
          $('schedule-postponed-box').hidden = true;
        }
      }
      if ($('work-description')) $('work-description').value = currentInt.descriptionTravaux || '';
      if ($('work-observations')) $('work-observations').value = currentInt.observation || '';
      if ($('work-validation-alert')) $('work-validation-alert').hidden = true;

      if (actionsBar) {
        var btns = [];
        if (currentInt.statut === 'PLANIFIEE' || currentInt.statut === 'REPORTEE') {
          btns.push('<button type="button" id="live-act-start" class="min-h-[44px] px-lg rounded-DEFAULT bg-primary-blue text-light-on-primary text-button">Démarrer</button>');
          btns.push('<button type="button" id="live-act-postpone" class="min-h-[44px] px-lg rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-button">Reporter</button>');
          btns.push('<button type="button" id="live-act-cancel" class="min-h-[44px] px-lg rounded-DEFAULT border border-status-rejected-border text-status-rejected text-button">Annuler</button>');
        } else if (currentInt.statut === 'EN_COURS') {
          btns.push('<button type="button" id="live-act-finish" class="min-h-[44px] px-lg rounded-DEFAULT bg-status-resolved text-light-on-success text-button">Terminer</button>');
          btns.push('<button type="button" id="live-act-postpone" class="min-h-[44px] px-lg rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-button">Reporter</button>');
          btns.push('<button type="button" id="live-act-cancel" class="min-h-[44px] px-lg rounded-DEFAULT border border-status-rejected-border text-status-rejected text-button">Annuler</button>');
        }
        btns.push('<button type="button" id="live-btn-prog" class="min-h-[44px] px-lg rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-button">Nouvelle intervention</button>');
        actionsBar.innerHTML = btns.join(' ');
        if ($('live-act-start')) $('live-act-start').addEventListener('click', function () { openDlg('dialog-demarrer'); });
        if ($('live-act-postpone')) $('live-act-postpone').addEventListener('click', function () { openDlg('dialog-reporter'); });
        if ($('live-act-finish')) $('live-act-finish').addEventListener('click', function () {
          var desc = ($('work-description') && $('work-description').value || '').trim();
          var res = ($('work-result') && $('work-result').value || '').trim();
          var alertBox = $('work-validation-alert');
          var alertTxt = $('work-validation-alert-text');
          if (!desc || !res) {
            if (alertTxt) alertTxt.textContent = 'Renseignez la description des travaux effectués et sélectionnez un résultat avant de clôturer.';
            if (alertBox) alertBox.hidden = false;
            if (!desc && $('work-description')) $('work-description').focus();
            else if ($('work-result')) $('work-result').focus();
            return;
          }
          if (alertBox) alertBox.hidden = true;
          openDlg('dialog-terminer');
        });
        if ($('live-act-cancel')) $('live-act-cancel').addEventListener('click', function () { openDlg('dialog-annuler'); });
        if ($('live-btn-prog')) $('live-btn-prog').addEventListener('click', function () { openDlg('dialog-programmer'); });
      }
    }

    function load() {
      Promise.all([
        window.civitrack.call('interventions.service', {}),
        window.civitrack.call('signalements.service', {}),
        window.civitrack.call('agent.stats', {}).catch(function () { return null; })
      ]).then(function (arr) {
        var ints = Array.isArray(arr[0]) ? arr[0] : [];
        serviceReports = Array.isArray(arr[1]) ? arr[1] : [];
        agentStats = arr[2];
        currentInt = null;
        if (currentIntId) currentInt = ints.find(function (i) { return i.id === currentIntId; }) || null;
        if (!currentInt && currentSigId) currentInt = ints.find(function (i) { return i.idSignalement === currentSigId; }) || null;
        if (!currentInt && ints.length) currentInt = ints[0];
        if (currentInt) {
          currentIntId = currentInt.id;
          currentSigId = currentInt.idSignalement;
        } else if (!currentSigId && serviceReports.length) {
          currentSigId = serviceReports[0].id;
        }
        if (currentSigId) {
          return window.civitrack.call('signalements.detail', { idSignalement: currentSigId })
            .then(function (det) { currentDetail = det; })
            .catch(function () { currentDetail = null; })
            .then(render);
        }
        currentDetail = null;
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement intervention', true); });
    }

    if (postponeNoDate) {
      postponeNoDate.addEventListener('change', function () {
        if ($('postpone-date-fields')) $('postpone-date-fields').hidden = this.checked;
      });
    }
    if (openPhotoBtn) {
      openPhotoBtn.addEventListener('click', function () {
        if (!currentInt) {
          showToast('Programmez ou ouvrez d\'abord une intervention avant de joindre une photo.', true);
          return;
        }
        openDlg('dialog-add-photo');
      });
    }
    if (formPhoto) {
      formPhoto.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentInt) {
          showToast('Aucune intervention active sélectionnée.', true);
          return;
        }
        var fileEl = $('new-photo-file');
        var file = fileEl && fileEl.files && fileEl.files[0];
        if (!file) {
          showToast('Veuillez sélectionner un fichier image.', true);
          return;
        }
        var tp = $('new-photo-type') ? $('new-photo-type').value : 'after';
        var cap = ($('new-photo-caption') && $('new-photo-caption').value || '').trim();
        readImageFileAsBase64(file)
          .then(function (img) {
            return window.civitrack.call('piecesJointes.upload', {
              idSignalement: currentInt.idSignalement,
              idIntervention: currentInt.id,
              categoriePieceJointe: tp === 'before' ? 'AVANT_INTERVENTION' : 'APRES_INTERVENTION',
              nomFichier: img.nomFichier,
              contentType: img.contentType,
              base64Data: img.base64Data,
              description: cap || img.nomFichier
            });
          })
          .then(function () {
            formPhoto.reset();
            closeDlg('dialog-add-photo');
            showToast('Photo enregistrée sur le dossier.');
            load();
          })
          .catch(function (err) {
            showToast((err && err.message) || 'Erreur lors de l\'envoi de la photo', true);
          });
      });
    }

    if (formProg) {
      formProg.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var sigId = currentSigId || (serviceReports[0] && serviceReports[0].id);
        if (!sigId) {
          showToast('Aucun signalement affecté disponible pour la programmation.', true);
          return;
        }
        window.civitrack.call('interventions.programmer', {
          idSignalement: sigId,
          dateProgrammation: toIsoDateTime($('prog-date') ? $('prog-date').value : '', $('prog-time') ? $('prog-time').value : ''),
          dureeEstimee: Number(($('prog-duree') && $('prog-duree').value) || 60),
          nomEquipe: ($('prog-equipe') && $('prog-equipe').value.trim()) || 'Équipe d\'intervention',
          observation: ($('prog-observation') && $('prog-observation').value.trim()) || ''
        }).then(function (created) {
          currentIntId = created.id;
          currentSigId = created.idSignalement;
          closeDlg('dialog-programmer');
          showToast('Intervention programmée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur programmation', true); });
      });
    }
    if (formStart) {
      formStart.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentInt) return;
        window.civitrack.call('interventions.action', {
          idSignalement: currentInt.idSignalement,
          idIntervention: currentInt.id,
          action: 'DEMARRER'
        }).then(function () {
          closeDlg('dialog-demarrer');
          showToast('Intervention démarrée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur démarrage', true); });
      });
    }
    if (formPostpone) {
      formPostpone.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentInt) return;
        var noDate = postponeNoDate && postponeNoDate.checked;
        window.civitrack.call('interventions.action', {
          idSignalement: currentInt.idSignalement,
          idIntervention: currentInt.id,
          action: 'REPORTER',
          nouvelleDate: noDate ? null : toIsoDateTime($('postpone-date') ? $('postpone-date').value : '', $('postpone-time') ? $('postpone-time').value : ''),
          motif: ($('postpone-reason') && $('postpone-reason').value.trim()) || 'Report demandé'
        }).then(function () {
          closeDlg('dialog-reporter');
          showToast('Intervention reportée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur report', true); });
      });
    }
    if (formEnd) {
      formEnd.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentInt) return;
        var desc = ($('work-description') && $('work-description').value || '').trim();
        var res = ($('work-result') && $('work-result').value || '').trim();
        if (!desc || !res) {
          closeDlg('dialog-terminer');
          if ($('work-validation-alert-text')) $('work-validation-alert-text').textContent = 'Renseignez la description des travaux effectués et sélectionnez un résultat avant de terminer.';
          if ($('work-validation-alert')) $('work-validation-alert').hidden = false;
          return;
        }
        window.civitrack.call('interventions.action', {
          idSignalement: currentInt.idSignalement,
          idIntervention: currentInt.id,
          action: 'TERMINER',
          descriptionTravaux: desc + ' (' + res + ')',
          observation: ($('work-observations') && $('work-observations').value || '').trim()
        }).then(function () {
          closeDlg('dialog-terminer');
          showToast('Intervention terminée (en attente de décision de résolution par l\'administrateur).');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur clôture', true); });
      });
    }
    if (formCancel) {
      formCancel.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!currentInt) return;
        window.civitrack.call('interventions.action', {
          idSignalement: currentInt.idSignalement,
          idIntervention: currentInt.id,
          action: 'ANNULER',
          motif: ($('cancel-reason') && $('cancel-reason').value || '').trim(),
          travauxPartiels: ($('work-description') && $('work-description').value || '').trim() || null
        }).then(function () {
          closeDlg('dialog-annuler');
          showToast('Intervention annulée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur annulation', true); });
      });
    }
    if (workForm) {
      workForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var desc = ($('work-description') && $('work-description').value || '').trim();
        var res = ($('work-result') && $('work-result').value || '').trim();
        if (!desc || !res) {
          if ($('work-validation-alert-text')) $('work-validation-alert-text').textContent = 'Veuillez saisir la description des travaux effectués et sélectionner un résultat.';
          if ($('work-validation-alert')) $('work-validation-alert').hidden = false;
          return;
        }
        if ($('work-validation-alert')) $('work-validation-alert').hidden = true;
        if ($('work-saved-badge')) {
          $('work-saved-badge').textContent = 'Notes prêtes pour clôture';
          $('work-saved-badge').className = 'px-sm py-xs rounded-full bg-status-resolved-bg border border-status-resolved-border text-caption text-status-resolved';
        }
        showToast('Notes prêtes — cliquez sur Terminer l\'intervention pour enregistrer définitivement.');
      });
    }
    load();
  };

  /* --- AGENT: SERVICE STATS --- */
  HANDLERS.civitrack_statistiques_du_service_agent = function () {
    var periodEl = cloneClean($('stats-period'));
    var catEl = cloneClean($('stats-category'));
    var resetBtn = cloneClean($('stats-reset-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-btn'));
    var allReports = [];
    var allInts = [];
    var serviceName = '';

    if (catEl) {
      catEl.innerHTML = '<option value="all">Toutes les catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
    }

    function periodCutoff(code) {
      var days = code === '3m' ? 90 : code === '6m' ? 180 : code === '12m' ? 365 : 30;
      return Date.now() - days * 86400000;
    }

    function isDelayed(i) {
      return i && i.dateProgrammation && i.dateDebut && new Date(i.dateDebut).getTime() > new Date(i.dateProgrammation).getTime();
    }

    function render() {
      var periodVal = periodEl ? periodEl.value : '12m';
      var catVal = catEl ? catEl.value : 'all';
      var cutoff = periodCutoff(periodVal);
      var reportMap = {};
      allReports.forEach(function (r) { reportMap[r.id] = r; });

      var reports = allReports.filter(function (r) {
        var t = r.dateCreation ? new Date(r.dateCreation).getTime() : Date.now();
        if (!isNaN(t) && t < cutoff) return false;
        if (catVal && catVal !== 'all' && r.typeProbleme !== catVal) return false;
        return true;
      });
      var ints = allInts.filter(function (i) {
        var dStr = i.dateProgrammation || i.dateDebut || i.dateFin;
        var t = dStr ? new Date(dStr).getTime() : Date.now();
        if (!isNaN(t) && t < cutoff) return false;
        if (catVal && catVal !== 'all') {
          var rep = reportMap[i.idSignalement];
          if (!rep || rep.typeProbleme !== catVal) return false;
        }
        return true;
      });

      var isEmpty = reports.length === 0 && ints.length === 0;
      if ($('stats-content-wrap')) $('stats-content-wrap').hidden = isEmpty;
      if ($('stats-empty-state')) $('stats-empty-state').hidden = !isEmpty;

      var resolvedCount = reports.filter(function (r) { return r.statut === 'RESOLU'; }).length;
      var completedCount = ints.filter(function (i) { return i.statut === 'TERMINEE'; }).length;
      var delayedList = ints.filter(isDelayed);

      if ($('kpi-total-reports')) $('kpi-total-reports').textContent = String(reports.length);
      if ($('kpi-resolved-reports')) $('kpi-resolved-reports').textContent = String(resolvedCount);
      if ($('kpi-status-context')) $('kpi-status-context').textContent = 'Résolus (RESOLU) sur ' + reports.length;
      if ($('kpi-total-interventions')) $('kpi-total-interventions').textContent = String(ints.length);
      if ($('kpi-completed-interventions')) $('kpi-completed-interventions').textContent = String(completedCount);
      if ($('kpi-delayed-interventions')) $('kpi-delayed-interventions').textContent = String(delayedList.length);
      if ($('detail-completed-count')) $('detail-completed-count').textContent = String(completedCount);
      if ($('detail-delayed-count')) $('detail-delayed-count').textContent = String(delayedList.length);
      if ($('chart-reports-total')) $('chart-reports-total').textContent = 'Total : ' + reports.length;
      if ($('chart-interventions-total')) $('chart-interventions-total').textContent = 'Total : ' + ints.length;

      if ($('stats-scope-summary')) {
        var pLbl = periodEl && periodEl.selectedOptions && periodEl.selectedOptions[0] ? periodEl.selectedOptions[0].textContent : periodVal;
        var cLbl = catVal === 'all' ? 'Toutes les catégories' : typeLabel(catVal);
        $('stats-scope-summary').textContent = 'Périmètre : ' + (serviceName || 'Votre service') + ' • ' + pLbl + ' • ' + cLbl;
      }

      if ($('chart-reports-bars')) {
        var rKeys = ['AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU', 'REJETE'];
        $('chart-reports-bars').innerHTML = rKeys.map(function (k) {
          var cnt = reports.filter(function (r) { return r.statut === k; }).length;
          var pct = reports.length ? Math.round((cnt / reports.length) * 100) : 0;
          return '<div class="space-y-xs"><div class="flex justify-between text-caption"><span>' + esc(statusMeta(k).shortLabel) + '</span><span class="font-stat">' + cnt + ' (' + pct + '%)</span></div><div class="h-2 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full bg-primary-blue" style="width:' + pct + '%"></div></div></div>';
        }).join('');
      }
      if ($('chart-interventions-bars')) {
        var iKeys = ['PLANIFIEE', 'REPORTEE', 'EN_COURS', 'TERMINEE', 'ANNULEE'];
        $('chart-interventions-bars').innerHTML = iKeys.map(function (k) {
          var cnt = ints.filter(function (i) { return i.statut === k; }).length;
          var pct = ints.length ? Math.round((cnt / ints.length) * 100) : 0;
          return '<div class="space-y-xs"><div class="flex justify-between text-caption"><span>' + esc(intStatusMeta(k).label) + '</span><span class="font-stat">' + cnt + ' (' + pct + '%)</span></div><div class="h-2 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full bg-secondary-teal" style="width:' + pct + '%"></div></div></div>';
        }).join('');
      }

      var trendsGrid = $('chart-trends-grid');
      if (trendsGrid) {
        var buckets = {};
        reports.forEach(function (r) {
          var key = (r.dateCreation || '').slice(0, 7) || 'N/A';
          if (!buckets[key]) buckets[key] = { rep: 0, intv: 0 };
          buckets[key].rep += 1;
        });
        ints.forEach(function (i) {
          var key = ((i.dateProgrammation || i.dateDebut || '')).slice(0, 7) || 'N/A';
          if (!buckets[key]) buckets[key] = { rep: 0, intv: 0 };
          buckets[key].intv += 1;
        });
        var keys = Object.keys(buckets).sort().slice(-6);
        if (!keys.length) {
          trendsGrid.className = 'py-md text-caption text-light-on-surface-variant';
          trendsGrid.innerHTML = 'Aucune donnée mensuelle sur cette période.';
        } else {
          var maxVal = Math.max.apply(null, keys.map(function (k) { return Math.max(buckets[k].rep, buckets[k].intv, 1); }));
          trendsGrid.className = 'grid grid-cols-' + Math.min(keys.length, 6) + ' gap-md items-end min-h-[200px] pt-lg pb-sm border-b border-border-subtle';
          trendsGrid.innerHTML = keys.map(function (k) {
            var b = buckets[k];
            var hRep = Math.max(8, Math.round((b.rep / maxVal) * 140));
            var hInt = Math.max(8, Math.round((b.intv / maxVal) * 140));
            return '<div role="listitem" class="flex flex-col items-center gap-xs">' +
              '<div class="flex items-end gap-xs h-36">' +
                '<div class="w-5 rounded-t-sm bg-primary-blue" style="height:' + hRep + 'px" title="Signalements : ' + b.rep + '"></div>' +
                '<div class="w-5 rounded-t-sm bg-secondary-teal" style="height:' + hInt + 'px" title="Interventions : ' + b.intv + '"></div>' +
              '</div>' +
              '<span class="font-stat text-caption text-primary-navy">' + esc(k) + '</span>' +
              '<span class="font-stat text-caption text-light-outline">' + b.rep + ' / ' + b.intv + '</span>' +
            '</div>';
          }).join('');
        }
        if ($('chart-trends-summary')) {
          $('chart-trends-summary').textContent = reports.length + ' signalement(s) et ' + ints.length + ' intervention(s) recensés sur la période.';
        }
      }

      var rows = ints.slice(0, 12);
      if ($('delays-table-body')) {
        $('delays-table-body').innerHTML = rows.length ? rows.map(function (i) {
          var rep = reportMap[i.idSignalement];
          var delayed = isDelayed(i);
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy">INT-' + i.id + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(rep ? typeLabel(rep.typeProbleme) : '—') + '</td>' +
            '<td class="px-lg py-md font-stat text-caption">' + esc(fmtDateTime(i.dateProgrammation)) + '</td>' +
            '<td class="px-lg py-md font-stat text-caption">' + esc(i.dateDebut ? fmtDateTime(i.dateDebut) : '—') + '</td>' +
            '<td class="px-lg py-md">' + renderBadge(intStatusMeta(i.statut), true) + '</td>' +
            '<td class="px-lg py-md text-caption ' + (delayed ? 'text-status-in-progress font-medium' : 'text-status-resolved') + '">' + (delayed ? 'Démarrage après horaire planifié' : 'Conforme au planning') + '</td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="6" class="px-lg py-lg text-center text-caption text-light-on-surface-variant">Aucune intervention enregistrée sur cette période.</td></tr>';
      }
      if ($('delays-mobile-cards')) {
        $('delays-mobile-cards').innerHTML = rows.length ? rows.map(function (i) {
          var rep = reportMap[i.idSignalement];
          var delayed = isDelayed(i);
          return '<div class="p-lg space-y-xs"><div class="flex justify-between items-center"><span class="font-stat text-label-md text-primary-navy">INT-' + i.id + '</span>' + renderBadge(intStatusMeta(i.statut), true) + '</div><p class="text-caption text-light-on-surface-variant">' + esc(rep ? typeLabel(rep.typeProbleme) : 'Intervention') + ' • Planifié : ' + esc(fmtDateTime(i.dateProgrammation)) + '</p><p class="text-caption ' + (delayed ? 'text-status-in-progress' : 'text-status-resolved') + '">' + (delayed ? 'Démarrage retardé' : 'Conforme') + '</p></div>';
        }).join('') : '<p class="p-lg text-center text-caption text-light-on-surface-variant">Aucune intervention sur cette période.</p>';
      }
    }

    if (periodEl) { periodEl.value = '12m'; periodEl.addEventListener('change', render); }
    if (catEl) catEl.addEventListener('change', render);
    function resetFilters() {
      if (periodEl) periodEl.value = '12m';
      if (catEl) catEl.value = 'all';
      render();
    }
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    Promise.all([
      window.civitrack.call('agent.stats', {}),
      window.civitrack.call('signalements.service', {}),
      window.civitrack.call('interventions.service', {}),
      window.civitrack.call('auth.me', {}).catch(function () { return null; })
    ]).then(function (arr) {
      allReports = Array.isArray(arr[1]) ? arr[1] : [];
      allInts = Array.isArray(arr[2]) ? arr[2] : [];
      serviceName = (arr[3] && arr[3].serviceNom) || (arr[0] && arr[0].service && arr[0].service.nom) || '';
      if (serviceName && $('agent-service-badge')) $('agent-service-badge').textContent = 'Service : ' + serviceName;
      render();
    }).catch(function (err) { showToast(err.message || 'Erreur chargement statistiques service', true); });
  };

  /* --- ADMIN: DASHBOARD D1 --- */
  HANDLERS.civitrack_tableau_de_bord_administrateur_d1 = function () {
    var periodEl = cloneClean($('filter-period'));
    var catEl = cloneClean($('filter-category'));
    var zoneEl = cloneClean($('filter-zone'));
    var srvEl = cloneClean($('filter-service'));
    var resetBtn = cloneClean($('reset-filters-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-btn'));
    var allReports = [];
    var allContests = [];

    if (catEl) {
      catEl.innerHTML = '<option value="all">Toutes les catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
    }

    function periodCutoff(code) {
      var days = code === '7d' ? 7 : code === '30d' ? 30 : code === '3m' ? 90 : 365;
      return Date.now() - days * 86400000;
    }

    function render() {
      var pVal = periodEl ? periodEl.value : '12m';
      var cVal = catEl ? catEl.value : 'all';
      var zVal = zoneEl ? zoneEl.value : 'all';
      var sVal = srvEl ? srvEl.value : 'all';
      var cutoff = periodCutoff(pVal);

      var reports = allReports.filter(function (r) {
        var t = r.dateCreation ? new Date(r.dateCreation).getTime() : Date.now();
        if (!isNaN(t) && t < cutoff) return false;
        if (cVal && cVal !== 'all' && r.typeProbleme !== cVal) return false;
        if (zVal && zVal !== 'all' && String(r.idZone || '') !== String(zVal) && r.zoneNom !== zVal) return false;
        if (sVal && sVal !== 'all' && String(r.idService || '') !== String(sVal) && r.serviceNom !== sVal) return false;
        return true;
      });
      var repIds = {};
      reports.forEach(function (r) { repIds[r.id] = true; });
      var openContests = allContests.filter(function (c) {
        return c.statutContestation === 'EN_ATTENTE' && (reports.length === allReports.length || repIds[c.idSignalement]);
      });

      var empty = reports.length === 0;
      if ($('dashboard-content-wrap')) $('dashboard-content-wrap').hidden = empty;
      if ($('dashboard-empty-state')) $('dashboard-empty-state').hidden = !empty;

      if ($('kpi-total-reports')) $('kpi-total-reports').textContent = String(reports.length);
      if ($('kpi-pending-validation')) $('kpi-pending-validation').textContent = String(reports.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; }).length);
      if ($('kpi-active-interventions')) $('kpi-active-interventions').textContent = String(reports.filter(function (r) { return r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION'; }).length);
      if ($('kpi-resolved-reports')) $('kpi-resolved-reports').textContent = String(reports.filter(function (r) { return r.statut === 'RESOLU'; }).length);
      if ($('kpi-contestations')) $('kpi-contestations').textContent = String(openContests.length);
      if ($('status-distribution-total')) $('status-distribution-total').textContent = 'Total : ' + reports.length;

      if ($('filter-summary-label')) {
        var pLbl = periodEl && periodEl.selectedOptions && periodEl.selectedOptions[0] ? periodEl.selectedOptions[0].textContent : pVal;
        var cLbl = cVal === 'all' ? 'Toutes catégories' : typeLabel(cVal);
        var zLbl = (zoneEl && zoneEl.selectedOptions && zoneEl.selectedOptions[0] ? zoneEl.selectedOptions[0].textContent : 'Toutes zones');
        var sLbl = (srvEl && srvEl.selectedOptions && srvEl.selectedOptions[0] ? srvEl.selectedOptions[0].textContent : 'Tous services');
        $('filter-summary-label').textContent = pLbl + ' • ' + cLbl + ' • ' + zLbl + ' • ' + sLbl;
      }

      if ($('overview-chart-grid')) {
        var buckets = {};
        reports.forEach(function (r) {
          var key = (r.dateCreation || '').slice(0, 7) || 'N/A';
          if (!buckets[key]) buckets[key] = { sub: 0, res: 0 };
          buckets[key].sub += 1;
          if (r.statut === 'RESOLU') buckets[key].res += 1;
        });
        var keys = Object.keys(buckets).sort().slice(-6);
        if (!keys.length) {
          $('overview-chart-grid').innerHTML = '<p class="text-caption text-light-on-surface-variant">Aucune donnée sur cette période.</p>';
        } else {
          var maxVal = Math.max.apply(null, keys.map(function (k) { return Math.max(buckets[k].sub, buckets[k].res, 1); }));
          $('overview-chart-grid').className = 'grid grid-cols-' + Math.min(keys.length, 6) + ' gap-md items-end min-h-[200px] pt-lg pb-sm border-b border-border-subtle';
          $('overview-chart-grid').innerHTML = keys.map(function (k) {
            var b = buckets[k];
            var hSub = Math.max(8, Math.round((b.sub / maxVal) * 140));
            var hRes = Math.max(8, Math.round((b.res / maxVal) * 140));
            return '<div role="listitem" class="flex flex-col items-center gap-xs">' +
              '<div class="flex items-end gap-xs h-36">' +
                '<div class="w-5 rounded-t-sm bg-primary-blue" style="height:' + hSub + 'px" title="Soumis : ' + b.sub + '"></div>' +
                '<div class="w-5 rounded-t-sm bg-secondary-teal" style="height:' + hRes + 'px" title="Résolus : ' + b.res + '"></div>' +
              '</div>' +
              '<span class="font-stat text-caption text-primary-navy">' + esc(k) + '</span>' +
              '<span class="font-stat text-caption text-light-outline">' + b.sub + ' / ' + b.res + '</span>' +
            '</div>';
          }).join('');
        }
        if ($('overview-chart-summary')) {
          $('overview-chart-summary').textContent = reports.length + ' signalement(s) soumis dont ' + reports.filter(function (r) { return r.statut === 'RESOLU'; }).length + ' résolu(s).';
        }
      }

      if ($('status-distribution-bars')) {
        $('status-distribution-bars').innerHTML = Object.keys(STATUS_MAP).map(function (k) {
          var cnt = reports.filter(function (r) { return r.statut === k; }).length;
          var pct = reports.length ? Math.round((cnt / reports.length) * 100) : 0;
          return '<div class="space-y-xs"><div class="flex justify-between text-caption"><span>' + esc(STATUS_MAP[k].shortLabel) + '</span><span class="font-stat">' + cnt + ' (' + pct + '%)</span></div><div class="h-2 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full bg-primary-blue" style="width:' + pct + '%"></div></div></div>';
        }).join('');
      }

      if ($('recent-activity-list')) {
        $('recent-activity-list').innerHTML = reports.slice(0, 6).map(function (r) {
          return '<li class="pb-md flex items-center justify-between gap-md border-b border-border-subtle last:border-0">' +
            '<div class="min-w-0"><p class="text-label-md text-primary-navy truncate">' + esc(r.reference + ' — ' + r.titre) + '</p><p class="text-caption text-light-on-surface-variant">' + esc(typeLabel(r.typeProbleme)) + ' • ' + esc(fmtDateTime(r.dateCreation)) + '</p></div>' +
            renderBadge(statusMeta(r.statut), true) +
          '</li>';
        }).join('');
      }
    }

    [periodEl, catEl, zoneEl, srvEl].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (periodEl) periodEl.value = '12m';
    function resetFilters() {
      if (periodEl) periodEl.value = '12m';
      if (catEl) catEl.value = 'all';
      if (zoneEl) zoneEl.value = 'all';
      if (srvEl) srvEl.value = 'all';
      render();
    }
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    Promise.all([
      window.civitrack.call('admin.stats', {}),
      window.civitrack.call('signalements.admin', {}),
      window.civitrack.call('contestations.admin', {}),
      window.civitrack.call('zones.list', {}).catch(function () { return []; }),
      window.civitrack.call('services.list', {}).catch(function () { return []; })
    ]).then(function (arr) {
      allReports = Array.isArray(arr[1]) ? arr[1] : [];
      allContests = Array.isArray(arr[2]) ? arr[2] : [];
      var zones = Array.isArray(arr[3]) ? arr[3] : [];
      var services = Array.isArray(arr[4]) ? arr[4] : [];
      if (zoneEl && zones.length) {
        zoneEl.innerHTML = '<option value="all">Toutes les zones</option>' + zones.map(function (z) {
          return '<option value="' + z.id + '">' + esc(z.nom) + '</option>';
        }).join('');
      }
      if (srvEl && services.length) {
        srvEl.innerHTML = '<option value="all">Tous les services</option>' + services.map(function (s) {
          return '<option value="' + s.id + '">' + esc(s.nom) + '</option>';
        }).join('');
      }
      render();
    }).catch(function (err) { showToast(err.message || 'Erreur chargement tableau de bord admin', true); });
  };

  /* --- ADMIN: ALL REPORTS & VALIDATION D2 --- */
  HANDLERS.civitrack_tous_les_signalements_d2 = function (ctx) {
    var searchEl = cloneClean($('all-search'));
    var sortEl = cloneClean($('all-sort'));
    var statusEl = cloneClean($('f-status'));
    var prioEl = cloneClean($('f-priority'));
    var catEl = cloneClean($('f-category'));
    var zoneEl = cloneClean($('f-zone'));
    var srvEl = cloneClean($('f-service'));
    var dateEl = cloneClean($('f-date'));
    var resetEl = cloneClean($('all-reset-btn'));
    var emptyResetEl = cloneClean($('all-empty-reset-btn'));
    var prevBtn = cloneClean($('all-prev-btn'));
    var nextBtn = cloneClean($('all-next-btn'));

    var tabAll = cloneClean($('tab-all-reports'));
    var tabVal = cloneClean($('tab-validation-queue'));
    var panelAll = $('panel-all-reports');
    var panelVal = $('panel-validation-queue');
    var viewToggleGroup = $('view-toggle-group');
    var viewTableBtn = cloneClean($('view-table-btn'));
    var viewMapBtn = cloneClean($('view-map-btn'));
    var tableContainer = $('table-view-container');
    var mapContainer = $('map-view-container');

    var tbody = $('all-table-body');
    var mobileEl = $('all-mobile-cards');
    var emptyEl = $('all-empty-state');
    var valCards = $('validation-cards-list');
    var valEmpty = $('validation-empty-state');
    var mobileFilterBadge = $('mobile-filter-badge');

    var formVal = cloneClean($('form-validate'));
    var formRej = cloneClean($('form-reject'));
    var formDup = cloneClean($('form-duplicate'));

    var PAGE_SIZE = 6;
    var currentPage = 1;
    var viewMode = 'table';
    var selectedMapId = null;
    var reports = [];
    var zonesById = {};
    var servicesList = [];
    var activeTargetId = null;

    var PRIO_RANK = { CRITIQUE: 4, ELEVEE: 3, MOYENNE: 2, FAIBLE: 1 };

    function switchTab(tab) {
      var isAll = tab !== 'validation';
      if (tabAll) {
        tabAll.setAttribute('aria-selected', String(isAll));
        tabAll.className = 'min-h-[44px] px-sm sm:px-lg py-sm border-b-2 inline-flex items-center gap-xs whitespace-nowrap ' +
          (isAll ? 'border-primary-blue text-primary-navy' : 'border-transparent text-light-on-surface-variant hover:text-primary-navy');
      }
      if (tabVal) {
        tabVal.setAttribute('aria-selected', String(!isAll));
        tabVal.className = 'min-h-[44px] px-sm sm:px-lg py-sm border-b-2 inline-flex items-center gap-xs whitespace-nowrap ' +
          (!isAll ? 'border-primary-blue text-primary-navy' : 'border-transparent text-light-on-surface-variant hover:text-primary-navy');
      }
      if (panelAll) panelAll.hidden = !isAll;
      if (panelVal) panelVal.hidden = isAll;
      if (viewToggleGroup) viewToggleGroup.hidden = !isAll;
    }

    function setViewMode(mode) {
      viewMode = mode === 'map' ? 'map' : 'table';
      if (viewTableBtn) {
        viewTableBtn.setAttribute('aria-pressed', String(viewMode === 'table'));
        viewTableBtn.className = 'min-h-[36px] px-md rounded-sm inline-flex items-center gap-xs ' +
          (viewMode === 'table' ? 'bg-primary-navy text-light-on-primary' : 'text-light-on-surface-variant hover:text-primary-navy');
      }
      if (viewMapBtn) {
        viewMapBtn.setAttribute('aria-pressed', String(viewMode === 'map'));
        viewMapBtn.className = 'min-h-[36px] px-md rounded-sm inline-flex items-center gap-xs ' +
          (viewMode === 'map' ? 'bg-primary-navy text-light-on-primary' : 'text-light-on-surface-variant hover:text-primary-navy');
      }
      if (tableContainer) tableContainer.hidden = viewMode !== 'table';
      if (mapContainer) mapContainer.hidden = viewMode !== 'map';
    }

    if (tabAll) tabAll.addEventListener('click', function () { switchTab('all'); });
    if (tabVal) tabVal.addEventListener('click', function () { switchTab('validation'); });
    if (viewTableBtn) viewTableBtn.addEventListener('click', function () { setViewMode('table'); });
    if (viewMapBtn) viewMapBtn.addEventListener('click', function () { setViewMode('map'); });
    if (ctx && ctx.navigationParams && ctx.navigationParams.tab === 'validation') {
      switchTab('validation');
    }

    if (catEl) {
      catEl.innerHTML = '<option value="">Toutes catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
        return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
      }).join('');
    }
    if (statusEl) {
      statusEl.innerHTML = '<option value="">Tous statuts</option>' + Object.keys(STATUS_MAP).map(function (k) {
        return '<option value="' + k + '">' + esc(STATUS_MAP[k].shortLabel) + '</option>';
      }).join('');
    }
    if (prioEl) {
      prioEl.innerHTML = '<option value="">Toutes priorités</option>' +
        Object.keys(PRIO_LABELS).map(function (k) { return '<option value="' + k + '">' + esc(PRIO_LABELS[k]) + '</option>'; }).join('') +
        '<option value="None">Non définie (—)</option>';
    }

    function assignedServiceLabel(r) {
      if (r.serviceNom) return r.serviceNom;
      if (r.idService) {
        var found = servicesList.find(function (s) { return s.id === r.idService; });
        if (found) return found.nom;
      }
      if (r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' || r.statut === 'INTERVENTION_PROGRAMMEE' ||
          r.statut === 'EN_COURS_INTERVENTION' || r.statut === 'RESOLU') {
        return 'Service affecté';
      }
      return 'Non affecté';
    }

    function bindRowActions() {
      document.querySelectorAll('[data-adm-val]').forEach(function (b) {
        b.addEventListener('click', function () { activeTargetId = Number(this.getAttribute('data-adm-val')); openDlg('dialog-validate'); });
      });
      document.querySelectorAll('[data-adm-rej]').forEach(function (b) {
        b.addEventListener('click', function () { activeTargetId = Number(this.getAttribute('data-adm-rej')); openDlg('dialog-reject'); });
      });
      document.querySelectorAll('[data-adm-dup]').forEach(function (b) {
        b.addEventListener('click', function () { activeTargetId = Number(this.getAttribute('data-adm-dup')); openDlg('dialog-duplicate'); });
      });
      document.querySelectorAll('[data-adm-res]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-adm-res'));
          window.civitrack.call('admin.resoudre', { idSignalement: id, commentaire: 'Résolution confirmée par l\'administrateur' })
            .then(function () { showToast('Signalement marqué RÉSOLU.'); load(); })
            .catch(function (err) { showToast(err.message || 'Impossible de résoudre', true); });
        });
      });
      document.querySelectorAll('[data-adm-det]').forEach(function (b) {
        b.addEventListener('click', function () {
          window.civitrack.navigate('/public/reports/detail', { idSignalement: Number(this.getAttribute('data-adm-det')) });
        });
      });
    }

    function renderMap(filtered) {
      var markersLayer = $('map-markers-layer');
      var selectedCard = $('map-selected-card');
      if (!markersLayer || !selectedCard) return;
      markersLayer.innerHTML = '';
      if (!filtered.length) {
        selectedCard.innerHTML = '<p class="text-body-md text-light-on-surface-variant">Aucun signalement trouvé.</p>';
        return;
      }
      var lats = filtered.map(function (i) { return Number(i.latitude) || 36.8; });
      var lngs = filtered.map(function (i) { return Number(i.longitude) || 10.18; });
      var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
      var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
      var latSpan = Math.max(0.01, maxLat - minLat);
      var lngSpan = Math.max(0.01, maxLng - minLng);

      var sel = filtered.find(function (r) { return r.id === selectedMapId; }) || filtered[0];
      selectedMapId = sel.id;

      filtered.forEach(function (r, idx) {
        var x = maxLng === minLng ? (18 + (idx * 17) % 64) : (12 + ((r.longitude - minLng) / lngSpan) * 76);
        var y = maxLat === minLat ? (20 + (idx * 19) % 60) : (14 + (1 - (r.latitude - minLat) / latSpan) * 72);
        var isSelected = r.id === selectedMapId;
        var meta = statusMeta(r.statut);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.style.left = Math.max(8, Math.min(92, x)).toFixed(1) + '%';
        btn.style.top = Math.max(10, Math.min(88, y)).toFixed(1) + '%';
        btn.className = 'absolute -translate-x-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full';
        btn.innerHTML = '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full border shadow-sm ' +
          (isSelected ? 'bg-primary-navy text-light-on-primary border-primary-navy ring-2 ring-primary-blue' : meta.cls) + '">' +
          '<span class="material-symbols-outlined text-sm" aria-hidden="true">' + esc(meta.icon) + '</span>' +
          '<span class="font-stat text-caption">' + esc((r.reference || '').slice(-4)) + '</span>' +
        '</span>';
        btn.addEventListener('click', function () {
          selectedMapId = r.id;
          renderMap(filtered);
        });
        markersLayer.appendChild(btn);
      });

      var z = zonesById[sel.idZone];
      selectedCard.innerHTML =
        '<div class="flex items-center justify-between gap-xs"><span class="font-stat text-label-md text-primary-navy tabular-nums">' + esc(sel.reference) + '</span><span class="font-stat text-caption text-light-on-surface-variant">' + esc(fmtDate(sel.dateCreation)) + '</span></div>' +
        '<h4 class="text-card-title text-primary-navy">' + esc(sel.titre) + '</h4>' +
        '<p class="text-body-md text-light-on-surface-variant">' + esc(sel.adresse || (z ? z.nom : 'Localisation GPS')) + '</p>' +
        '<div class="text-caption text-light-on-surface-variant space-y-xs"><p>Catégorie : <strong class="text-primary-navy">' + esc(typeLabel(sel.typeProbleme)) + '</strong></p><p>Zone : <strong class="text-primary-navy">' + esc(z ? z.nom : ('Zone #' + sel.idZone)) + '</strong></p><p>Service : <strong class="text-primary-navy">' + esc(assignedServiceLabel(sel)) + '</strong></p></div>' +
        '<div class="flex flex-wrap items-center gap-xs">' + renderBadge(statusMeta(sel.statut), true) + '</div>' +
        '<button type="button" data-adm-det="' + sel.id + '" class="w-full min-h-[44px] inline-flex items-center justify-center gap-xs px-md rounded-DEFAULT bg-primary-blue text-light-on-primary hover:bg-primary-hover text-label-lg">Ouvrir les détails</button>';
    }

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var st = statusEl ? statusEl.value : '';
      var pr = prioEl ? prioEl.value : '';
      var cat = catEl ? catEl.value : '';
      var zn = zoneEl ? zoneEl.value : '';
      var srv = srvEl ? srvEl.value : '';
      var dt = dateEl ? dateEl.value : '';

      var activeCount = (q ? 1 : 0) + (st ? 1 : 0) + (pr ? 1 : 0) + (cat ? 1 : 0) + (zn ? 1 : 0) + (srv ? 1 : 0) + (dt ? 1 : 0);
      if (mobileFilterBadge) {
        mobileFilterBadge.hidden = activeCount === 0;
        mobileFilterBadge.textContent = String(activeCount);
      }

      var pending = reports.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; });
      if ($('header-total-badge')) $('header-total-badge').textContent = reports.length + ' signalements';
      if ($('header-pending-badge')) $('header-pending-badge').textContent = pending.length + ' en attente';
      if ($('tab-all-count')) $('tab-all-count').textContent = String(reports.length);
      if ($('tab-pending-count')) $('tab-pending-count').textContent = String(pending.length);

      var list = reports.filter(function (r) {
        if (q && ((r.reference || '') + ' ' + (r.titre || '') + ' ' + (r.adresse || '')).toLowerCase().indexOf(q) < 0) return false;
        if (st && r.statut !== st) return false;
        if (pr === 'None' && (r.priorite || r.prioriteSuggeree)) return false;
        if (pr && pr !== 'None' && (r.priorite || r.prioriteSuggeree) !== pr) return false;
        if (cat && r.typeProbleme !== cat) return false;
        if (zn && String(r.idZone) !== String(zn)) return false;
        if (srv === 'Unassigned' && assignedServiceLabel(r) !== 'Non affecté') return false;
        if (srv && srv !== 'Unassigned') {
          var sObj = servicesList.find(function (s) { return String(s.id) === String(srv); });
          var matchSrv = String(r.idService || '') === String(srv) || (sObj && r.serviceNom === sObj.nom);
          if (!matchSrv) return false;
        }
        if (dt && !matchesDateFilter(r.dateCreation, dt)) return false;
        return true;
      });

      var sortBy = sortEl ? sortEl.value : 'date-desc';
      list.sort(function (a, b) {
        if (sortBy === 'date-desc') {
          var da = parseDate(a.dateCreation), db = parseDate(b.dateCreation);
          return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
        }
        if (sortBy === 'date-asc') {
          var da2 = parseDate(a.dateCreation), db2 = parseDate(b.dateCreation);
          return (da2 ? da2.getTime() : 0) - (db2 ? db2.getTime() : 0);
        }
        if (sortBy === 'ref-asc') return (a.reference || '').localeCompare(b.reference || '');
        if (sortBy === 'priority-desc') return (PRIO_RANK[b.priorite || b.prioriteSuggeree] || 0) - (PRIO_RANK[a.priorite || a.prioriteSuggeree] || 0);
        if (sortBy === 'status-asc') return (a.statut || '').localeCompare(b.statut || '');
        return 0;
      });

      if ($('all-filter-status-text')) {
        $('all-filter-status-text').textContent =
          'Affichage de ' + list.length + ' sur ' + reports.length + ' signalements' +
          (activeCount > 0 ? ' • ' + activeCount + ' filtre(s) actif(s)' : ' • Aucun filtre actif');
      }

      var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      var startIdx = (currentPage - 1) * PAGE_SIZE;
      var pageItems = list.slice(startIdx, startIdx + PAGE_SIZE);

      if ($('all-pagination-summary')) {
        $('all-pagination-summary').textContent = list.length
          ? ((startIdx + 1) + '–' + (startIdx + pageItems.length) + ' sur ' + list.length + ' signalements')
          : '0 signalement';
      }
      if ($('all-page-indicator')) $('all-page-indicator').textContent = 'Page ' + currentPage + ' / ' + totalPages;
      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

      if (emptyEl) emptyEl.hidden = list.length > 0;
      if (tbody) {
        tbody.innerHTML = pageItems.map(function (r) {
          var z = zonesById[r.idZone];
          var srvLbl = assignedServiceLabel(r);
          var acts = '<button type="button" data-adm-det="' + r.id + '" class="min-h-[34px] px-sm rounded-DEFAULT border border-border-default text-caption">Voir</button>';
          if (r.statut === 'EN_ATTENTE_VALIDATION') {
            acts += ' <button type="button" data-adm-val="' + r.id + '" class="min-h-[34px] px-sm rounded-DEFAULT bg-status-resolved text-light-on-success text-caption">Valider</button>' +
              ' <button type="button" data-adm-rej="' + r.id + '" class="min-h-[34px] px-sm rounded-DEFAULT bg-status-rejected text-light-on-error text-caption">Rejeter</button>' +
              ' <button type="button" data-adm-dup="' + r.id + '" class="min-h-[34px] px-sm rounded-DEFAULT border border-border-default text-caption">Doublon</button>';
          } else if (r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' || r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION') {
            acts += ' <button type="button" data-adm-res="' + r.id + '" class="min-h-[34px] px-sm rounded-DEFAULT bg-primary-blue text-light-on-primary text-caption">Résoudre</button>';
          }
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-sm py-md font-stat text-label-md text-primary-navy whitespace-nowrap">' + esc(r.reference) + '</td>' +
            '<td class="px-sm py-md text-body-md min-w-[130px] max-w-[190px]">' + esc(r.titre) + '</td>' +
            '<td class="px-sm py-md text-body-md text-light-on-surface-variant">' + esc(typeLabel(r.typeProbleme)) + '</td>' +
            '<td class="px-sm py-md whitespace-nowrap">' + renderBadge(statusMeta(r.statut), true) + '</td>' +
            '<td class="px-sm py-md whitespace-nowrap text-body-md">' + esc(prioLabel(r.priorite || r.prioriteSuggeree)) + '</td>' +
            '<td class="px-sm py-md font-stat text-caption whitespace-nowrap">' + esc(fmtDate(r.dateCreation)) + '</td>' +
            '<td class="px-sm py-md text-body-md whitespace-nowrap">' + esc(z ? z.nom : ('Zone #' + r.idZone)) + '</td>' +
            '<td class="px-sm py-md text-body-md ' + (srvLbl === 'Non affecté' ? 'text-light-outline' : 'text-primary-navy') + '">' + esc(srvLbl) + '</td>' +
            '<td class="px-sm py-md text-right whitespace-nowrap space-x-xs">' + acts + '</td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = pageItems.map(function (r) {
          var z = zonesById[r.idZone];
          var acts = '<button type="button" data-adm-det="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT border border-border-default text-label-md">Voir</button>';
          if (r.statut === 'EN_ATTENTE_VALIDATION') {
            acts += ' <button type="button" data-adm-val="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-status-resolved text-light-on-success text-label-md">Valider</button>' +
              ' <button type="button" data-adm-rej="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-status-rejected text-light-on-error text-label-md">Rejeter</button>' +
              ' <button type="button" data-adm-dup="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT border border-border-default text-label-md">Doublon</button>';
          } else if (r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' || r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION') {
            acts += ' <button type="button" data-adm-res="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Résoudre</button>';
          }
          return '<article class="p-lg space-y-sm">' +
            '<div class="flex justify-between gap-xs"><span class="font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</span><span class="font-stat text-caption text-light-on-surface-variant">' + esc(fmtDate(r.dateCreation)) + '</span></div>' +
            '<p class="text-card-title text-primary-navy">' + esc(r.titre) + '</p>' +
            '<p class="text-caption text-light-on-surface-variant">' + esc(typeLabel(r.typeProbleme)) + ' • Zone : ' + esc(z ? z.nom : ('Zone #' + r.idZone)) + ' • ' + esc(assignedServiceLabel(r)) + '</p>' +
            '<div class="flex flex-wrap items-center gap-xs">' + renderBadge(statusMeta(r.statut), true) + '</div>' +
            '<div class="flex flex-wrap gap-xs pt-xs">' + acts + '</div>' +
          '</article>';
        }).join('');
      }
      if (valEmpty) valEmpty.hidden = pending.length > 0;
      if (valCards) {
        valCards.innerHTML = pending.map(function (r) {
          return '<article class="bg-surface rounded-md border border-border-subtle p-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-lg">' +
            '<div class="space-y-xs">' +
              '<div class="flex items-center gap-sm"><span class="font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</span><span class="text-caption text-light-on-surface-variant">Suggérée : ' + esc(prioLabel(r.prioriteSuggeree)) + '</span></div>' +
              '<h3 class="text-card-title text-primary-navy">' + esc(r.titre) + '</h3>' +
              '<p class="text-body-md text-light-on-surface-variant">' + esc(r.description) + '</p>' +
            '</div>' +
            '<div class="flex flex-wrap gap-sm shrink-0">' +
              '<button type="button" data-adm-val="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-status-resolved text-light-on-success text-label-md">Valider</button>' +
              '<button type="button" data-adm-rej="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-status-rejected text-light-on-error text-label-md">Rejeter</button>' +
              '<button type="button" data-adm-dup="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT border border-border-default text-label-md">Doublon</button>' +
            '</div>' +
          '</article>';
        }).join('');
      }
      renderMap(list);
      bindRowActions();
    }

    function load() {
      Promise.all([
        window.civitrack.call('signalements.admin', {}),
        window.civitrack.call('zones.list', {}),
        window.civitrack.call('services.list', {}).catch(function () { return []; })
      ]).then(function (arr) {
        reports = Array.isArray(arr[0]) ? arr[0] : [];
        var zones = Array.isArray(arr[1]) ? arr[1] : [];
        servicesList = Array.isArray(arr[2]) ? arr[2] : [];
        zonesById = {};
        zones.forEach(function (z) { zonesById[z.id] = z; });
        if (zoneEl) {
          zoneEl.innerHTML = '<option value="">Toutes les zones</option>' + zones.map(function (z) {
            return '<option value="' + z.id + '">' + esc(z.nom) + '</option>';
          }).join('');
        }
        if (srvEl) {
          srvEl.innerHTML = '<option value="">Tous les services</option><option value="Unassigned">Non affecté</option>' +
            servicesList.map(function (s) { return '<option value="' + s.id + '">' + esc(s.nom) + '</option>'; }).join('');
        }
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement signalements', true); });
    }

    if (formVal) {
      formVal.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!activeTargetId) return;
        window.civitrack.call('admin.valider', {
          idSignalement: activeTargetId,
          priorite: toPrioEnum($('val-priority') ? $('val-priority').value : 'MOYENNE'),
          commentaire: 'Validé par l\'administrateur'
        }).then(function () {
          closeDlg('dialog-validate');
          showToast('Signalement validé.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur validation', true); });
      });
    }
    if (formRej) {
      formRej.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!activeTargetId) return;
        window.civitrack.call('admin.rejeter', {
          idSignalement: activeTargetId,
          motif: ($('reject-reason') && $('reject-reason').value || '').trim()
        }).then(function () {
          closeDlg('dialog-reject');
          formRej.reset();
          showToast('Signalement rejeté.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur rejet', true); });
      });
    }
    if (formDup) {
      formDup.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!activeTargetId) return;
        var origRaw = ($('dup-original-ref') && $('dup-original-ref').value || '').trim();
        var orig = reports.find(function (r) {
          return String(r.id) === origRaw || (r.reference && r.reference.toUpperCase() === origRaw.toUpperCase());
        });
        if (!orig) {
          showToast('Signalement original introuvable (entrez sa référence ou son ID).', true);
          return;
        }
        window.civitrack.call('admin.doublon', {
          idSignalement: activeTargetId,
          idOriginal: orig.id,
          commentaire: 'Doublon de ' + orig.reference
        }).then(function () {
          closeDlg('dialog-duplicate');
          formDup.reset();
          showToast('Signalement marqué comme doublon.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur doublon', true); });
      });
    }

    function resetAll() {
      if (searchEl) searchEl.value = '';
      if (statusEl) statusEl.value = '';
      if (prioEl) prioEl.value = '';
      if (catEl) catEl.value = '';
      if (zoneEl) zoneEl.value = '';
      if (srvEl) srvEl.value = '';
      if (dateEl) dateEl.value = '';
      currentPage = 1;
      render();
    }

    [sortEl, statusEl, prioEl, catEl, zoneEl, srvEl, dateEl].forEach(function (el) {
      if (el) el.addEventListener('change', function () { currentPage = 1; render(); });
    });
    if (searchEl) searchEl.addEventListener('input', function () { currentPage = 1; render(); });
    if (resetEl) resetEl.addEventListener('click', resetAll);
    if (emptyResetEl) emptyResetEl.addEventListener('click', resetAll);
    if (prevBtn) prevBtn.addEventListener('click', function () { if (currentPage > 1) { currentPage--; render(); } });
    if (nextBtn) nextBtn.addEventListener('click', function () { currentPage++; render(); });
    load();
  };

  /* --- ADMIN: ASSIGNMENTS D4 --- */
  HANDLERS.civitrack_affectations_d4 = function () {
    var searchEl = cloneClean($('assign-search'));
    var tbody = $('assignments-table-body');
    var mobileEl = $('assignments-mobile-cards');
    var emptyEl = $('assignments-empty-state');
    var assignReportSel = $('assign-report-select');
    var assignSrvSel = $('assign-service-select');
    var transferSrvSel = $('transfer-service-select');
    var formAssign = cloneClean($('form-assign'));
    var formTransfer = cloneClean($('form-transfer'));
    var openAssignBtn = cloneClean($('open-assign-dialog-btn'));

    var reports = [];
    var services = [];
    var transferTargetId = null;

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var assignable = reports.filter(function (r) {
        return r.statut === 'VALIDE' || r.statut === 'AFFECTE_AU_SERVICE_COMPETENT';
      });
      var activeList = reports.filter(function (r) {
        var isAff = r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' || r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION' || r.statut === 'VALIDE';
        if (!isAff) return false;
        if (q && ((r.reference || '') + ' ' + (r.titre || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      if ($('summary-active-badge')) $('summary-active-badge').textContent = activeList.length + ' dossiers';
      if ($('summary-closed-badge')) $('summary-closed-badge').textContent = reports.filter(function (r) { return r.statut === 'RESOLU'; }).length + ' résolus';
      if (emptyEl) emptyEl.hidden = activeList.length > 0;

      if (assignReportSel) {
        assignReportSel.innerHTML = assignable.map(function (r) {
          return '<option value="' + r.id + '">' + esc(r.reference + ' — ' + r.titre) + '</option>';
        }).join('');
      }
      var srvOpts = services.filter(function (s) { return s.actif; }).map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.nom) + '</option>';
      }).join('');
      if (assignSrvSel) assignSrvSel.innerHTML = srvOpts;
      if (transferSrvSel) transferSrvSel.innerHTML = srvOpts;

      if (tbody) {
        tbody.innerHTML = activeList.map(function (r) {
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(r.titre) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(typeLabel(r.typeProbleme)) + '</td>' +
            '<td class="px-lg py-md text-caption whitespace-nowrap">' + esc(fmtDate(r.dateModification)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap">' + renderBadge(statusMeta(r.statut), true) + '</td>' +
            '<td class="px-lg py-md text-right whitespace-nowrap"><button type="button" data-trf-sig="' + r.id + '" class="min-h-[36px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">' + (r.statut === 'VALIDE' ? 'Affecter' : 'Transférer') + '</button></td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = activeList.map(function (r) {
          return '<div class="p-lg space-y-sm"><div class="flex justify-between"><span class="font-stat text-label-md text-primary-navy">' + esc(r.reference) + '</span>' + renderBadge(statusMeta(r.statut), true) + '</div><p class="text-card-title text-primary-navy">' + esc(r.titre) + '</p><button type="button" data-trf-sig="' + r.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Affecter / Transférer</button></div>';
        }).join('');
      }
      document.querySelectorAll('[data-trf-sig]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          transferTargetId = Number(this.getAttribute('data-trf-sig'));
          var rep = reports.find(function (r) { return r.id === transferTargetId; });
          if ($('transfer-dialog-ref') && rep) $('transfer-dialog-ref').textContent = rep.reference;
          if ($('transfer-report-title') && rep) $('transfer-report-title').textContent = rep.titre;
          openDlg('dialog-transfer');
        });
      });
    }

    function load() {
      Promise.all([
        window.civitrack.call('signalements.admin', {}),
        window.civitrack.call('services.list', {})
      ]).then(function (arr) {
        reports = Array.isArray(arr[0]) ? arr[0] : [];
        services = Array.isArray(arr[1]) ? arr[1] : [];
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement affectations', true); });
    }

    if (openAssignBtn) openAssignBtn.addEventListener('click', function () { openDlg('dialog-assign'); });
    if (formAssign) {
      formAssign.addEventListener('submit', function (ev) {
        ev.preventDefault();
        window.civitrack.call('admin.affecter', {
          idSignalement: Number(assignReportSel.value),
          idService: Number(assignSrvSel.value),
          commentaire: 'Affectation depuis console admin'
        }).then(function () {
          closeDlg('dialog-assign');
          showToast('Service affecté avec succès.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur affectation', true); });
      });
    }
    if (formTransfer) {
      formTransfer.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!transferTargetId) return;
        window.civitrack.call('admin.affecter', {
          idSignalement: transferTargetId,
          idService: Number(transferSrvSel.value),
          commentaire: 'Transfert de service par l\'administrateur'
        }).then(function () {
          closeDlg('dialog-transfer');
          showToast('Dossier transféré.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur transfert', true); });
      });
    }
    if (searchEl) searchEl.addEventListener('input', render);
    load();
  };

  /* --- ADMIN: CONTESTATIONS D5 --- */
  HANDLERS.civitrack_contestations_d5 = function () {
    var tbody = $('disputes-table-body');
    var mobileEl = $('disputes-mobile-cards');
    var emptyEl = $('disputes-empty-state');
    var searchEl = cloneClean($('dispute-search'));
    var formDecision = cloneClean($('form-confirm-decision'));
    var btnAccept = cloneClean($('btn-accept-contestation'));
    var btnReject = cloneClean($('btn-reject-contestation'));
    var drawer = $('review-drawer');
    var backdrop = $('review-drawer-backdrop');
    var closeDrawerBtn = $('review-drawer-close');
    var doneDrawerBtn = $('review-drawer-done');

    var contestations = [];
    var sigById = {};
    var selectedCont = null;
    var pendingAccept = true;

    function openDrawer(c) {
      selectedCont = c;
      var sig = sigById[c.idSignalement] || {};
      if ($('review-report-ref')) $('review-report-ref').textContent = sig.reference || ('SIG-' + c.idSignalement);
      if ($('review-report-title')) $('review-report-title').textContent = sig.titre || 'Signalement';
      if ($('review-reason')) $('review-reason').textContent = c.motif || '';
      if ($('review-date')) $('review-date').textContent = fmtDateTime(c.dateCreation);
      if ($('review-decision-section')) $('review-decision-section').hidden = c.statutContestation !== 'EN_ATTENTE';
      if (drawer) drawer.hidden = false;
      if (backdrop) backdrop.hidden = false;
    }

    function closeDrawer() {
      if (drawer) drawer.hidden = true;
      if (backdrop) backdrop.hidden = true;
    }

    function render() {
      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var pend = contestations.filter(function (c) { return c.statutContestation === 'EN_ATTENTE'; }).length;
      var acc = contestations.filter(function (c) { return c.statutContestation === 'ACCEPTEE'; }).length;
      var rej = contestations.filter(function (c) { return c.statutContestation === 'REJETEE'; }).length;
      if ($('header-total-badge')) $('header-total-badge').textContent = contestations.length + ' contestations';
      if ($('count-pending')) $('count-pending').textContent = String(pend);
      if ($('count-accepted')) $('count-accepted').textContent = String(acc);
      if ($('count-rejected')) $('count-rejected').textContent = String(rej);

      var list = contestations.filter(function (c) {
        var sig = sigById[c.idSignalement] || {};
        if (q && ((c.motif || '') + ' ' + (sig.reference || '') + ' ' + (sig.titre || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      if (emptyEl) emptyEl.hidden = list.length > 0;
      if (tbody) {
        tbody.innerHTML = list.map(function (c) {
          var sig = sigById[c.idSignalement] || {};
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-lg py-md font-stat text-label-md text-primary-navy">#' + c.id + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc((sig.reference || ('SIG-' + c.idSignalement)) + ' — ' + (sig.titre || '')) + '</td>' +
            '<td class="px-lg py-md text-body-md">' + esc(c.motif) + '</td>' +
            '<td class="px-lg py-md text-caption whitespace-nowrap">' + esc(fmtDate(c.dateCreation)) + '</td>' +
            '<td class="px-lg py-md whitespace-nowrap"><span class="px-sm py-xs rounded-full text-label-md bg-light-surface-variant border border-border-default">' + esc(c.statutContestation) + '</span></td>' +
            '<td class="px-lg py-md text-right whitespace-nowrap"><button type="button" data-rev-c="' + c.id + '" class="min-h-[36px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Examiner</button></td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = list.map(function (c) {
          return '<div class="p-lg space-y-sm"><p class="font-stat text-label-md text-primary-navy">Contestation #' + c.id + ' (' + esc(c.statutContestation) + ')</p><p class="text-body-md">' + esc(c.motif) + '</p><button type="button" data-rev-c="' + c.id + '" class="min-h-[40px] px-md rounded-DEFAULT bg-primary-blue text-light-on-primary text-label-md">Examiner</button></div>';
        }).join('');
      }
      document.querySelectorAll('[data-rev-c]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-rev-c'));
          var c = contestations.find(function (x) { return x.id === id; });
          if (c) openDrawer(c);
        });
      });
    }

    function load() {
      Promise.all([
        window.civitrack.call('contestations.admin', {}),
        window.civitrack.call('signalements.admin', {})
      ]).then(function (arr) {
        contestations = Array.isArray(arr[0]) ? arr[0] : [];
        sigById = {};
        (Array.isArray(arr[1]) ? arr[1] : []).forEach(function (s) { sigById[s.id] = s; });
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement contestations', true); });
    }

    if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
    if (doneDrawerBtn) doneDrawerBtn.addEventListener('click', closeDrawer);
    if (btnAccept) btnAccept.addEventListener('click', function () {
      pendingAccept = true;
      var j = ($('review-justification') && $('review-justification').value || '').trim();
      if (!j) { showToast('Saisissez une justification administrative.', true); return; }
      if ($('confirm-justification-preview')) $('confirm-justification-preview').textContent = j;
      openDlg('dialog-confirm-decision');
    });
    if (btnReject) btnReject.addEventListener('click', function () {
      pendingAccept = false;
      var j = ($('review-justification') && $('review-justification').value || '').trim();
      if (!j) { showToast('Saisissez une justification administrative.', true); return; }
      if ($('confirm-justification-preview')) $('confirm-justification-preview').textContent = j;
      openDlg('dialog-confirm-decision');
    });
    if (formDecision) {
      formDecision.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!selectedCont) return;
        var j = ($('review-justification') && $('review-justification').value || '').trim();
        window.civitrack.call('contestations.decision', {
          idContestation: selectedCont.id,
          accepter: pendingAccept,
          decision: j
        }).then(function () {
          closeDlg('dialog-confirm-decision');
          closeDrawer();
          showToast('Décision enregistrée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur décision', true); });
      });
    }
    if (searchEl) searchEl.addEventListener('input', render);
    load();
  };

  /* --- ADMIN: SERVICES D6 --- */
  HANDLERS.civitrack_services_d6 = function () {
    var tbody = $('services-table-body');
    var mobileEl = $('services-mobile-cards');
    var emptyEl = $('services-empty-state');
    var formCreate = cloneClean($('form-create-service'));
    var formEdit = cloneClean($('details-edit-form'));
    var formToggle = cloneClean($('form-toggle-status'));
    var formComp = cloneClean($('form-manage-comp'));
    var formCov = cloneClean($('form-manage-cov'));
    var openCreateBtn = cloneClean($('open-create-service-btn'));
    var emptyCreateBtn = cloneClean($('empty-create-service-btn'));
    var detailsEditBtn = cloneClean($('details-edit-btn'));
    var detailsCancelBtn = cloneClean($('details-cancel-btn'));
    var manageCompBtn = cloneClean($('manage-comp-btn'));
    var manageCovBtn = cloneClean($('manage-cov-btn'));
    var addCustomCompBtn = cloneClean($('add-custom-comp-btn'));

    var detailsSel = cloneClean($('details-service-select'));
    var compSel = cloneClean($('comp-service-select'));
    var covSel = cloneClean($('cov-service-select'));

    var tabButtons = Array.prototype.slice.call(document.querySelectorAll('[data-tab-key]')).map(cloneClean);
    var panels = {
      list: $('panel-list'),
      details: $('panel-details'),
      competencies: $('panel-competencies'),
      coverage: $('panel-coverage')
    };

    var services = [];
    var zones = [];
    var selectedServiceId = null;
    var toggleTarget = null;

    function switchTab(key) {
      tabButtons.forEach(function (btn) {
        var isActive = btn.getAttribute('data-tab-key') === key;
        btn.setAttribute('aria-selected', String(isActive));
        btn.className = 'min-h-[44px] px-md py-sm border-b-2 inline-flex items-center gap-xs whitespace-nowrap ' +
          (isActive ? 'border-primary-blue text-primary-navy' : 'border-transparent text-light-on-surface-variant hover:text-primary-navy');
        var ic = btn.querySelector('.material-symbols-outlined');
        if (ic) ic.classList.toggle('text-primary-blue', isActive);
      });
      Object.keys(panels).forEach(function (k) {
        if (panels[k]) panels[k].hidden = k !== key;
      });
    }
    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab-key'));
      });
    });

    function statusBadgeHtml(actif) {
      return '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full border ' +
        (actif ? 'bg-status-resolved-bg text-status-resolved border-status-resolved-border' : 'bg-light-surface-variant text-light-on-surface-variant border-border-default') + '">' +
        '<span class="material-symbols-outlined text-sm" aria-hidden="true">' + (actif ? 'check_circle' : 'pause_circle') + '</span>' +
        '<span class="text-label-md">' + (actif ? 'Actif' : 'Inactif') + '</span>' +
      '</span>';
    }

    function setDetailsEditMode(isEditing) {
      if ($('details-readonly')) $('details-readonly').hidden = isEditing;
      if ($('details-edit-form')) $('details-edit-form').hidden = !isEditing;
      if (detailsEditBtn) detailsEditBtn.hidden = isEditing;
      if ($('edit-name-error')) $('edit-name-error').hidden = true;
    }

    function getSelectedService() {
      return services.find(function (x) { return String(x.id) === String(selectedServiceId); }) || services[0] || null;
    }

    function fillServiceDetails() {
      var s = getSelectedService();
      if (!s) return;
      if ($('details-heading')) $('details-heading').textContent = s.nom || '';
      if ($('details-status-badge')) $('details-status-badge').innerHTML = statusBadgeHtml(s.actif);
      if ($('ro-service-name')) $('ro-service-name').textContent = s.nom || '';
      if ($('ro-service-desc')) $('ro-service-desc').textContent = s.description || '—';
      if ($('ro-service-status')) $('ro-service-status').innerHTML = statusBadgeHtml(s.actif);
      if ($('edit-service-name')) $('edit-service-name').value = s.nom || '';
      if ($('edit-service-desc')) $('edit-service-desc').value = s.description || '';
      if ($('edit-service-status')) $('edit-service-status').value = s.actif ? 'Active' : 'Inactive';
    }

    function fillServiceComps() {
      var s = getSelectedService();
      if (!s) return;
      var comps = Array.isArray(s.competences) ? s.competences : [];
      if ($('comp-heading')) $('comp-heading').textContent = s.nom + ' — Compétences';
      if ($('manage-comp-service-label')) $('manage-comp-service-label').textContent = 'Service sélectionné : ' + s.nom;
      if ($('comp-list')) {
        $('comp-list').innerHTML = comps.length
          ? comps.map(function (c) {
              return '<li class="p-md rounded-DEFAULT bg-light-surface-variant border border-border-subtle flex items-center gap-sm">' +
                '<span class="material-symbols-outlined text-lg text-primary-blue shrink-0" aria-hidden="true">check_circle</span>' +
                '<span class="text-label-md text-primary-navy">' + esc(typeLabel(c)) + '</span>' +
              '</li>';
            }).join('')
          : '<li class="sm:col-span-2 lg:col-span-3 p-lg rounded-DEFAULT bg-light-surface-variant border border-border-subtle text-body-md text-light-on-surface-variant">Aucune compétence configurée.</li>';
      }
      if ($('manage-comp-checkboxes')) {
        $('manage-comp-checkboxes').innerHTML = Object.keys(TYPE_LABELS).map(function (k) {
          var checked = comps.indexOf(k) >= 0 ? ' checked' : '';
          return '<label class="flex items-center gap-sm p-sm rounded-DEFAULT hover:bg-light-surface-variant">' +
            '<input type="checkbox" name="comp_tp" value="' + k + '"' + checked + '> <span>' + esc(TYPE_LABELS[k]) + '</span></label>';
        }).join('');
      }
    }

    function fillServiceCov() {
      var s = getSelectedService();
      if (!s) return;
      var zids = Array.isArray(s.zoneIds) ? s.zoneIds.map(Number) : [];
      if ($('cov-heading')) $('cov-heading').textContent = s.nom + ' — Couverture géographique';
      if ($('cov-status-badge')) $('cov-status-badge').innerHTML = statusBadgeHtml(s.actif);
      if ($('manage-cov-service-label')) $('manage-cov-service-label').textContent = 'Service sélectionné : ' + s.nom;
      if ($('cov-list')) {
        $('cov-list').innerHTML = zids.length
          ? zids.map(function (zid) {
              var z = zones.find(function (zz) { return zz.id === zid; });
              return '<li class="p-md rounded-DEFAULT bg-light-tertiary-container/45 border border-secondary-teal/35 flex items-center gap-sm">' +
                '<span class="material-symbols-outlined text-lg text-teal-dark shrink-0" aria-hidden="true">location_on</span>' +
                '<span class="text-label-md text-primary-navy">' + esc(z ? z.nom : ('Zone #' + zid)) + '</span>' +
              '</li>';
            }).join('')
          : '<li class="sm:col-span-2 lg:col-span-3 p-lg rounded-DEFAULT bg-light-surface-variant border border-border-subtle text-body-md text-light-on-surface-variant">Aucune zone couverte.</li>';
      }
      if ($('manage-cov-checkboxes')) {
        $('manage-cov-checkboxes').innerHTML = zones.map(function (z) {
          var checked = zids.indexOf(z.id) >= 0 ? ' checked' : '';
          return '<label class="flex items-center gap-sm p-sm rounded-DEFAULT hover:bg-light-surface-variant">' +
            '<input type="checkbox" name="cov_zone" value="' + z.id + '"' + checked + '> <span>' + esc(z.nom + ' (' + (ZONE_TYPE_LABELS[z.typeZone] || z.typeZone) + ')') + '</span></label>';
        }).join('');
      }
    }

    function renderSelectedPanels() {
      [detailsSel, compSel, covSel].forEach(function (sel) {
        if (sel && selectedServiceId) sel.value = String(selectedServiceId);
      });
      fillServiceDetails();
      fillServiceComps();
      fillServiceCov();
    }

    function render() {
      var act = services.filter(function (s) { return s.actif; }).length;
      if ($('summary-active-count')) $('summary-active-count').textContent = act + (act > 1 ? ' Actifs' : ' Actif');
      if ($('summary-inactive-count')) $('summary-inactive-count').textContent = (services.length - act) + ((services.length - act) > 1 ? ' Inactifs' : ' Inactif');
      if (emptyEl) emptyEl.hidden = services.length > 0;

      if (!selectedServiceId || !services.some(function (s) { return s.id === selectedServiceId; })) {
        selectedServiceId = services.length ? services[0].id : null;
      }

      var opts = services.map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.nom + ' (' + (s.actif ? 'Actif' : 'Inactif') + ')') + '</option>';
      }).join('');
      [detailsSel, compSel, covSel].forEach(function (sel) { if (sel) sel.innerHTML = opts; });
      if (services.length) renderSelectedPanels();

      if (tbody) {
        tbody.innerHTML = services.map(function (s) {
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-md py-md whitespace-nowrap">' +
              '<p class="text-label-lg text-primary-navy">' + esc(s.nom) + '</p>' +
              '<p class="text-caption text-light-on-surface-variant">' + ((s.competences || []).length) + ' comp. • ' + ((s.zoneIds || []).length) + ' zones</p>' +
            '</td>' +
            '<td class="px-md py-md max-w-md text-body-md text-light-on-surface-variant">' + esc(s.description || '—') + '</td>' +
            '<td class="px-md py-md whitespace-nowrap">' + statusBadgeHtml(s.actif) + '</td>' +
            '<td class="px-md py-md text-right whitespace-nowrap">' +
              '<div class="inline-flex items-center justify-end gap-xs">' +
                '<button type="button" data-srv-edit="' + s.id + '" class="min-h-[40px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant text-label-md">Voir / Modifier</button>' +
                '<button type="button" data-srv-toggle="' + s.id + '" class="min-h-[40px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant text-label-md">' + (s.actif ? 'Désactiver' : 'Activer') + '</button>' +
              '</div>' +
            '</td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = services.map(function (s) {
          return '<article class="p-lg space-y-sm">' +
            '<p class="text-card-title text-primary-navy">' + esc(s.nom) + '</p>' +
            '<p class="text-body-md text-light-on-surface-variant">' + esc(s.description || '—') + '</p>' +
            '<div>' + statusBadgeHtml(s.actif) + '</div>' +
            '<div class="grid grid-cols-2 gap-xs pt-xs">' +
              '<button type="button" data-srv-edit="' + s.id + '" class="min-h-[44px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">Voir / Modifier</button>' +
              '<button type="button" data-srv-toggle="' + s.id + '" class="min-h-[44px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">' + (s.actif ? 'Désactiver' : 'Activer') + '</button>' +
            '</div>' +
          '</article>';
        }).join('');
      }
      document.querySelectorAll('[data-srv-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          selectedServiceId = Number(this.getAttribute('data-srv-edit'));
          setDetailsEditMode(false);
          renderSelectedPanels();
          switchTab('details');
        });
      });
      document.querySelectorAll('[data-srv-toggle]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-srv-toggle'));
          toggleTarget = services.find(function (x) { return x.id === id; });
          if ($('toggle-status-message') && toggleTarget) {
            $('toggle-status-message').textContent = (toggleTarget.actif ? 'Désactiver ' : 'Activer ') + toggleTarget.nom + ' ?';
          }
          openDlg('dialog-toggle-status');
        });
      });
    }

    function load() {
      Promise.all([
        window.civitrack.call('services.list', {}),
        window.civitrack.call('zones.list', {})
      ]).then(function (arr) {
        services = Array.isArray(arr[0]) ? arr[0] : [];
        zones = Array.isArray(arr[1]) ? arr[1] : [];
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement services', true); });
    }

    [openCreateBtn, emptyCreateBtn].forEach(function (btn) {
      if (btn) btn.addEventListener('click', function () { openDlg('dialog-create-service'); });
    });
    if (detailsEditBtn) detailsEditBtn.addEventListener('click', function () { setDetailsEditMode(true); });
    if (detailsCancelBtn) detailsCancelBtn.addEventListener('click', function () { setDetailsEditMode(false); fillServiceDetails(); });
    if (manageCompBtn) manageCompBtn.addEventListener('click', function () { fillServiceComps(); openDlg('dialog-manage-comp'); });
    if (manageCovBtn) manageCovBtn.addEventListener('click', function () { fillServiceCov(); openDlg('dialog-manage-cov'); });
    if (addCustomCompBtn) {
      var customWrap = addCustomCompBtn.closest('.pt-sm');
      if (customWrap) customWrap.hidden = true;
    }

    [detailsSel, compSel, covSel].forEach(function (sel) {
      if (sel) sel.addEventListener('change', function () {
        selectedServiceId = Number(this.value);
        setDetailsEditMode(false);
        renderSelectedPanels();
      });
    });

    if (formCreate) {
      formCreate.addEventListener('submit', function (ev) {
        ev.preventDefault();
        window.civitrack.call('admin.services.create', {
          nom: ($('new-service-name') && $('new-service-name').value || '').trim(),
          description: ($('new-service-desc') && $('new-service-desc').value || '').trim(),
          actif: !$('new-service-status') || $('new-service-status').value !== 'Inactive'
        }).then(function (created) {
          if (created && created.id) selectedServiceId = created.id;
          closeDlg('dialog-create-service');
          formCreate.reset();
          showToast('Service créé.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur création service', true); });
      });
    }
    if (formEdit) {
      formEdit.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var nomVal = ($('edit-service-name') && $('edit-service-name').value || '').trim();
        if (!nomVal) {
          if ($('edit-name-error')) $('edit-name-error').hidden = false;
          return;
        }
        window.civitrack.call('admin.services.update', {
          idService: Number(detailsSel.value),
          nom: nomVal,
          description: ($('edit-service-desc') && $('edit-service-desc').value || '').trim(),
          actif: !$('edit-service-status') || $('edit-service-status').value !== 'Inactive'
        }).then(function () {
          setDetailsEditMode(false);
          showToast('Service mis à jour.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur mise à jour', true); });
      });
    }
    if (formToggle) {
      formToggle.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!toggleTarget) return;
        window.civitrack.call('admin.services.toggle', {
          idService: toggleTarget.id,
          actif: !toggleTarget.actif
        }).then(function () {
          closeDlg('dialog-toggle-status');
          showToast('Statut du service modifié.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur modification statut', true); });
      });
    }
    if (formComp) {
      formComp.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var checked = [];
        formComp.querySelectorAll('input[name="comp_tp"]:checked').forEach(function (c) { checked.push(c.value); });
        window.civitrack.call('admin.services.competences', {
          idService: Number(compSel.value),
          competences: checked
        }).then(function () {
          closeDlg('dialog-manage-comp');
          showToast('Compétences enregistrées.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur compétences', true); });
      });
    }
    if (formCov) {
      formCov.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var checked = [];
        formCov.querySelectorAll('input[name="cov_zone"]:checked').forEach(function (c) { checked.push(Number(c.value)); });
        window.civitrack.call('admin.services.zones', {
          idService: Number(covSel.value),
          zoneIds: checked
        }).then(function () {
          closeDlg('dialog-manage-cov');
          showToast('Zones de couverture enregistrées.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur couverture', true); });
      });
    }
    load();
  };

  /* --- ADMIN: AGENTS D7 --- */
  HANDLERS.civitrack_agents_d7 = function () {
    var searchEl = cloneClean($('agent-search'));
    var sortEl = cloneClean($('agent-sort'));
    var srvFilter = cloneClean($('f-service'));
    var statusFilter = cloneClean($('f-status'));
    var resetBtn = cloneClean($('reset-filters-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-btn'));
    var openCreateBtn = cloneClean($('open-create-agent-btn'));
    var prevBtn = cloneClean($('prev-page-btn'));
    var nextBtn = cloneClean($('next-page-btn'));

    var tbody = $('agents-table-body');
    var mobileEl = $('agents-mobile-cards');
    var emptyEl = $('agents-empty-state');
    var formAgent = cloneClean($('form-agent'));
    var formToggle = cloneClean($('form-toggle-agent'));
    var srvSelect = $('agent-service-select');
    var mobileFilterBadge = $('mobile-filter-badge');

    var drawer = $('details-drawer');
    var drawerBackdrop = cloneClean($('details-drawer-backdrop'));
    var drawerClose = cloneClean($('details-drawer-close'));
    var drawerDone = cloneClean($('details-drawer-done'));

    var PAGE_SIZE = 6;
    var currentPage = 1;
    var agents = [];
    var servicesById = {};
    var toggleTarget = null;

    function statusBadgeHtml(actif) {
      return '<span class="inline-flex items-center gap-xs px-sm py-xs rounded-full border ' +
        (actif ? 'bg-status-resolved-bg text-status-resolved border-status-resolved-border' : 'bg-light-surface-variant text-light-on-surface-variant border-border-default') + '">' +
        '<span class="material-symbols-outlined text-sm" aria-hidden="true">' + (actif ? 'check_circle' : 'pause_circle') + '</span>' +
        '<span class="text-label-md">' + (actif ? 'Actif' : 'Inactif') + '</span>' +
      '</span>';
    }

    function openDetailsDrawer(agent) {
      var srv = servicesById[agent.idService];
      if ($('detail-agent-name')) $('detail-agent-name').textContent = (agent.prenom || '') + ' ' + (agent.nom || '');
      if ($('detail-agent-email')) $('detail-agent-email').textContent = agent.email || '—';
      if ($('detail-agent-service')) $('detail-agent-service').textContent = srv ? srv.nom : ('Service #' + agent.idService);
      if ($('detail-agent-status')) $('detail-agent-status').innerHTML = statusBadgeHtml(agent.actif);
      if (drawerBackdrop) drawerBackdrop.hidden = false;
      if (drawer) drawer.hidden = false;
    }

    function closeDetailsDrawer() {
      if (drawer) drawer.hidden = true;
      if (drawerBackdrop) drawerBackdrop.hidden = true;
    }

    if (drawerClose) drawerClose.addEventListener('click', closeDetailsDrawer);
    if (drawerDone) drawerDone.addEventListener('click', closeDetailsDrawer);
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDetailsDrawer);

    function resetAllFilters() {
      if (searchEl) searchEl.value = '';
      if (srvFilter) srvFilter.value = '';
      if (statusFilter) statusFilter.value = '';
      currentPage = 1;
      render();
    }

    function renderChips(filteredCount) {
      var chipsEl = $('active-filter-chips');
      var active = [];
      if (searchEl && searchEl.value.trim()) {
        active.push({ label: 'Recherche : "' + searchEl.value.trim() + '"', clear: function () { searchEl.value = ''; } });
      }
      if (srvFilter && srvFilter.value) {
        var s = servicesById[srvFilter.value];
        active.push({ label: 'Service : ' + (s ? s.nom : srvFilter.value), clear: function () { srvFilter.value = ''; } });
      }
      if (statusFilter && statusFilter.value) {
        active.push({ label: 'Statut : ' + (statusFilter.value === 'Active' ? 'Actif' : 'Inactif'), clear: function () { statusFilter.value = ''; } });
      }
      if (mobileFilterBadge) {
        mobileFilterBadge.textContent = String(active.length);
        mobileFilterBadge.hidden = active.length === 0;
      }
      if ($('active-filters-summary')) {
        $('active-filters-summary').textContent =
          'Affichage de ' + filteredCount + ' sur ' + agents.length + ' agents • ' +
          (active.length ? active.length + ' filtre(s) actif(s) :' : 'Aucun filtre actif');
      }
      if (!chipsEl) return;
      chipsEl.innerHTML = '';
      active.forEach(function (f) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-primary-container border border-primary-blue/25 text-primary-navy hover:bg-light-secondary-container text-caption';
        btn.innerHTML = '<span>' + esc(f.label) + '</span><span class="material-symbols-outlined text-sm" aria-hidden="true">close</span>';
        btn.addEventListener('click', function () {
          f.clear();
          currentPage = 1;
          render();
        });
        chipsEl.appendChild(btn);
      });
    }

    function render() {
      var actCount = agents.filter(function (a) { return a.actif; }).length;
      if ($('summary-active-count')) $('summary-active-count').textContent = actCount + (actCount > 1 ? ' Actifs' : ' Actif');
      if ($('summary-inactive-count')) $('summary-inactive-count').textContent = (agents.length - actCount) + ((agents.length - actCount) > 1 ? ' Inactifs' : ' Inactif');

      var q = ((searchEl && searchEl.value) || '').trim().toLowerCase();
      var fs = srvFilter ? srvFilter.value : '';
      var fst = statusFilter ? statusFilter.value : '';
      var list = agents.filter(function (a) {
        var full = ((a.prenom || '') + ' ' + (a.nom || '') + ' ' + (a.email || '')).toLowerCase();
        if (q && full.indexOf(q) < 0) return false;
        if (fs && String(a.idService) !== String(fs)) return false;
        if (fst === 'Active' && !a.actif) return false;
        if (fst === 'Inactive' && a.actif) return false;
        return true;
      });

      var sortVal = sortEl ? sortEl.value : 'name-asc';
      list.sort(function (a, b) {
        var na = ((a.prenom || '') + ' ' + (a.nom || '')).trim();
        var nb = ((b.prenom || '') + ' ' + (b.nom || '')).trim();
        var sa = (servicesById[a.idService] && servicesById[a.idService].nom) || '';
        var sb = (servicesById[b.idService] && servicesById[b.idService].nom) || '';
        if (sortVal === 'name-asc') return na.localeCompare(nb);
        if (sortVal === 'name-desc') return nb.localeCompare(na);
        if (sortVal === 'service-asc') return sa.localeCompare(sb);
        if (sortVal === 'status-asc') return Number(b.actif) - Number(a.actif);
        return 0;
      });

      renderChips(list.length);

      var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      var startIdx = (currentPage - 1) * PAGE_SIZE;
      var pageItems = list.slice(startIdx, startIdx + PAGE_SIZE);

      if ($('pagination-summary')) {
        $('pagination-summary').textContent = list.length
          ? ((startIdx + 1) + '–' + (startIdx + pageItems.length) + ' sur ' + list.length + ' agents')
          : '0 agent';
      }
      if ($('page-indicator')) $('page-indicator').textContent = list.length ? ('Page ' + currentPage + ' / ' + totalPages) : 'Page 0 / 0';
      if (prevBtn) prevBtn.disabled = currentPage <= 1 || !list.length;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages || !list.length;
      if (emptyEl) emptyEl.hidden = list.length > 0;

      if (tbody) {
        tbody.innerHTML = pageItems.map(function (a) {
          var srv = servicesById[a.idService];
          return '<tr class="hover:bg-light-surface-variant/60">' +
            '<td class="px-sm lg:px-md py-md text-label-lg text-primary-navy whitespace-nowrap">' + esc((a.prenom || '') + ' ' + (a.nom || '')) + '</td>' +
            '<td class="px-sm lg:px-md py-md text-body-md text-light-on-surface-variant break-all">' + esc(a.email) + '</td>' +
            '<td class="px-sm lg:px-md py-md text-label-md text-primary-navy whitespace-nowrap">' + esc(srv ? srv.nom : ('Service #' + a.idService)) + '</td>' +
            '<td class="px-sm lg:px-md py-md whitespace-nowrap">' + statusBadgeHtml(a.actif) + '</td>' +
            '<td class="px-sm lg:px-md py-md text-right whitespace-nowrap">' +
              '<div class="inline-flex items-center justify-end gap-xs">' +
                '<button type="button" data-agt-view="' + a.id + '" class="min-h-[40px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant text-label-md">Détails</button>' +
                '<button type="button" data-agt-toggle="' + a.id + '" class="min-h-[40px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant text-label-md">' + (a.actif ? 'Désactiver' : 'Activer') + '</button>' +
              '</div>' +
            '</td>' +
          '</tr>';
        }).join('');
      }
      if (mobileEl) {
        mobileEl.innerHTML = pageItems.map(function (a) {
          var srv = servicesById[a.idService];
          return '<article class="p-lg space-y-sm">' +
            '<p class="text-card-title text-primary-navy">' + esc((a.prenom || '') + ' ' + (a.nom || '')) + '</p>' +
            '<p class="text-body-md text-light-on-surface-variant break-all">' + esc(a.email) + '</p>' +
            '<p class="text-caption text-primary-navy">Service : <strong>' + esc(srv ? srv.nom : ('Service #' + a.idService)) + '</strong></p>' +
            '<div>' + statusBadgeHtml(a.actif) + '</div>' +
            '<div class="grid grid-cols-2 gap-xs pt-xs">' +
              '<button type="button" data-agt-view="' + a.id + '" class="min-h-[44px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">Détails</button>' +
              '<button type="button" data-agt-toggle="' + a.id + '" class="min-h-[44px] px-sm rounded-DEFAULT border border-border-default bg-surface text-primary-navy text-label-md">' + (a.actif ? 'Désactiver' : 'Activer') + '</button>' +
            '</div>' +
          '</article>';
        }).join('');
      }
      document.querySelectorAll('[data-agt-view]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-agt-view'));
          var found = agents.find(function (x) { return x.id === id; });
          if (found) openDetailsDrawer(found);
        });
      });
      document.querySelectorAll('[data-agt-toggle]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = Number(this.getAttribute('data-agt-toggle'));
          toggleTarget = agents.find(function (x) { return x.id === id; });
          if ($('toggle-agent-message') && toggleTarget) {
            $('toggle-agent-message').textContent = (toggleTarget.actif ? 'Désactiver ' : 'Activer ') + toggleTarget.prenom + ' ' + toggleTarget.nom + ' ?';
          }
          openDlg('dialog-toggle-agent');
        });
      });
    }

    function load() {
      Promise.all([
        window.civitrack.call('admin.agents', {}),
        window.civitrack.call('services.list', {})
      ]).then(function (arr) {
        agents = Array.isArray(arr[0]) ? arr[0] : [];
        var services = Array.isArray(arr[1]) ? arr[1] : [];
        servicesById = {};
        services.forEach(function (s) { servicesById[s.id] = s; });
        var opts = services.map(function (s) { return '<option value="' + s.id + '">' + esc(s.nom) + '</option>'; }).join('');
        if (srvSelect) srvSelect.innerHTML = '<option value="">Sélectionnez un service...</option>' + opts;
        if (srvFilter) srvFilter.innerHTML = '<option value="">Tous les services</option>' + opts;
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement agents', true); });
    }

    if (openCreateBtn) openCreateBtn.addEventListener('click', function () {
      if ($('agent-name-error')) $('agent-name-error').hidden = true;
      if ($('agent-email-error')) $('agent-email-error').hidden = true;
      if ($('agent-service-error')) $('agent-service-error').hidden = true;
      openDlg('dialog-agent-form');
    });

    if (formAgent) {
      formAgent.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var full = ($('agent-name-input') && $('agent-name-input').value || '').trim();
        var email = ($('agent-email-input') && $('agent-email-input').value || '').trim();
        var srvVal = srvSelect ? srvSelect.value : '';
        var badName = !full;
        var badEmail = !email || email.indexOf('@') < 1 || email.indexOf('.', email.indexOf('@')) < 0;
        var badSrv = !srvVal;
        if ($('agent-name-error')) $('agent-name-error').hidden = !badName;
        if ($('agent-email-error')) $('agent-email-error').hidden = !badEmail;
        if ($('agent-service-error')) $('agent-service-error').hidden = !badSrv;
        if (badName || badEmail || badSrv) return;

        var parts = full.split(/\s+/);
        var prenom = parts[0] || '';
        var nom = parts.length > 1 ? parts.slice(1).join(' ') : prenom;
        window.civitrack.call('admin.agents.create', {
          prenom: prenom,
          nom: nom,
          email: email,
          idService: Number(srvVal)
        }).then(function () {
          closeDlg('dialog-agent-form');
          formAgent.reset();
          showToast('Agent créé via procédure sécurisée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur création agent', true); });
      });
    }
    if (formToggle) {
      formToggle.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!toggleTarget) return;
        window.civitrack.call('admin.agents.toggle', {
          idAgent: toggleTarget.id,
          actif: !toggleTarget.actif
        }).then(function () {
          closeDlg('dialog-toggle-agent');
          showToast('Statut de l\'agent mis à jour.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur modification statut', true); });
      });
    }
    [sortEl, srvFilter, statusFilter].forEach(function (el) {
      if (el) el.addEventListener('change', function () { currentPage = 1; render(); });
    });
    if (searchEl) searchEl.addEventListener('input', function () { currentPage = 1; render(); });
    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', function () {
      if (agents.length === 0) openDlg('dialog-agent-form');
      else resetAllFilters();
    });
    if (prevBtn) prevBtn.addEventListener('click', function () { if (currentPage > 1) { currentPage--; render(); } });
    if (nextBtn) nextBtn.addEventListener('click', function () { currentPage++; render(); });
    load();
  };

  /* --- ADMIN: GEOGRAPHIC ZONES D8 --- */
  HANDLERS.geographic_zones_management_d8 = function () {
    var listEl = $('zones-list');
    var nameFilter = cloneClean($('filter-name'));
    var areaFilter = cloneClean($('filter-area'));
    var zoneForm = cloneClean($('zone-form'));
    var areaSelect = $('zone-area-select');
    var openCreateBtn = cloneClean($('open-create-zone-btn'));
    var emptyCreateBtn = cloneClean($('empty-create-zone-btn'));
    var dlgCloseBtn = cloneClean($('zone-dialog-close-btn'));
    var dlgCancelBtn = cloneClean($('zone-dialog-cancel-btn'));
    var resetBtn = cloneClean($('reset-filters-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-filters-btn'));
    var selEditBtn = cloneClean($('selected-zone-edit-btn'));
    var zoomInBtn = cloneClean($('map-zoom-in'));
    var zoomOutBtn = cloneClean($('map-zoom-out'));
    var zoomResetBtn = cloneClean($('map-zoom-reset'));
    var viewportGroup = $('map-viewport-group');
    var polygonsLayer = $('map-polygons-layer');

    var zones = [];
    var services = [];
    var selectedZoneId = null;
    var mapZoom = 1;

    var typeOpts = Object.keys(ZONE_TYPE_LABELS).map(function (k) {
      return '<option value="' + k + '">' + esc(ZONE_TYPE_LABELS[k]) + '</option>';
    }).join('');
    if (areaSelect) areaSelect.innerHTML = typeOpts;
    if (areaFilter) areaFilter.innerHTML = '<option value="">Tous les types</option>' + typeOpts;

    function applyZoom(delta, reset) {
      mapZoom = reset ? 1 : Math.max(0.75, Math.min(1.6, mapZoom + delta));
      if (viewportGroup) viewportGroup.style.transform = 'scale(' + mapZoom.toFixed(2) + ')';
    }
    if (zoomInBtn) zoomInBtn.addEventListener('click', function () { applyZoom(0.15, false); });
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', function () { applyZoom(-0.15, false); });
    if (zoomResetBtn) zoomResetBtn.addEventListener('click', function () { applyZoom(0, true); });

    function renderSelectedBanner(z) {
      if (!z) return;
      if ($('selected-zone-name')) $('selected-zone-name').textContent = z.nom || 'Zone';
      if ($('selected-zone-area')) $('selected-zone-area').textContent = (ZONE_TYPE_LABELS[z.typeZone] || z.typeZone) + (z.codePostal ? ' • ' + z.codePostal : '');
      var srvWrap = $('selected-zone-services');
      if (srvWrap) {
        var linked = services.filter(function (s) {
          return Array.isArray(s.zoneIds) && s.zoneIds.map(Number).indexOf(Number(z.id)) >= 0;
        });
        srvWrap.innerHTML = linked.length
          ? linked.map(function (s) {
              return '<span class="px-sm py-0.5 rounded-full bg-surface border border-border-default text-caption text-primary-navy">' + esc(s.nom) + '</span>';
            }).join('')
          : '<span class="text-caption text-light-on-surface-variant">Aucun service affecté</span>';
      }
    }

    function renderMapPolygons(filtered) {
      if (!polygonsLayer) return;
      var svgNS = 'http://www.w3.org/2000/svg';
      polygonsLayer.innerHTML = '';
      var cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, filtered.length))));
      var cellW = 680 / cols;
      var cellH = 400 / Math.max(1, Math.ceil(filtered.length / cols));
      filtered.forEach(function (z, idx) {
        var col = idx % cols;
        var row = Math.floor(idx / cols);
        var x = 60 + col * cellW + 10;
        var y = 55 + row * cellH + 10;
        var w = Math.max(70, cellW - 24);
        var h = Math.max(60, cellH - 24);
        var isSel = z.id === selectedZoneId;

        var g = document.createElementNS(svgNS, 'g');
        g.style.cursor = 'pointer';
        var rect = document.createElementNS(svgNS, 'rect');
        rect.setAttribute('x', x); rect.setAttribute('y', y);
        rect.setAttribute('width', w); rect.setAttribute('height', h);
        rect.setAttribute('rx', '10');
        rect.setAttribute('fill', isSel ? 'rgba(40,120,200,0.22)' : 'rgba(32,166,154,0.14)');
        rect.setAttribute('stroke', isSel ? '#2878C8' : '#64748B');
        rect.setAttribute('stroke-width', isSel ? '3' : '1.5');
        g.appendChild(rect);

        var label = document.createElementNS(svgNS, 'text');
        label.setAttribute('x', x + w / 2);
        label.setAttribute('y', y + h / 2);
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('font-family', 'Lato, sans-serif');
        label.setAttribute('font-size', '12');
        label.setAttribute('font-weight', isSel ? '700' : '600');
        label.setAttribute('fill', '#142D4E');
        label.textContent = z.nom;
        g.appendChild(label);

        g.addEventListener('click', function () {
          selectedZoneId = z.id;
          render();
        });
        polygonsLayer.appendChild(g);
      });
    }

    function render() {
      var q = ((nameFilter && nameFilter.value) || '').trim().toLowerCase();
      var tp = areaFilter ? areaFilter.value : '';
      var filtered = zones.filter(function (z) {
        if (q && (z.nom || '').toLowerCase().indexOf(q) < 0) return false;
        if (tp && z.typeZone !== tp) return false;
        return true;
      });
      if (!selectedZoneId || !filtered.some(function (z) { return z.id === selectedZoneId; })) {
        selectedZoneId = filtered.length ? filtered[0].id : (zones.length ? zones[0].id : null);
      }
      if ($('summary-zone-count')) $('summary-zone-count').textContent = String(zones.length);
      if ($('list-count-badge')) $('list-count-badge').textContent = String(filtered.length);
      if ($('empty-state-no-zones')) $('empty-state-no-zones').hidden = zones.length > 0;
      if ($('empty-state-filtered')) $('empty-state-filtered').hidden = !(zones.length > 0 && filtered.length === 0);

      var selZone = zones.find(function (z) { return z.id === selectedZoneId; }) || null;
      renderSelectedBanner(selZone);
      renderMapPolygons(filtered);

      if (listEl) {
        listEl.innerHTML = filtered.map(function (z) {
          var isSel = z.id === selectedZoneId;
          return '<button type="button" data-select-zone="' + z.id + '" class="w-full text-left p-md rounded-DEFAULT border flex items-center justify-between gap-md transition-colors ' +
            (isSel ? 'border-primary-blue bg-light-primary-container/50' : 'border-border-subtle bg-surface hover:bg-light-surface-variant') + '">' +
            '<div><p class="text-label-lg text-primary-navy">' + esc(z.nom) + '</p><p class="text-caption text-light-on-surface-variant">' + esc(ZONE_TYPE_LABELS[z.typeZone] || z.typeZone) + (z.codePostal ? ' • ' + esc(z.codePostal) : '') + '</p></div>' +
            '<span class="font-stat text-caption text-light-on-surface-variant">#' + z.id + '</span>' +
          '</button>';
        }).join('');
        listEl.querySelectorAll('[data-select-zone]').forEach(function (b) {
          b.addEventListener('click', function () {
            selectedZoneId = Number(this.getAttribute('data-select-zone'));
            render();
          });
        });
      }
    }

    function load() {
      Promise.all([
        window.civitrack.call('zones.list', {}),
        window.civitrack.call('services.list', {}).catch(function () { return []; })
      ]).then(function (arr) {
        zones = Array.isArray(arr[0]) ? arr[0] : [];
        services = Array.isArray(arr[1]) ? arr[1] : [];
        render();
      }).catch(function (err) { showToast(err.message || 'Erreur chargement zones', true); });
    }

    [openCreateBtn, emptyCreateBtn].forEach(function (b) {
      if (b) b.addEventListener('click', function () {
        if ($('zone-name-error')) $('zone-name-error').hidden = true;
        openDlg('zone-form-dialog');
      });
    });
    [dlgCloseBtn, dlgCancelBtn].forEach(function (b) {
      if (b) b.addEventListener('click', function () { closeDlg('zone-form-dialog'); });
    });
    if (selEditBtn) {
      selEditBtn.addEventListener('click', function () {
        window.civitrack.navigate('/admin/services');
      });
    }
    function resetFilters() {
      if (nameFilter) nameFilter.value = '';
      if (areaFilter) areaFilter.value = '';
      render();
    }
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetFilters);

    if (zoneForm) {
      zoneForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var nom = ($('zone-name-input') && $('zone-name-input').value || '').trim();
        if (!nom) {
          if ($('zone-name-error')) $('zone-name-error').hidden = false;
          return;
        }
        window.civitrack.call('admin.zones.create', {
          nom: nom,
          typeZone: areaSelect ? areaSelect.value : 'QUARTIER'
        }).then(function (created) {
          if (created && created.id) selectedZoneId = created.id;
          closeDlg('zone-form-dialog');
          zoneForm.reset();
          showToast('Zone géographique créée.');
          load();
        }).catch(function (err) { showToast(err.message || 'Erreur création zone', true); });
      });
    }
    if (nameFilter) nameFilter.addEventListener('input', render);
    if (areaFilter) areaFilter.addEventListener('change', render);
    load();
  };

  /* --- ADMIN: GLOBAL STATS D9 --- */
  HANDLERS.global_statistics_d9 = function () {
    var periodEl = cloneClean($('filter-period'));
    var catEl = cloneClean($('filter-category'));
    var zoneEl = cloneClean($('filter-zone'));
    var srvEl = cloneClean($('filter-service'));
    var applyBtn = cloneClean($('apply-filters-btn'));
    var resetBtn = cloneClean($('reset-filters-btn'));
    var emptyResetBtn = cloneClean($('empty-reset-btn'));
    var exportBtn = cloneClean($('export-report-btn'));
    var exportCloseBtn = cloneClean($('export-close-btn'));
    var exportDoneBtn = cloneClean($('export-done-btn'));

    var stats = {};
    var reports = [];
    var services = [];
    var zones = [];
    var zonesById = {};
    var servicesById = {};

    var PERIOD_NAMES = {
      all: 'Toutes les périodes',
      '30d': '30 derniers jours',
      '90d': '90 derniers jours',
      ytd: 'Année en cours',
      'prev-q': 'Trimestre précédent'
    };

    function matchesPeriod(r, pVal) {
      if (!pVal || pVal === 'all') return true;
      var d = parseDate(r.dateCreation);
      if (!d) return false;
      var now = new Date();
      var diffDays = (now.getTime() - d.getTime()) / 86400000;
      if (pVal === '30d') return diffDays <= 30;
      if (pVal === '90d') return diffDays <= 90;
      if (pVal === 'ytd') return d.getFullYear() === now.getFullYear();
      if (pVal === 'prev-q') return diffDays > 90 && diffDays <= 180;
      return true;
    }

    function matchesService(r, srvId) {
      if (!srvId) return true;
      if (r.idService != null && String(r.idService) === String(srvId)) return true;
      var s = servicesById[srvId];
      if (!s) return false;
      var comps = Array.isArray(s.competences) ? s.competences : [];
      var zids = Array.isArray(s.zoneIds) ? s.zoneIds.map(Number) : [];
      var compOk = !comps.length || comps.indexOf(r.typeProbleme) >= 0;
      var zoneOk = !zids.length || zids.indexOf(Number(r.idZone)) >= 0;
      return compOk && zoneOk;
    }

    function getFiltered() {
      var pVal = periodEl ? periodEl.value : 'all';
      var cVal = catEl ? catEl.value : '';
      var zVal = zoneEl ? zoneEl.value : '';
      var sVal = srvEl ? srvEl.value : '';
      return reports.filter(function (r) {
        if (!matchesPeriod(r, pVal)) return false;
        if (cVal && r.typeProbleme !== cVal) return false;
        if (zVal && String(r.idZone) !== String(zVal)) return false;
        if (!matchesService(r, sVal)) return false;
        return true;
      });
    }

    function renderChips() {
      var chipsEl = $('active-filter-chips');
      if (!chipsEl) return;
      chipsEl.innerHTML = '';
      var pVal = periodEl ? periodEl.value : 'all';
      var chips = [{ label: 'Période : ' + (PERIOD_NAMES[pVal] || pVal), clearable: false }];
      if (catEl && catEl.value) chips.push({ label: 'Catégorie : ' + typeLabel(catEl.value), clearable: true, el: catEl });
      if (zoneEl && zoneEl.value) {
        var zObj = zonesById[zoneEl.value];
        chips.push({ label: 'Zone : ' + (zObj ? zObj.nom : zoneEl.value), clearable: true, el: zoneEl });
      }
      if (srvEl && srvEl.value) {
        var sObj = servicesById[srvEl.value];
        chips.push({ label: 'Service : ' + (sObj ? sObj.nom : srvEl.value), clearable: true, el: srvEl });
      }
      chips.forEach(function (c) {
        if (c.clearable) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inline-flex items-center gap-xs px-sm py-xs rounded-full bg-light-primary-container border border-primary-blue/30 text-primary-navy text-label-md';
          btn.innerHTML = '<span>' + esc(c.label) + '</span><span class="material-symbols-outlined text-sm" aria-hidden="true">close</span>';
          btn.addEventListener('click', function () { c.el.value = ''; render(); });
          chipsEl.appendChild(btn);
        } else {
          var sp = document.createElement('span');
          sp.className = 'inline-flex items-center px-sm py-xs rounded-full bg-light-surface-variant border border-border-subtle text-primary-navy text-label-md';
          sp.textContent = c.label;
          chipsEl.appendChild(sp);
        }
      });
    }

    function renderBarSvg(filtered) {
      var svg = $('chart-reports-bar');
      if (!svg) return;
      var svgNS = 'http://www.w3.org/2000/svg';
      svg.innerHTML = '';

      var buckets = [
        { label: 'En attente', cur: filtered.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; }).length, prev: 0 },
        { label: 'Validés', cur: filtered.filter(function (r) { return r.statut === 'VALIDE' || r.statut === 'AFFECTE_AU_SERVICE_COMPETENT'; }).length, prev: 0 },
        { label: 'En cours', cur: filtered.filter(function (r) { return r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION'; }).length, prev: 0 },
        { label: 'Résolus', cur: filtered.filter(function (r) { return r.statut === 'RESOLU'; }).length, prev: 0 }
      ];
      var maxVal = Math.max(4, Math.max.apply(null, buckets.map(function (b) { return b.cur; })));
      var chartH = 155, baseY = 185, leftX = 48, plotW = 470;

      for (var g = 0; g <= 4; g++) {
        var y = baseY - (chartH * g / 4);
        var line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', leftX); line.setAttribute('y1', y);
        line.setAttribute('x2', leftX + plotW); line.setAttribute('y2', y);
        line.setAttribute('stroke', '#E2E8F0'); line.setAttribute('stroke-width', '1');
        svg.appendChild(line);

        var tick = document.createElementNS(svgNS, 'text');
        tick.setAttribute('x', leftX - 8); tick.setAttribute('y', y + 4);
        tick.setAttribute('text-anchor', 'end'); tick.setAttribute('font-family', 'Red Hat Mono, monospace');
        tick.setAttribute('font-size', '11'); tick.setAttribute('fill', '#64748B');
        tick.textContent = String(Math.round((maxVal * g) / 4));
        svg.appendChild(tick);
      }

      var groupW = plotW / buckets.length;
      buckets.forEach(function (d, idx) {
        var cx = leftX + idx * groupW + groupW / 2;
        var barW = 36;
        var curH = (d.cur / maxVal) * chartH;
        var rCur = document.createElementNS(svgNS, 'rect');
        rCur.setAttribute('x', cx - barW / 2);
        rCur.setAttribute('y', baseY - curH);
        rCur.setAttribute('width', barW);
        rCur.setAttribute('height', Math.max(2, curH));
        rCur.setAttribute('rx', '4');
        rCur.setAttribute('fill', '#2878C8');
        svg.appendChild(rCur);

        var valTxt = document.createElementNS(svgNS, 'text');
        valTxt.setAttribute('x', cx);
        valTxt.setAttribute('y', baseY - curH - 6);
        valTxt.setAttribute('text-anchor', 'middle');
        valTxt.setAttribute('font-family', 'Red Hat Mono, monospace');
        valTxt.setAttribute('font-size', '11');
        valTxt.setAttribute('font-weight', '700');
        valTxt.setAttribute('fill', '#142D4E');
        valTxt.textContent = String(d.cur);
        svg.appendChild(valTxt);

        var lblTxt = document.createElementNS(svgNS, 'text');
        lblTxt.setAttribute('x', cx);
        lblTxt.setAttribute('y', baseY + 22);
        lblTxt.setAttribute('text-anchor', 'middle');
        lblTxt.setAttribute('font-family', 'Lato, sans-serif');
        lblTxt.setAttribute('font-size', '12');
        lblTxt.setAttribute('fill', '#475569');
        lblTxt.textContent = d.label;
        svg.appendChild(lblTxt);
      });
    }

    function renderLineSvg(filtered) {
      var svg = $('chart-resolution-line');
      if (!svg) return;
      var svgNS = 'http://www.w3.org/2000/svg';
      svg.innerHTML = '';

      var resolvedItems = filtered.filter(function (r) { return r.statut === 'RESOLU'; });
      var pts = [];
      if (resolvedItems.length) {
        pts = resolvedItems.slice(-4).map(function (r, idx) {
          var d1 = parseDate(r.dateCreation);
          var d2 = parseDate(r.dateDecision || r.dateModification || r.dateCreation);
          var days = (d1 && d2) ? Math.max(0.1, (d2.getTime() - d1.getTime()) / 86400000) : 0.5;
          return { label: r.reference ? r.reference.slice(-4) : ('#' + (idx + 1)), val: +days.toFixed(1) };
        });
      } else {
        pts = [{ label: 'S1', val: 0 }, { label: 'S2', val: 0 }, { label: 'S3', val: 0 }];
      }

      var vals = pts.map(function (p) { return p.val; });
      var minV = Math.max(0, Math.floor(Math.min.apply(null, vals)));
      var maxV = Math.max(minV + 1, Math.ceil(Math.max.apply(null, vals) + 0.5));
      if ($('resolution-range-label')) {
        $('resolution-range-label').textContent = resolvedItems.length
          ? ('Étendue : ' + Math.min.apply(null, vals) + ' j – ' + Math.max.apply(null, vals) + ' j')
          : 'Aucun dossier résolu';
      }

      var chartH = 155, baseY = 185, leftX = 48, plotW = 460;
      for (var g = 0; g <= 4; g++) {
        var y = baseY - (chartH * g / 4);
        var line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', leftX); line.setAttribute('y1', y);
        line.setAttribute('x2', leftX + plotW); line.setAttribute('y2', y);
        line.setAttribute('stroke', '#E2E8F0'); line.setAttribute('stroke-width', '1');
        svg.appendChild(line);

        var tick = document.createElementNS(svgNS, 'text');
        tick.setAttribute('x', leftX - 8); tick.setAttribute('y', y + 4);
        tick.setAttribute('text-anchor', 'end'); tick.setAttribute('font-family', 'Red Hat Mono, monospace');
        tick.setAttribute('font-size', '11'); tick.setAttribute('fill', '#64748B');
        tick.textContent = (minV + ((maxV - minV) * g / 4)).toFixed(1) + 'j';
        svg.appendChild(tick);
      }

      var stepX = pts.length > 1 ? (plotW - 44) / (pts.length - 1) : 0;
      var coords = pts.map(function (p, i) {
        var x = (leftX + 24) + (pts.length > 1 ? i * stepX : (plotW - 44) / 2);
        var y = baseY - ((p.val - minV) / (maxV - minV)) * chartH;
        return [Math.round(x), Math.round(y), p.val, p.label];
      });

      var polyline = document.createElementNS(svgNS, 'polyline');
      polyline.setAttribute('points', coords.map(function (c) { return c[0] + ',' + c[1]; }).join(' '));
      polyline.setAttribute('fill', 'none'); polyline.setAttribute('stroke', '#20A69A');
      polyline.setAttribute('stroke-width', '3'); polyline.setAttribute('stroke-linecap', 'round');
      polyline.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(polyline);

      coords.forEach(function (c) {
        var dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', c[0]); dot.setAttribute('cy', c[1]); dot.setAttribute('r', '5');
        dot.setAttribute('fill', '#FFFFFF'); dot.setAttribute('stroke', '#20A69A'); dot.setAttribute('stroke-width', '3');
        svg.appendChild(dot);

        var txt = document.createElementNS(svgNS, 'text');
        txt.setAttribute('x', c[0]); txt.setAttribute('y', c[1] - 11);
        txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('font-family', 'Red Hat Mono, monospace');
        txt.setAttribute('font-size', '11'); txt.setAttribute('font-weight', '700'); txt.setAttribute('fill', '#142D4E');
        txt.textContent = c[2] + 'j';
        svg.appendChild(txt);

        var lbl = document.createElementNS(svgNS, 'text');
        lbl.setAttribute('x', c[0]); lbl.setAttribute('y', baseY + 22);
        lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-family', 'Lato, sans-serif');
        lbl.setAttribute('font-size', '12'); lbl.setAttribute('fill', '#475569');
        lbl.textContent = c[3];
        svg.appendChild(lbl);
      });
    }

    function render() {
      renderChips();
      var filtered = getFiltered();
      var hasFilters = Boolean((catEl && catEl.value) || (zoneEl && zoneEl.value) || (srvEl && srvEl.value) || (periodEl && periodEl.value !== 'all'));

      if (filtered.length === 0) {
        if ($('analytics-content')) $('analytics-content').hidden = true;
        if ($('stats-empty-state')) $('stats-empty-state').hidden = false;
        return;
      }
      if ($('analytics-content')) $('analytics-content').hidden = false;
      if ($('stats-empty-state')) $('stats-empty-state').hidden = true;

      var total = (!hasFilters && stats.total != null) ? Number(stats.total) : filtered.length;
      var pending = filtered.filter(function (r) { return r.statut === 'EN_ATTENTE_VALIDATION'; }).length;
      var resolvedList = filtered.filter(function (r) { return r.statut === 'RESOLU'; });
      var resolved = resolvedList.length;
      var rejected = filtered.filter(function (r) { return r.statut === 'REJETE' || r.statut === 'DOUBLON'; }).length;
      var inProg = filtered.filter(function (r) {
        return r.statut === 'VALIDE' || r.statut === 'AFFECTE_AU_SERVICE_COMPETENT' ||
          r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION';
      }).length;
      var activeInterventions = filtered.filter(function (r) {
        return r.statut === 'INTERVENTION_PROGRAMMEE' || r.statut === 'EN_COURS_INTERVENTION';
      }).length;

      var avgDays = '—';
      if (resolvedList.length) {
        var sumDays = resolvedList.reduce(function (acc, r) {
          var d1 = parseDate(r.dateCreation);
          var d2 = parseDate(r.dateDecision || r.dateModification || r.dateCreation);
          return acc + ((d1 && d2) ? Math.max(0, (d2.getTime() - d1.getTime()) / 86400000) : 0);
        }, 0);
        avgDays = (sumDays / resolvedList.length).toFixed(1) + ' j';
      }

      var rate = total ? Math.round((resolved / total) * 100) : 0;
      var activeServices = services.filter(function (s) { return s.actif; });

      if ($('kpi-reports-val')) $('kpi-reports-val').textContent = String(total);
      if ($('kpi-reports-sub')) $('kpi-reports-sub').textContent = resolved + ' résolu(s) sur ' + total;
      if ($('kpi-resolution-val')) $('kpi-resolution-val').textContent = avgDays;
      if ($('kpi-interventions-val')) $('kpi-interventions-val').textContent = String(activeInterventions + resolved);
      if ($('kpi-interventions-sub')) $('kpi-interventions-sub').textContent = activeInterventions + ' en cours / planifiée(s)';
      if ($('kpi-services-val')) $('kpi-services-val').textContent = rate + '%';
      if ($('kpi-services-sub')) $('kpi-services-sub').textContent = 'Taux de résolution (' + activeServices.length + ' services actifs)';

      renderBarSvg(filtered);
      renderLineSvg(filtered);

      if ($('signalement-status-row')) {
        var sigItems = [
          { label: 'En attente', count: pending, bg: 'bg-status-new-bg', border: 'border-status-new-border', text: 'text-status-new' },
          { label: 'En traitement', count: inProg, bg: 'bg-status-in-progress-bg', border: 'border-status-in-progress-border', text: 'text-status-in-progress' },
          { label: 'Résolu', count: resolved, bg: 'bg-status-resolved-bg', border: 'border-status-resolved-border', text: 'text-status-resolved' },
          { label: 'Clôturé sans suite', count: rejected, bg: 'bg-status-rejected-bg', border: 'border-status-rejected-border', text: 'text-status-rejected' }
        ];
        $('signalement-status-row').innerHTML = sigItems.map(function (st) {
          return '<div class="px-sm py-xs rounded-DEFAULT border ' + st.bg + ' ' + st.border + ' flex items-center justify-between gap-xs">' +
            '<span class="text-caption ' + st.text + '">' + st.label + '</span>' +
            '<span class="font-stat text-label-md ' + st.text + ' tabular-nums">' + st.count + '</span>' +
          '</div>';
        }).join('');
      }

      var cntProg = filtered.filter(function (r) { return r.statut === 'INTERVENTION_PROGRAMMEE'; }).length;
      var cntRun = filtered.filter(function (r) { return r.statut === 'EN_COURS_INTERVENTION'; }).length;
      var cntAff = filtered.filter(function (r) { return r.statut === 'AFFECTE_AU_SERVICE_COMPETENT'; }).length;
      var intItems = [
        { label: 'Résolu / Terminé', count: resolved, color: 'bg-secondary-teal' },
        { label: 'En intervention', count: cntRun, color: 'bg-primary-blue' },
        { label: 'Planifiée', count: cntProg, color: 'bg-primary-navy' },
        { label: 'Affecté (en attente)', count: cntAff, color: 'bg-border-strong' }
      ];
      var intTotal = intItems.reduce(function (s, it) { return s + it.count; }, 0);
      if ($('intervention-segmented-bar')) {
        $('intervention-segmented-bar').innerHTML = intItems.map(function (it) {
          var pct = intTotal > 0 ? (it.count / intTotal) * 100 : 0;
          return '<div class="' + it.color + ' h-full" style="width:' + pct.toFixed(1) + '%" title="' + esc(it.label + ': ' + it.count) + '"></div>';
        }).join('');
      }
      if ($('intervention-status-list')) {
        $('intervention-status-list').innerHTML = intItems.map(function (it) {
          var pct = intTotal > 0 ? Math.round((it.count / intTotal) * 100) : 0;
          return '<div class="py-sm flex items-center justify-between gap-md">' +
            '<div class="flex items-center gap-sm min-w-0">' +
              '<span class="w-3 h-3 rounded-full ' + it.color + ' shrink-0" aria-hidden="true"></span>' +
              '<span class="text-body-md text-primary-navy truncate">' + esc(it.label) + '</span>' +
            '</div>' +
            '<div class="flex items-center gap-md shrink-0">' +
              '<span class="font-stat text-label-md text-primary-navy tabular-nums">' + it.count + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums w-10 text-right">' + pct + '%</span>' +
            '</div>' +
          '</div>';
        }).join('');
      }
      if ($('intervention-total-footer')) $('intervention-total-footer').textContent = String(intTotal);

      if ($('dist-category-list')) {
        var catRows = Object.keys(TYPE_LABELS).map(function (k) {
          return { name: TYPE_LABELS[k], val: filtered.filter(function (r) { return r.typeProbleme === k; }).length };
        }).sort(function (a, b) { return b.val - a.val; });
        $('dist-category-list').innerHTML = catRows.map(function (item) {
          var pct = filtered.length ? Math.round((item.val / filtered.length) * 100) : 0;
          return '<div class="space-y-xs"><div class="flex justify-between text-caption"><span class="text-body-md text-primary-navy truncate">' + esc(item.name) + '</span><span class="font-stat text-label-md text-primary-navy">' + item.val + ' (' + pct + '%)</span></div><div class="h-2 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full rounded-full bg-primary-blue" style="width:' + pct + '%"></div></div></div>';
        }).join('');
      }

      if ($('dist-zone-list')) {
        var zoneRows = zones.map(function (z) {
          return { name: z.nom, val: filtered.filter(function (r) { return r.idZone === z.id; }).length };
        }).sort(function (a, b) { return b.val - a.val; }).slice(0, 6);
        $('dist-zone-list').innerHTML = zoneRows.map(function (item) {
          var pct = filtered.length ? Math.round((item.val / filtered.length) * 100) : 0;
          return '<div class="space-y-xs"><div class="flex justify-between text-caption"><span class="text-body-md text-primary-navy truncate">' + esc(item.name) + '</span><span class="font-stat text-label-md text-primary-navy">' + item.val + ' (' + pct + '%)</span></div><div class="h-2 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full rounded-full bg-secondary-teal" style="width:' + pct + '%"></div></div></div>';
        }).join('');
      }

      if ($('service-comparison-list')) {
        var srvRows = services.map(function (s) {
          var matched = filtered.filter(function (r) { return matchesService(r, s.id); });
          var resCnt = matched.filter(function (r) { return r.statut === 'RESOLU'; }).length;
          return { name: s.nom, total: matched.length, resolved: resCnt };
        });
        var maxSrv = Math.max(1, Math.max.apply(null, srvRows.map(function (s) { return s.total; })));
        $('service-comparison-list').innerHTML = srvRows.map(function (s) {
          var totW = Math.round((s.total / maxSrv) * 100);
          var resW = Math.round((s.resolved / maxSrv) * 100);
          return '<div class="space-y-xs">' +
            '<div class="flex items-center justify-between gap-sm">' +
              '<span class="text-label-lg text-primary-navy truncate">' + esc(s.name) + '</span>' +
              '<span class="font-stat text-caption text-light-on-surface-variant tabular-nums shrink-0">' + s.resolved + ' / ' + s.total + ' résolu(s)</span>' +
            '</div>' +
            '<div class="space-y-1">' +
              '<div class="w-full h-2.5 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full rounded-full bg-primary-navy" style="width:' + totW + '%"></div></div>' +
              '<div class="w-full h-2.5 rounded-full bg-light-surface-variant overflow-hidden"><div class="h-full rounded-full bg-secondary-teal" style="width:' + resW + '%"></div></div>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

    function resetAllFilters() {
      if (periodEl) periodEl.value = 'all';
      if (catEl) catEl.value = '';
      if (zoneEl) zoneEl.value = '';
      if (srvEl) srvEl.value = '';
      render();
    }

    Promise.all([
      window.civitrack.call('admin.stats', {}),
      window.civitrack.call('signalements.admin', {}),
      window.civitrack.call('services.list', {}),
      window.civitrack.call('zones.list', {})
    ]).then(function (arr) {
      stats = arr[0] || {};
      reports = Array.isArray(arr[1]) ? arr[1] : [];
      services = Array.isArray(arr[2]) ? arr[2] : [];
      zones = Array.isArray(arr[3]) ? arr[3] : [];
      zonesById = {};
      zones.forEach(function (z) { zonesById[z.id] = z; });
      servicesById = {};
      services.forEach(function (s) { servicesById[s.id] = s; });

      if (periodEl) {
        periodEl.innerHTML = '<option value="all" selected>Toutes les périodes</option>' +
          '<option value="30d">30 derniers jours</option>' +
          '<option value="90d">90 derniers jours</option>' +
          '<option value="ytd">Année en cours</option>' +
          '<option value="prev-q">Trimestre précédent</option>';
      }
      if (catEl) {
        catEl.innerHTML = '<option value="">Toutes catégories</option>' + Object.keys(TYPE_LABELS).map(function (k) {
          return '<option value="' + k + '">' + esc(TYPE_LABELS[k]) + '</option>';
        }).join('');
      }
      if (zoneEl) {
        zoneEl.innerHTML = '<option value="">Toutes les zones</option>' + zones.map(function (z) {
          return '<option value="' + z.id + '">' + esc(z.nom) + '</option>';
        }).join('');
      }
      if (srvEl) {
        srvEl.innerHTML = '<option value="">Tous les services</option>' + services.map(function (s) {
          return '<option value="' + s.id + '">' + esc(s.nom) + '</option>';
        }).join('');
      }

      render();
    }).catch(function (err) { showToast(err.message || 'Erreur chargement statistiques globales', true); });

    [periodEl, catEl, zoneEl, srvEl].forEach(function (el) {
      if (el) el.addEventListener('change', render);
    });
    if (applyBtn) applyBtn.addEventListener('click', render);
    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetAllFilters);
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var pName = PERIOD_NAMES[periodEl ? periodEl.value : 'all'] || 'Toutes les périodes';
        var zName = (zoneEl && zoneEl.value && zonesById[zoneEl.value]) ? zonesById[zoneEl.value].nom : 'Toutes les zones';
        var sName = (srvEl && srvEl.value && servicesById[srvEl.value]) ? servicesById[srvEl.value].nom : 'Tous les services';
        var cName = (catEl && catEl.value) ? typeLabel(catEl.value) : 'Toutes catégories';
        var filtered = getFiltered();
        var csvLines = [
          'Indicateur;Valeur',
          'Periode;"' + pName.replace(/"/g, '""') + '"',
          'Categorie;"' + cName.replace(/"/g, '""') + '"',
          'Zone;"' + zName.replace(/"/g, '""') + '"',
          'Service;"' + sName.replace(/"/g, '""') + '"',
          'Total signalements;' + (($('kpi-reports-val') && $('kpi-reports-val').textContent) || '0'),
          'Delai moyen resolution;' + (($('kpi-resolution-val') && $('kpi-resolution-val').textContent) || '—'),
          'Activite interventions;' + (($('kpi-interventions-val') && $('kpi-interventions-val').textContent) || '0'),
          'Taux de resolution;' + (($('kpi-services-val') && $('kpi-services-val').textContent) || '0%'),
          '',
          'Reference;Titre;Categorie;Statut;Priorite;DateCreation'
        ].concat(filtered.map(function (r) {
          return [
            r.reference || '',
            '"' + String(r.titre || '').replace(/"/g, '""') + '"',
            '"' + typeLabel(r.typeProbleme).replace(/"/g, '""') + '"',
            r.statut || '',
            r.priorite || r.prioriteSuggeree || '',
            r.dateCreation || ''
          ].join(';');
        }));
        var csvText = csvLines.join('\n');
        if ($('export-preview-text')) $('export-preview-text').textContent = csvText;
        try {
          var blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'civitrack-statistiques.csv';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (_) {}
        openDlg('export-dialog');
      });
    }
    if (exportCloseBtn) exportCloseBtn.addEventListener('click', function () { closeDlg('export-dialog'); });
    if (exportDoneBtn) exportDoneBtn.addEventListener('click', function () { closeDlg('export-dialog'); });
  };

  /* =====================================================================
     3. BOOTSTRAP
  ====================================================================== */
  function init() {
    bindUniversalDialogClose();
    if (!window.civitrack || typeof window.civitrack.onReady !== 'function') return;
    window.civitrack.onReady(function (ctx) {
      var sessionCtx = ctx || {};
      initShell(sessionCtx);
      var handler = HANDLERS[pageKey];
      if (typeof handler === 'function') {
        handler(sessionCtx);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
