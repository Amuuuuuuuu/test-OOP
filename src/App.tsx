import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, normalizeSignalementSummary, setStoredToken } from './api';
import { AppShell } from './components/AppShell';
import {
  AdminDashboardPage,
  AllReportsPage,
  AssignmentsPage,
  ContestationsPage,
} from './pages/admin/AdminReportsPages';
import {
  AgentsMgmtPage,
  GlobalStatsPage,
  ServicesMgmtPage,
  ZonesMgmtPage,
} from './pages/admin/AdminReferentialPages';
import {
  AgentDashboardPage,
  InterventionDetailPage,
  InterventionsPage,
  ServiceReportsPage,
  ServiceStatsPage,
} from './pages/agent/AgentPages';
import { CitizenDashboardPage, MyReportsPage } from './pages/citizen/CitizenPages';
import { AnonymousTrackPage } from './pages/public/AnonymousTrackPage';
import { CreateReportWizardPage } from './pages/public/CreateReportWizardPage';
import { LoginPage } from './pages/public/LoginPage';
import { PublicMapPage } from './pages/public/PublicMapPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ReportDetailPage } from './pages/public/ReportDetailPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';
import {
  ROUTES,
  buildHashUrl,
  homeRouteForRole,
  parseHashRoute,
  type EffectiveRole,
  type NavParams,
  type RouteId,
} from './routes';
import type {
  AgentStats,
  Contestation,
  GlobalStats,
  Intervention,
  Notification,
  Service,
  SignalementSummary,
  Utilisateur,
  ZoneGeographique,
} from './types';

export function App() {
  const initialParsed = useMemo(() => parseHashRoute(window.location.hash), []);
  const [routeId, setRouteId] = useState<RouteId>(initialParsed.routeId);
  const [navParams, setNavParams] = useState<NavParams>(initialParsed.params);

  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [booting, setBooting] = useState(true);
  const [evaluationBanner, setEvaluationBanner] = useState<string | null>(null);

  const [publicSignalements, setPublicSignalements] = useState<SignalementSummary[]>([]);
  const [mySignalements, setMySignalements] = useState<SignalementSummary[]>([]);
  const [adminSignalements, setAdminSignalements] = useState<SignalementSummary[]>([]);
  const [serviceSignalements, setServiceSignalements] = useState<SignalementSummary[]>([]);
  const [serviceInterventions, setServiceInterventions] = useState<Intervention[]>([]);

  const [zones, setZones] = useState<ZoneGeographique[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [agents, setAgents] = useState<Utilisateur[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [adminStats, setAdminStats] = useState<GlobalStats | null>(null);
  const [adminContestations, setAdminContestations] = useState<Contestation[]>([]);
  const [agentStats, setAgentStats] = useState<AgentStats | null>(null);

  const [bannerError, setBannerError] = useState<string | null>(null);

  const navigate = useCallback((targetRoute: RouteId, params: NavParams = {}) => {
    const hashUrl = buildHashUrl(targetRoute, params);
    if (window.location.hash !== hashUrl) {
      window.location.hash = hashUrl;
    }
    setRouteId(targetRoute);
    setNavParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadBaseData = useCallback(async () => {
    try {
      const [pub, zns, srvs] = await Promise.all([
        api.getPublicSignalements(),
        api.getZones(),
        api.getServices(),
      ]);
      setZones(zns);
      setServices(srvs);
      setPublicSignalements(pub.map((s) => normalizeSignalementSummary(s, zns)));
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Erreur de chargement initial');
    }
  }, []);

  const loadUserWorkspace = useCallback(async (user: Utilisateur | null) => {
    if (!user) {
      setMySignalements([]);
      setAdminSignalements([]);
      setServiceSignalements([]);
      setServiceInterventions([]);
      setNotifications([]);
      setAdminStats(null);
      setAdminContestations([]);
      setAgents([]);
      setAgentStats(null);
      return;
    }
    try {
      const notifs = await api.getNotifications();
      setNotifications(notifs);

      if (user.role === 'CITOYEN') {
        setMySignalements(await api.getMySignalements());
      } else if (user.role === 'AGENT') {
        const [sigs, itvs, st] = await Promise.all([
          api.getServiceSignalements(),
          api.getServiceInterventions(),
          api.getAgentStats(),
        ]);
        setServiceSignalements(sigs);
        setServiceInterventions(itvs);
        setAgentStats(st);
      } else if (user.role === 'ADMINISTRATEUR') {
        const [sigs, stats, contests, agts] = await Promise.all([
          api.getAdminSignalements(),
          api.getAdminStats(),
          api.getAdminContestations(),
          api.getAgents(),
        ]);
        setAdminSignalements(sigs);
        setAdminStats(stats);
        setAdminContestations(contests);
        setAgents(agts);
      }
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Erreur de chargement de votre espace'
      );
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await loadBaseData();
    await loadUserWorkspace(currentUser);
  }, [loadBaseData, loadUserWorkspace, currentUser]);

  // Initial bootstrap (session cookie restore + base data + db mode banner)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await loadBaseData();
        const [me, dbMode] = await Promise.all([
          api.me(),
          api.getDbMode().catch(() => null),
        ]);
        if (!active) return;
        if (dbMode?.evaluationMode) {
          setEvaluationBanner(dbMode.label);
        }
        if (me) {
          setCurrentUser(me);
          await loadUserWorkspace(me);
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadBaseData, loadUserWorkspace]);

  // Hash navigation listener
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setRouteId(parsed.routeId);
      setNavParams(parsed.params);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Enforce route role authorization cleanly
  const effectiveRole: EffectiveRole = currentUser ? currentUser.role : 'VISITOR';
  const resolvedRouteId: RouteId = useMemo(() => {
    const meta = ROUTES[routeId];
    if (meta && meta.allowedRoles.includes(effectiveRole)) {
      return routeId;
    }
    if (!currentUser) {
      return 'LOGIN';
    }
    return homeRouteForRole(effectiveRole);
  }, [routeId, effectiveRole, currentUser]);

  useEffect(() => {
    if (!booting && resolvedRouteId !== routeId) {
      navigate(resolvedRouteId);
    }
  }, [booting, resolvedRouteId, routeId, navigate]);

  const enrichedPublic = useMemo(
    () => publicSignalements.map((s) => normalizeSignalementSummary(s, zones)),
    [publicSignalements, zones]
  );
  const enrichedMine = useMemo(
    () => mySignalements.map((s) => normalizeSignalementSummary(s, zones)),
    [mySignalements, zones]
  );
  const enrichedAdmin = useMemo(
    () => adminSignalements.map((s) => normalizeSignalementSummary(s, zones)),
    [adminSignalements, zones]
  );
  const enrichedService = useMemo(
    () => serviceSignalements.map((s) => normalizeSignalementSummary(s, zones)),
    [serviceSignalements, zones]
  );

  const handleAuthSuccess = async (user: Utilisateur) => {
    setBannerError(null);
    setCurrentUser(user);
    await loadUserWorkspace(user);
    navigate(homeRouteForRole(user.role));
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setStoredToken(null);
    setCurrentUser(null);
    await loadUserWorkspace(null);
    navigate('PUBLIC_MAP');
  };

  if (booting) {
    return (
      <div className="min-h-dvh bg-main-background flex items-center justify-center p-6">
        <div className="ct-card p-8 flex flex-col items-center gap-3 text-center max-w-sm w-full">
          <img src="/civitrack-logo.png" alt="CiviTrack" className="w-12 h-12 object-contain" />
          <div className="font-display text-lg font-bold text-primary-navy">CiviTrack</div>
          <p className="text-xs text-light-on-surface-variant">
            Initialisation de la plateforme municipale...
          </p>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (resolvedRouteId) {
      case 'LOGIN':
        return <LoginPage onSuccess={handleAuthSuccess} onNavigate={navigate} />;

      case 'REGISTER':
        return <RegisterPage onSuccess={handleAuthSuccess} onNavigate={navigate} />;

      case 'PUBLIC_MAP':
        return (
          <PublicMapPage
            currentUser={currentUser}
            signalements={enrichedPublic}
            zones={zones}
            onNavigate={navigate}
          />
        );

      case 'PUBLIC_REPORT_DETAIL':
        return (
          <ReportDetailPage
            idSignalement={navParams.idSignalement}
            currentUser={currentUser}
            zones={zones}
            backRoute={
              currentUser?.role === 'AGENT'
                ? 'SERVICE_REPORTS'
                : currentUser?.role === 'ADMINISTRATEUR'
                  ? 'ALL_REPORTS'
                  : 'PUBLIC_MAP'
            }
            onNavigate={navigate}
            onDataChanged={refreshAll}
          />
        );

      case 'ANONYMOUS_TRACK':
        return (
          <div className={!currentUser ? 'max-w-7xl mx-auto px-4 sm:px-6 py-6' : ''}>
            <AnonymousTrackPage
              currentUser={currentUser}
              zones={zones}
              initialReference={navParams.reference}
              onNavigate={navigate}
              onLinked={refreshAll}
            />
          </div>
        );

      case 'CREATE_REPORT_WIZARD':
        return (
          <CreateReportWizardPage
            currentUser={currentUser}
            zones={zones}
            onNavigate={navigate}
            onCreated={refreshAll}
          />
        );

      case 'CITIZEN_DASHBOARD':
        if (!currentUser) return null;
        return (
          <CitizenDashboardPage
            currentUser={currentUser}
            mySignalements={enrichedMine}
            notifications={notifications}
            onNavigate={navigate}
          />
        );

      case 'MY_REPORTS':
        return (
          <MyReportsPage
            mySignalements={enrichedMine}
            zones={zones}
            onNavigate={navigate}
            onRefresh={refreshAll}
          />
        );

      case 'CITIZEN_REPORT_DETAIL':
        return (
          <ReportDetailPage
            idSignalement={navParams.idSignalement}
            currentUser={currentUser}
            zones={zones}
            backRoute="MY_REPORTS"
            onNavigate={navigate}
            onDataChanged={refreshAll}
          />
        );

      case 'NOTIFICATIONS':
        if (!currentUser) return null;
        return (
          <NotificationsPage
            currentUser={currentUser}
            notifications={notifications}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'PROFILE':
        if (!currentUser) return null;
        return (
          <ProfilePage
            currentUser={currentUser}
            services={services}
            onUserUpdated={(u) => setCurrentUser(u)}
            onLogout={handleLogout}
          />
        );

      case 'AGENT_DASHBOARD':
        if (!currentUser) return null;
        return (
          <AgentDashboardPage
            currentUser={currentUser}
            serviceSignalements={enrichedService}
            serviceInterventions={serviceInterventions}
            agentStats={agentStats}
            zones={zones}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'SERVICE_REPORTS':
        return (
          <ServiceReportsPage
            serviceSignalements={enrichedService}
            serviceInterventions={serviceInterventions}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'INTERVENTIONS':
        return (
          <InterventionsPage
            serviceSignalements={enrichedService}
            serviceInterventions={serviceInterventions}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'INTERVENTION_DETAIL':
        return (
          <InterventionDetailPage
            idIntervention={navParams.idIntervention}
            serviceInterventions={serviceInterventions}
            zones={zones}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'SERVICE_STATS':
        return (
          <ServiceStatsPage
            agentStats={agentStats}
            serviceSignalements={enrichedService}
          />
        );

      case 'ADMIN_DASHBOARD':
        return (
          <AdminDashboardPage
            adminSignalements={enrichedAdmin}
            contestations={adminContestations}
            globalStats={adminStats}
            zones={zones}
            services={services}
            onNavigate={navigate}
          />
        );

      case 'ALL_REPORTS':
        return (
          <AllReportsPage
            adminSignalements={enrichedAdmin}
            zones={zones}
            services={services}
            initialTab={navParams.tab}
            initialSignalementId={navParams.idSignalement}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'ASSIGNMENTS':
        return (
          <AssignmentsPage
            adminSignalements={enrichedAdmin}
            services={services}
            onRefresh={refreshAll}
          />
        );

      case 'CONTESTATIONS':
        return (
          <ContestationsPage
            contestations={adminContestations}
            onRefresh={refreshAll}
            onNavigate={navigate}
          />
        );

      case 'SERVICES_MGMT':
        return (
          <ServicesMgmtPage
            services={services}
            zones={zones}
            onRefresh={refreshAll}
          />
        );

      case 'AGENTS_MGMT':
        return (
          <AgentsMgmtPage
            agents={agents}
            services={services}
            onRefresh={refreshAll}
          />
        );

      case 'ZONES_MGMT':
        return (
          <ZonesMgmtPage
            zones={zones}
            services={services}
            onRefresh={refreshAll}
          />
        );

      case 'GLOBAL_STATS':
        return <GlobalStatsPage globalStats={adminStats} />;

      default:
        return null;
    }
  };

  return (
    <AppShell
      user={currentUser}
      routeId={resolvedRouteId}
      notifications={notifications}
      evaluationBannerLabel={evaluationBanner}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {bannerError && (
        <div
          role="alert"
          className="mb-4 p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm flex items-center justify-between gap-3"
        >
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="text-xs font-bold underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}
      {renderPage()}
    </AppShell>
  );
}

export default App;
