import React, { useEffect, useRef, useState } from 'react';
import {
  ROUTES,
  homeRouteForRole,
  resolveShellMode,
  roleLabel,
  sidebarRoutesForRole,
  type EffectiveRole,
  type NavParams,
  type RouteId,
} from '../routes';
import type { Notification, Utilisateur } from '../types';
import { MaterialIcon, formatDateFr } from './ui/CivicPrimitives';

interface AppShellProps {
  user: Utilisateur | null;
  routeId: RouteId;
  notifications: Notification[];
  evaluationBannerLabel?: string | null;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AppShell({
  user,
  routeId,
  notifications,
  evaluationBannerLabel,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const effectiveRole: EffectiveRole = user ? user.role : 'VISITOR';
  const authenticated = Boolean(user);
  const mode = resolveShellMode(authenticated, effectiveRole, routeId);
  const currentRoute = ROUTES[routeId];

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [manualCollapseOverride, setManualCollapseOverride] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [publicMobileOpen, setPublicMobileOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  // Match AppShellController.java responsive auto-collapse < 1080px
  useEffect(() => {
    const syncWidth = () => {
      if (!manualCollapseOverride) {
        setSidebarCollapsed(window.innerWidth < 1080);
      }
    };
    syncWidth();
    window.addEventListener('resize', syncWidth);
    return () => window.removeEventListener('resize', syncWidth);
  }, [manualCollapseOverride]);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(ev.target as Node)) {
        setNotifDropdownOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(ev.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setNotifDropdownOpen(false);
        setProfileDropdownOpen(false);
        setMobileDrawerOpen(false);
        setPublicMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.dateLecture).length;
  const latestNotifications = [...notifications]
    .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
    .slice(0, 3);

  const displayName = user ? `${user.prenom} ${user.nom}`.trim() : 'Visiteur';
  const initials = user
    ? `${user.prenom?.[0] || ''}${user.nom?.[0] || ''}`.toUpperCase() || 'CT'
    : 'CT';
  const rLabel = roleLabel(effectiveRole);

  if (mode === 'PUBLIC') {
    const canReport = effectiveRole === 'VISITOR' || effectiveRole === 'CITOYEN';
    return (
      <div className="min-h-dvh flex flex-col bg-main-background text-light-on-surface">
        <header className="bg-surface border-b border-border-subtle sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('PUBLIC_MAP')}
                className="flex items-center gap-3 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span className="w-9 h-9 rounded-lg bg-surface border border-border-subtle p-1 flex items-center justify-center shrink-0">
                  <img
                    src="/civitrack-logo.png"
                    alt="Logo CiviTrack"
                    className="w-full h-full object-contain"
                  />
                </span>
                <span className="font-display text-base font-bold text-primary-navy">
                  CiviTrack
                </span>
              </button>

              <nav aria-label="Navigation publique" className="hidden lg:flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate('PUBLIC_MAP')}
                  className={`inline-flex items-center gap-1.5 h-16 px-1 border-b-2 text-sm transition-colors ${
                    routeId === 'PUBLIC_MAP' || routeId === 'PUBLIC_REPORT_DETAIL'
                      ? 'border-primary-blue text-primary-navy font-bold'
                      : 'border-transparent text-light-on-surface-variant hover:text-primary-navy hover:border-border-default'
                  }`}
                >
                  <MaterialIcon name="map" size={18} />
                  <span>Carte publique</span>
                </button>
                {canReport && (
                  <button
                    type="button"
                    onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
                    className={`inline-flex items-center gap-1.5 h-16 px-1 border-b-2 text-sm transition-colors ${
                      routeId === 'CREATE_REPORT_WIZARD'
                        ? 'border-primary-blue text-primary-navy font-bold'
                        : 'border-transparent text-light-on-surface-variant hover:text-primary-navy hover:border-border-default'
                    }`}
                  >
                    <MaterialIcon name="add_circle" size={18} />
                    <span>Signaler un problème</span>
                  </button>
                )}
                {canReport && (
                  <button
                    type="button"
                    onClick={() => onNavigate('ANONYMOUS_TRACK')}
                    className={`inline-flex items-center gap-1.5 h-16 px-1 border-b-2 text-sm transition-colors ${
                      routeId === 'ANONYMOUS_TRACK'
                        ? 'border-primary-blue text-primary-navy font-bold'
                        : 'border-transparent text-light-on-surface-variant hover:text-primary-navy hover:border-border-default'
                    }`}
                  >
                    <MaterialIcon name="search" size={18} />
                    <span>Suivre un signalement</span>
                  </button>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => onNavigate(homeRouteForRole(user.role))}
                  className="ct-btn-primary"
                >
                  <MaterialIcon name="dashboard" size={18} />
                  <span>Mon espace ({rLabel})</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('LOGIN')}
                    className="hidden sm:inline-flex ct-btn-secondary"
                  >
                    <MaterialIcon name="lock" size={18} />
                    <span>Se connecter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
                    className="hidden sm:inline-flex ct-btn-primary"
                  >
                    <MaterialIcon name="add_circle" size={18} />
                    <span>Signaler</span>
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Ouvrir le menu public"
                onClick={() => setPublicMobileOpen((v) => !v)}
                className="lg:hidden w-10 h-10 rounded-lg border border-border-default bg-surface flex items-center justify-center text-primary-navy"
              >
                <MaterialIcon name={publicMobileOpen ? 'close' : 'menu'} size={22} />
              </button>
            </div>
          </div>

          {publicMobileOpen && (
            <div className="lg:hidden border-t border-border-subtle bg-surface px-4 py-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setPublicMobileOpen(false);
                  onNavigate('PUBLIC_MAP');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-bold text-primary-navy hover:bg-light-surface-variant"
              >
                <MaterialIcon name="map" size={18} />
                Carte publique
              </button>
              {canReport && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPublicMobileOpen(false);
                      onNavigate('CREATE_REPORT_WIZARD');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-bold text-primary-navy hover:bg-light-surface-variant"
                  >
                    <MaterialIcon name="add_circle" size={18} />
                    Signaler un problème
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPublicMobileOpen(false);
                      onNavigate('ANONYMOUS_TRACK');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-bold text-primary-navy hover:bg-light-surface-variant"
                  >
                    <MaterialIcon name="search" size={18} />
                    Suivre un signalement
                  </button>
                </>
              )}
              {!user && (
                <div className="pt-2 border-t border-border-subtle flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPublicMobileOpen(false);
                      onNavigate('LOGIN');
                    }}
                    className="ct-btn-secondary flex-1"
                  >
                    Se connecter
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPublicMobileOpen(false);
                      onNavigate('REGISTER');
                    }}
                    className="ct-btn-primary flex-1"
                  >
                    Créer un compte
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        {evaluationBannerLabel && (
          <div className="bg-status-in-progress-bg border-b border-status-in-progress-border px-4 py-1.5 text-center">
            <span className="text-xs font-bold text-[#92400E]">{evaluationBannerLabel}</span>
          </div>
        )}

        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  // AUTHENTICATED LAYOUT (JavaFX AppShell.fxml parity)
  const sidebarRouteIds = sidebarRoutesForRole(authenticated, effectiveRole);
  const canQuickReport = effectiveRole === 'CITOYEN';

  return (
    <div className="min-h-dvh flex bg-main-background text-light-on-surface">
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 bg-primary-navy/45 z-30 md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Official JavaFX Primary-Navy Sidebar (256px expanded / 72px collapsed) */}
      <aside
        aria-label="Navigation principale CiviTrack"
        className={`fixed inset-y-0 left-0 z-40 md:static min-h-dvh bg-primary-navy text-white flex flex-col justify-between transition-[width,transform] duration-200 shrink-0 ${
          sidebarCollapsed ? 'w-[72px] p-4 px-2' : 'w-64 p-4'
        } ${mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="flex flex-col gap-6 min-h-0">
          {sidebarCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-9 h-9 bg-surface p-1 flex items-center justify-center shrink-0">
                <img
                  src="/civitrack-logo.png"
                  alt="Logo CiviTrack"
                  className="w-full h-full object-contain"
                />
              </div>
              <button
                type="button"
                aria-label="Déplier la barre latérale"
                title="Déplier la barre latérale"
                onClick={() => {
                  setManualCollapseOverride(true);
                  setSidebarCollapsed(false);
                }}
                className="hidden md:flex w-9 h-9 items-center justify-center text-light-primary-container hover:bg-nav-hover hover:text-white transition-colors"
              >
                <MaterialIcon name="chevron_right" size={20} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 bg-surface p-1 flex items-center justify-center shrink-0">
                  <img
                    src="/civitrack-logo.png"
                    alt="Logo CiviTrack"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-white leading-tight">
                    CiviTrack
                  </div>
                  <div className="text-xs text-light-primary-container leading-tight truncate">
                    Espace {rLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Réduire la barre latérale"
                title="Réduire la barre latérale"
                onClick={() => {
                  setManualCollapseOverride(true);
                  setSidebarCollapsed(true);
                }}
                className="hidden md:flex w-9 h-9 items-center justify-center text-light-primary-container hover:bg-nav-hover hover:text-white transition-colors shrink-0"
              >
                <MaterialIcon name="menu_open" size={20} />
              </button>
              <button
                type="button"
                aria-label="Fermer le menu"
                onClick={() => setMobileDrawerOpen(false)}
                className="md:hidden w-9 h-9 flex items-center justify-center text-light-primary-container hover:bg-nav-hover hover:text-white"
              >
                <MaterialIcon name="close" size={20} />
              </button>
            </div>
          )}

          <nav aria-label="Menu principal" className="flex flex-col gap-1 overflow-y-auto">
            {sidebarRouteIds.map((rid) => {
              const meta = ROUTES[rid];
              const isActive =
                rid === routeId ||
                (rid === 'MY_REPORTS' && routeId === 'CITIZEN_REPORT_DETAIL') ||
                (rid === 'INTERVENTIONS' && routeId === 'INTERVENTION_DETAIL') ||
                (rid === 'PUBLIC_MAP' && routeId === 'PUBLIC_REPORT_DETAIL');
              return (
                <button
                  key={rid}
                  type="button"
                  title={sidebarCollapsed ? meta.title : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onNavigate(rid);
                  }}
                  className={`flex items-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    sidebarCollapsed
                      ? 'w-10 h-10 mx-auto justify-center'
                      : 'w-full h-10 px-3 gap-3 text-left'
                  } ${
                    isActive
                      ? 'bg-primary-blue text-white font-bold'
                      : 'text-light-primary-container hover:bg-nav-hover hover:text-white font-bold'
                  }`}
                >
                  <MaterialIcon
                    name={meta.icon}
                    size={20}
                    className={isActive ? 'text-white' : 'text-slate-300'}
                  />
                  {!sidebarCollapsed && (
                    <span className="text-sm truncate">{meta.title}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          className={`pt-3.5 border-t border-white/15 px-1 flex items-center gap-2 ${
            sidebarCollapsed ? 'justify-center' : ''
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-secondary-teal shrink-0" aria-hidden="true" />
          {!sidebarCollapsed && (
            <span className="text-xs text-light-primary-container truncate">
              Rôle : {rLabel}
            </span>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar 64px matching AppShell.fxml */}
        <header className="h-16 bg-surface border-b border-border-subtle px-4 md:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Ouvrir le menu de navigation"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden w-10 h-10 rounded-lg border border-border-default bg-surface flex items-center justify-center text-primary-navy"
            >
              <MaterialIcon name="menu" size={20} />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1 text-xs text-light-on-surface-variant">
                <span>CiviTrack</span>
                <MaterialIcon name="chevron_right" size={14} />
                <span>{rLabel}</span>
                <MaterialIcon name="chevron_right" size={14} />
                <span className="font-bold text-primary-navy">{currentRoute.title}</span>
              </div>
              <h1 className="font-display text-lg md:text-xl font-bold text-primary-navy truncate">
                {currentRoute.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canQuickReport && (
              <button
                type="button"
                onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
                className="ct-btn-primary hidden sm:inline-flex"
              >
                <MaterialIcon name="add_circle" size={18} />
                <span>Signaler un problème</span>
              </button>
            )}

            {/* Notification Bell + Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label={
                  unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : 'Notifications'
                }
                aria-expanded={notifDropdownOpen}
                onClick={() => {
                  setProfileDropdownOpen(false);
                  setNotifDropdownOpen((v) => !v);
                }}
                className="relative w-10 h-10 rounded-lg border border-border-default bg-surface hover:bg-light-surface-variant flex items-center justify-center text-primary-navy transition-colors"
              >
                <MaterialIcon
                  name={unreadCount > 0 ? 'notifications_active' : 'notifications'}
                  size={20}
                />
                {unreadCount > 0 && (
                  <span className="font-mono-stat absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-status-rejected text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface border border-border-default rounded-xl shadow-[0_6px_16px_rgba(20,45,78,0.12)] z-30 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
                    <h2 className="text-sm font-bold text-primary-navy">
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifDropdownOpen(false);
                        onNavigate('NOTIFICATIONS');
                      }}
                      className="text-xs font-bold text-primary-hover hover:underline"
                    >
                      Tout voir
                    </button>
                  </div>
                  <div className="divide-y divide-border-subtle max-h-72 overflow-y-auto">
                    {latestNotifications.length === 0 ? (
                      <p className="p-4 text-xs text-light-on-surface-variant">
                        Vous n'avez aucune notification.
                      </p>
                    ) : (
                      latestNotifications.map((n) => {
                        const unread = !n.dateLecture;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifDropdownOpen(false);
                              onNavigate('NOTIFICATIONS');
                            }}
                            className="w-full text-left p-3.5 hover:bg-light-surface-variant flex items-start gap-2.5"
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                                unread ? 'bg-primary-blue' : 'bg-border-default'
                              }`}
                            />
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-bold ${
                                  unread ? 'text-primary-navy' : 'text-light-on-surface-variant'
                                }`}
                              >
                                {n.titre}
                              </p>
                              <p className="text-xs text-light-on-surface-variant line-clamp-2 mt-0.5">
                                {n.contenu}
                              </p>
                              <p className="text-[11px] text-light-outline mt-1">
                                {formatDateFr(n.dateCreation, true)}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Button + Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-expanded={profileDropdownOpen}
                onClick={() => {
                  setNotifDropdownOpen(false);
                  setProfileDropdownOpen((v) => !v);
                }}
                className="flex items-center gap-2.5 rounded-lg border border-border-default bg-surface hover:bg-light-surface-variant px-2 py-1 transition-colors"
              >
                <span className="font-display w-9 h-9 rounded-full bg-light-primary-container border border-primary-blue text-[13px] font-bold text-primary-navy flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-bold text-primary-navy">{displayName}</div>
                  <div className="text-[11px] text-light-on-surface-variant">{rLabel}</div>
                </div>
                <MaterialIcon
                  name="expand_more"
                  size={16}
                  className="hidden md:inline-flex text-light-outline"
                />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-surface border border-border-default rounded-xl shadow-[0_6px_16px_rgba(20,45,78,0.12)] z-30 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border-subtle">
                    <p className="text-sm font-bold text-primary-navy truncate">{displayName}</p>
                    <p className="text-xs text-light-on-surface-variant">Espace {rLabel}</p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onNavigate('PROFILE');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-primary-navy hover:bg-light-surface-variant"
                    >
                      <MaterialIcon name="person" size={18} />
                      <span>Mon profil</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onNavigate('NOTIFICATIONS');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-primary-navy hover:bg-light-surface-variant"
                    >
                      <MaterialIcon name="notifications" size={18} />
                      <span>Notifications</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-status-rejected hover:bg-status-rejected-bg"
                    >
                      <MaterialIcon name="logout" size={18} />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="hidden lg:inline-flex ct-btn-secondary"
            >
              <MaterialIcon name="logout" size={18} />
              <span>Déconnexion</span>
            </button>
          </div>
        </header>

        {evaluationBannerLabel && (
          <div className="bg-status-in-progress-bg border-b border-status-in-progress-border px-4 py-1.5 flex items-center gap-2">
            <MaterialIcon name="info" size={15} className="text-[#92400E]" />
            <span className="text-xs font-bold text-[#92400E]">{evaluationBannerLabel}</span>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
