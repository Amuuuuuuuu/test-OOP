import {
  Bell,
  Filter,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, normalizeSignalementSummary, setStoredToken } from './api';
import { AdminWorkspace } from './components/AdminWorkspace';
import { AgentWorkspace } from './components/AgentWorkspace';
import { AnonymousTrackModal } from './components/AnonymousTrackModal';
import { AuthModal } from './components/AuthModal';
import { CitizenWorkspace } from './components/CitizenWorkspace';
import { CreateSignalementModal } from './components/CreateSignalementModal';
import { LeafletMap } from './components/LeafletMap';
import { SignalementDetailModal } from './components/SignalementDetailModal';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  STATUT_SIGNALEMENT_COLORS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from './constants';
import type {
  AgentStats,
  Contestation,
  GlobalStats,
  Notification,
  Priorite,
  Service,
  SignalementDetail,
  SignalementSummary,
  StatutSignalement,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from './types';

type ActiveView = 'public' | 'citizen' | 'agent' | 'admin';

export function App() {
  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('public');

  const [publicSignalements, setPublicSignalements] = useState<SignalementSummary[]>([]);
  const [mySignalements, setMySignalements] = useState<SignalementSummary[]>([]);
  const [adminSignalements, setAdminSignalements] = useState<SignalementSummary[]>([]);
  const [serviceSignalements, setServiceSignalements] = useState<SignalementSummary[]>([]);

  const [zones, setZones] = useState<ZoneGeographique[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [agents, setAgents] = useState<Utilisateur[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [adminStats, setAdminStats] = useState<GlobalStats | null>(null);
  const [adminContestations, setAdminContestations] = useState<Contestation[]>([]);
  const [agentStats, setAgentStats] = useState<AgentStats | null>(null);

  // Filters on public view
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<TypeProbleme | 'ALL'>('ALL');
  const [filterStatut, setFilterStatut] = useState<StatutSignalement | 'ALL'>('ALL');
  const [filterPriorite, setFilterPriorite] = useState<Priorite | 'ALL'>('ALL');
  const [filterZone, setFilterZone] = useState<number | 'ALL'>('ALL');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showTrackModal, setShowTrackModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<SignalementDetail | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);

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
      setToastError(err instanceof Error ? err.message : 'Erreur de chargement');
    }
  }, []);

  const loadUserWorkspace = useCallback(async (user: Utilisateur | null) => {
    if (!user) {
      setMySignalements([]);
      setAdminSignalements([]);
      setServiceSignalements([]);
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
        const [sigs, st] = await Promise.all([
          api.getServiceSignalements(),
          api.getAgentStats(),
        ]);
        setServiceSignalements(sigs);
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
      setToastError(err instanceof Error ? err.message : 'Erreur espace utilisateur');
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await loadBaseData();
    await loadUserWorkspace(currentUser);
  }, [loadBaseData, loadUserWorkspace, currentUser]);

  useEffect(() => {
    (async () => {
      await loadBaseData();
      const me = await api.me();
      if (me) {
        setCurrentUser(me);
        await loadUserWorkspace(me);
      }
    })();
  }, [loadBaseData, loadUserWorkspace]);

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

  const handleOpenDetail = async (id: number) => {
    try {
      const detail = await api.getSignalementDetail(id, zones);
      setSelectedDetail(detail);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Impossible d’ouvrir le dossier');
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setStoredToken(null);
    setCurrentUser(null);
    setActiveView('public');
    await loadUserWorkspace(null);
  };

  const filteredPublic = useMemo(() => {
    return enrichedPublic.filter((s) => {
      if (filterType !== 'ALL' && s.typeProbleme !== filterType) return false;
      if (filterStatut !== 'ALL' && s.statut !== filterStatut) return false;
      if (filterPriorite !== 'ALL' && s.priorite !== filterPriorite) return false;
      if (filterZone !== 'ALL' && s.idZone !== filterZone) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          s.reference.toLowerCase().includes(q) ||
          s.titre.toLowerCase().includes(q) ||
          (s.zoneNom ?? '').toLowerCase().includes(q) ||
          (s.adresse ?? '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [enrichedPublic, filterType, filterStatut, filterPriorite, filterZone, searchQuery]);

  const unreadNotifications = notifications.filter((n) => !n.dateLecture).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('public')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900 leading-tight">CiviTrack</div>
                <div className="text-[11px] text-slate-500">Signalement & Voirie</div>
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveView('public')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  activeView === 'public'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Carte publique
              </button>
              {currentUser?.role === 'CITOYEN' && (
                <button
                  type="button"
                  onClick={() => setActiveView('citizen')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeView === 'citizen'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  Espace Citoyen
                </button>
              )}
              {currentUser?.role === 'AGENT' && (
                <button
                  type="button"
                  onClick={() => setActiveView('agent')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeView === 'agent'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Espace Agent
                </button>
              )}
              {currentUser?.role === 'ADMINISTRATEUR' && (
                <button
                  type="button"
                  onClick={() => setActiveView('admin')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeView === 'admin'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Espace Administrateur
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTrackModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Suivi anonyme
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Signaler un problème
            </button>

            {currentUser ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                {currentUser.role === 'CITOYEN' && (
                  <button
                    type="button"
                    onClick={() => setActiveView('citizen')}
                    className="relative p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifications > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center font-bold">
                        {unreadNotifications}
                      </span>
                    )}
                  </button>
                )}
                <div className="hidden lg:block text-right">
                  <div className="text-xs font-semibold text-slate-900">
                    {currentUser.prenom} {currentUser.nom}
                  </div>
                  <div className="text-[10px] text-slate-500">{currentUser.role}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  title="Se déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                <LogIn className="w-3.5 h-3.5" />
                Connexion
              </button>
            )}
          </div>
        </div>

        {/* Mobile sub-nav */}
        {currentUser && (
          <div className="md:hidden flex gap-1 px-4 pb-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveView('public')}
              className={`px-3 py-1 rounded text-xs font-medium ${
                activeView === 'public' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Carte publique
            </button>
            {currentUser.role === 'CITOYEN' && (
              <button
                type="button"
                onClick={() => setActiveView('citizen')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  activeView === 'citizen' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Espace Citoyen
              </button>
            )}
            {currentUser.role === 'AGENT' && (
              <button
                type="button"
                onClick={() => setActiveView('agent')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  activeView === 'agent' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Espace Agent
              </button>
            )}
            {currentUser.role === 'ADMINISTRATEUR' && (
              <button
                type="button"
                onClick={() => setActiveView('admin')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  activeView === 'admin' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Espace Admin
              </button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toastError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="font-semibold underline"
            >
              Fermer
            </button>
          </div>
        )}

        {activeView === 'public' && (
          <div className="space-y-5">
            {/* Filters */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Filter className="w-4 h-4 text-sky-600" />
                  Carte publique des signalements validés ({filteredPublic.length})
                </div>
                <span className="text-xs text-slate-500">
                  Les signalements en attente de validation restent confidentiels.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher référence, rue, titre..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as TypeProbleme | 'ALL')}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">Tous types de problèmes</option>
                  {Object.entries(TYPE_PROBLEME_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatut}
                  onChange={(e) => setFilterStatut(e.target.value as StatutSignalement | 'ALL')}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">Tous statuts publics</option>
                  {(['VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', 'RESOLU'] as StatutSignalement[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {STATUT_SIGNALEMENT_LABELS[st]}
                      </option>
                    )
                  )}
                </select>
                <select
                  value={filterPriorite}
                  onChange={(e) => setFilterPriorite(e.target.value as Priorite | 'ALL')}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">Toutes priorités</option>
                  {Object.entries(PRIORITE_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={filterZone}
                  onChange={(e) =>
                    setFilterZone(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="ALL">Toutes zones</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.nom}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Map + List split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7">
                <LeafletMap
                  signalements={filteredPublic}
                  selectedId={selectedDetail?.id}
                  onSelectSignalement={handleOpenDetail}
                  heightClass="h-[520px]"
                />
              </div>

              <div className="lg:col-span-5 space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {filteredPublic.length === 0 ? (
                  <div className="p-8 rounded-xl border border-slate-200 bg-white text-center text-sm text-slate-500">
                    Aucun signalement ne correspond aux filtres.
                  </div>
                ) : (
                  filteredPublic.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => handleOpenDetail(s.id)}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-sky-400 cursor-pointer transition-colors space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                            {s.reference}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded border ${STATUT_SIGNALEMENT_COLORS[s.statut]}`}
                          >
                            {STATUT_SIGNALEMENT_LABELS[s.statut]}
                          </span>
                        </div>
                        {s.priorite && (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded border ${PRIORITE_COLORS[s.priorite]}`}
                          >
                            {PRIORITE_LABELS[s.priorite]}
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-sm text-slate-900">{s.titre}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap justify-between gap-2">
                        <span>{TYPE_PROBLEME_LABELS[s.typeProbleme]}</span>
                        <span>{s.zoneNom}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-100">
                        <span>{s.serviceAffecteNom ?? 'En attente d’affectation'}</span>
                        <span>
                          {s.confirmationsCount != null
                            ? `${s.confirmationsCount} confirmation(s)`
                            : new Date(s.dateCreation).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeView === 'citizen' && currentUser?.role === 'CITOYEN' && (
          <CitizenWorkspace
            user={currentUser}
            mySignalements={enrichedMine}
            notifications={notifications}
            onSelectSignalement={handleOpenDetail}
            onUserUpdated={(u) => setCurrentUser(u)}
            onRefreshNotifications={() => loadUserWorkspace(currentUser)}
            onOpenTrackModal={() => setShowTrackModal(true)}
          />
        )}

        {activeView === 'agent' && currentUser?.role === 'AGENT' && (
          <AgentWorkspace
            user={currentUser}
            signalements={enrichedService}
            stats={agentStats}
            onSelectSignalement={handleOpenDetail}
          />
        )}

        {activeView === 'admin' && currentUser?.role === 'ADMINISTRATEUR' && (
          <AdminWorkspace
            signalements={enrichedAdmin}
            stats={adminStats}
            services={services}
            zones={zones}
            agents={agents}
            contestations={adminContestations}
            onSelectSignalement={handleOpenDetail}
            onRefreshAll={refreshAll}
          />
        )}
      </main>

      {/* Modals */}
      {showCreateModal && (
        <CreateSignalementModal
          currentUser={currentUser}
          zones={zones}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            refreshAll();
          }}
        />
      )}

      {showTrackModal && (
        <AnonymousTrackModal
          currentUser={currentUser}
          zones={zones}
          onClose={() => setShowTrackModal(false)}
          onFound={(detail) => {
            setSelectedDetail(detail);
            refreshAll();
          }}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={async (user) => {
            setCurrentUser(user);
            await loadUserWorkspace(user);
            if (user.role === 'CITOYEN') setActiveView('citizen');
            else if (user.role === 'AGENT') setActiveView('agent');
            else if (user.role === 'ADMINISTRATEUR') setActiveView('admin');
          }}
        />
      )}

      {selectedDetail && (
        <SignalementDetailModal
          detail={selectedDetail}
          currentUser={currentUser}
          services={services}
          zones={zones}
          allSignalements={
            currentUser?.role === 'ADMINISTRATEUR' ? enrichedAdmin : enrichedPublic
          }
          onClose={() => setSelectedDetail(null)}
          onUpdated={(updated) => {
            setSelectedDetail(updated);
            refreshAll();
          }}
        />
      )}
    </div>
  );
}
export default App;
