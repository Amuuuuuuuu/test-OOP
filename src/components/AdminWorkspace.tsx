import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  STATUT_SIGNALEMENT_COLORS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type {
  Contestation,
  GlobalStats,
  Service,
  SignalementSummary,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../types';

interface AdminWorkspaceProps {
  signalements: SignalementSummary[];
  stats: GlobalStats | null;
  services: Service[];
  zones: ZoneGeographique[];
  agents: Utilisateur[];
  contestations: Contestation[];
  onSelectSignalement: (id: number) => void;
  onRefreshAll: () => void;
}

export function AdminWorkspace({
  signalements,
  stats,
  services,
  zones,
  agents,
  contestations,
  onSelectSignalement,
  onRefreshAll,
}: AdminWorkspaceProps) {
  const [tab, setTab] = useState<'queue' | 'contestations' | 'stats' | 'referentiels'>('queue');
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'PENDING' | 'TO_ASSIGN' | 'TO_RESOLVE'>(
    'PENDING'
  );
  const [decisionNote, setDecisionNote] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  // Create Service form
  const [srvNom, setSrvNom] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvEmail, setSrvEmail] = useState('');
  const [srvTel, setSrvTel] = useState('');
  const [srvCompetences, setSrvCompetences] = useState<TypeProbleme[]>(['NID_DE_POULE']);
  const [srvZones, setSrvZones] = useState<number[]>([]);

  // Create Agent form
  const [agtPrenom, setAgtPrenom] = useState('');
  const [agtNom, setAgtNom] = useState('');
  const [agtEmail, setAgtEmail] = useState('');
  const [agtTelephone, setAgtTelephone] = useState('');
  const [agtMatricule, setAgtMatricule] = useState('');
  const [agtFonction, setAgtFonction] = useState('');
  const [agtPassword, setAgtPassword] = useState('');
  const [agtServiceId, setAgtServiceId] = useState<number>(services[0]?.id ?? 0);

  // Create Zone form
  const [zoneNom, setZoneNom] = useState('');
  const [zoneType, setZoneType] = useState<'QUARTIER' | 'MUNICIPALITE' | 'DELEGATION'>('QUARTIER');
  const [zoneParent, setZoneParent] = useState<number | ''>(zones[0]?.id ?? '');

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.id === agtServiceId)) {
      setAgtServiceId(services[0].id);
    }
  }, [services, agtServiceId]);

  useEffect(() => {
    if (zones.length > 0 && srvZones.length === 0) {
      setSrvZones(zones.map((z) => z.id));
    }
    if (zones.length > 0 && zoneParent === '') {
      setZoneParent(zones[0].id);
    }
  }, [zones, srvZones.length, zoneParent]);

  const filteredSignalements = signalements.filter((s) => {
    if (queueFilter === 'PENDING') return s.statut === 'EN_ATTENTE_VALIDATION';
    if (queueFilter === 'TO_ASSIGN') return s.statut === 'VALIDE';
    if (queueFilter === 'TO_RESOLVE') {
      return (
        s.statut === 'AFFECTE_AU_SERVICE_COMPETENT' ||
        s.statut === 'INTERVENTION_PROGRAMMEE' ||
        s.statut === 'EN_COURS_INTERVENTION'
      );
    }
    return true;
  });

  const handleContestDecision = async (
    id: number,
    decision: 'ACCEPTEE' | 'REJETEE'
  ) => {
    setError(null);
    try {
      const note =
        decisionNote[id]?.trim() ||
        (decision === 'ACCEPTEE' ? 'Réouverture pour réaffectation' : 'Travaux jugés conformes');
      await api.processContestation(id, decision, note);
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createService({
        nom: srvNom,
        description: srvDesc,
        email: srvEmail || undefined,
        telephone: srvTel || undefined,
      });
      if (srvCompetences.length > 0) {
        await api.setServiceCompetences(created.id, srvCompetences);
      }
      if (srvZones.length > 0) {
        await api.setServiceZones(created.id, srvZones);
      }
      setSrvNom('');
      setSrvDesc('');
      setSrvEmail('');
      setSrvTel('');
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création service');
    }
  };

  const handleCreateAgent = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createAgent({
        prenom: agtPrenom,
        nom: agtNom,
        email: agtEmail,
        telephone: agtTelephone || undefined,
        matricule: agtMatricule || undefined,
        fonction: agtFonction || undefined,
        idService: agtServiceId,
        password: agtPassword || undefined,
      });
      setAgtPrenom('');
      setAgtNom('');
      setAgtEmail('');
      setAgtTelephone('');
      setAgtMatricule('');
      setAgtFonction('');
      setAgtPassword('');
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création agent');
    }
  };

  const handleCreateZone = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createZone({
        nom: zoneNom,
        typeZone: zoneType,
        idZoneParent: zoneParent === '' ? null : Number(zoneParent),
      });
      setZoneNom('');
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création zone');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium ${
            tab === 'queue'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Validation, Affectation & Résolution
        </button>
        <button
          type="button"
          onClick={() => setTab('contestations')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium ${
            tab === 'contestations'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Contestations (
          {contestations.filter((c) => c.statutContestation === 'EN_ATTENTE').length})
        </button>
        <button
          type="button"
          onClick={() => setTab('stats')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium ${
            tab === 'stats'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Tableau de bord global
        </button>
        <button
          type="button"
          onClick={() => setTab('referentiels')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium ${
            tab === 'referentiels'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Services, Agents & Zones
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {tab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'PENDING', label: 'En attente de validation' },
              { key: 'TO_ASSIGN', label: 'Validés à affecter' },
              { key: 'TO_RESOLVE', label: 'Affectés / en cours à examiner' },
              { key: 'ALL', label: 'Tous les signalements' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setQueueFilter(f.key as typeof queueFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  queueFilter === f.key
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSignalements.length === 0 ? (
              <div className="md:col-span-2 p-8 rounded-xl border border-slate-200 bg-white text-center text-sm text-slate-500">
                Aucun dossier dans cette file.
              </div>
            ) : (
              filteredSignalements.map((s) => (
                <div
                  key={s.id}
                  onClick={() => onSelectSignalement(s.id)}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 cursor-pointer space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100">
                        {s.reference}
                      </span>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded border ${STATUT_SIGNALEMENT_COLORS[s.statut]}`}
                      >
                        {STATUT_SIGNALEMENT_LABELS[s.statut]}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded border ${
                        PRIORITE_COLORS[s.priorite ?? s.prioriteSuggeree]
                      }`}
                    >
                      {s.priorite
                        ? PRIORITE_LABELS[s.priorite]
                        : `Sugg. ${PRIORITE_LABELS[s.prioriteSuggeree]}`}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900">{s.titre}</div>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                    <span>{TYPE_PROBLEME_LABELS[s.typeProbleme]}</span>
                    <span>{s.zoneNom}</span>
                    {s.serviceAffecteNom && (
                      <span className="text-indigo-700">{s.serviceAffecteNom}</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'contestations' && (
        <div className="space-y-3">
          {contestations.length === 0 ? (
            <div className="p-8 rounded-xl border border-slate-200 bg-white text-center text-sm text-slate-500">
              Aucune contestation enregistrée.
            </div>
          ) : (
            contestations.map((c) => {
              const linkedSig = signalements.find((s) => s.id === c.idSignalement);
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSignalement(c.idSignalement)}
                        className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-sky-700 hover:underline"
                      >
                        {c.signalementReference ??
                          linkedSig?.reference ??
                          `Signalement #${c.idSignalement}`}
                      </button>
                      <span className="text-sm font-medium text-slate-900">
                        {c.signalementTitre ?? linkedSig?.titre ?? ''}
                      </span>
                    </div>
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100">
                      {c.statutContestation}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>{c.citoyenNom ?? `Citoyen #${c.idCitoyen}`} :</strong> {c.motif}
                  </div>

                  {c.statutContestation === 'EN_ATTENTE' ? (
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        value={decisionNote[c.id] ?? ''}
                        onChange={(e) =>
                          setDecisionNote((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Motivation de la décision..."
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleContestDecision(c.id, 'ACCEPTEE')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                      >
                        Accepter (RESOLU → VALIDE)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleContestDecision(c.id, 'REJETEE')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
                      >
                        Rejeter
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      Décision : {c.decisionAdmin}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'stats' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-white">
              <div className="text-xs text-slate-500">Total signalements</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
            </div>
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50">
              <div className="text-xs text-amber-800">En attente validation</div>
              <div className="text-2xl font-bold text-amber-900 mt-1">
                {stats.enAttenteValidation}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50">
              <div className="text-xs text-indigo-800">En cours de traitement</div>
              <div className="text-2xl font-bold text-indigo-900 mt-1">
                {stats.enCoursTraitement}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
              <div className="text-xs text-emerald-800">Résolus</div>
              <div className="text-2xl font-bold text-emerald-900 mt-1">{stats.resolus}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Répartition par type de problème
              </h3>
              <div className="space-y-2">
                {Object.entries(stats.parType ?? {}).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">
                      {TYPE_PROBLEME_LABELS[type as TypeProbleme] ?? type}
                    </span>
                    <span className="font-semibold text-slate-900">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Charge par service municipal
              </h3>
              <div className="space-y-2.5">
                {(stats.parService ?? []).map((srv) => (
                  <div
                    key={srv.idService}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-medium text-slate-900">{srv.nom}</span>
                    <div className="flex gap-3 text-slate-600">
                      <span>Dossiers : {srv.totalSignalements}</span>
                      <span>En cours : {srv.interventionsEnCours}</span>
                      <span>Terminées : {srv.interventionsTerminees}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'referentiels' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Services (UC28, UC30) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-600" />
              Services & compétences ({services.length})
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {services.map((srv) => (
                <div
                  key={srv.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{srv.nom}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.toggleService(srv.id, !srv.actif);
                          onRefreshAll();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erreur');
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        srv.actif
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {srv.actif ? 'Actif' : 'Inactif'}
                    </button>
                  </div>
                  <div className="text-slate-500">
                    {(srv.competences ?? []).map((c) => TYPE_PROBLEME_LABELS[c]).join(', ')}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleCreateService} className="space-y-2 pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-700">Ajouter un service</div>
              <input
                type="text"
                required
                placeholder="Nom du service *"
                value={srvNom}
                onChange={(e) => setSrvNom(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Description"
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Email service"
                  value={srvEmail}
                  onChange={(e) => setSrvEmail(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={srvTel}
                  onChange={(e) => setSrvTel(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="text-[11px] text-slate-600">Compétences :</div>
              <div className="grid grid-cols-1 gap-1 max-h-28 overflow-y-auto">
                {Object.entries(TYPE_PROBLEME_LABELS).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={srvCompetences.includes(key as TypeProbleme)}
                      onChange={(e) => {
                        const tp = key as TypeProbleme;
                        setSrvCompetences((prev) =>
                          e.target.checked ? [...prev, tp] : prev.filter((x) => x !== tp)
                        );
                      }}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="text-[11px] text-slate-600">Zones couvertes :</div>
              <div className="grid grid-cols-1 gap-1 max-h-24 overflow-y-auto">
                {zones.map((z) => (
                  <label key={z.id} className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={srvZones.includes(z.id)}
                      onChange={(e) => {
                        setSrvZones((prev) =>
                          e.target.checked ? [...prev, z.id] : prev.filter((x) => x !== z.id)
                        );
                      }}
                    />
                    {z.nom}
                  </label>
                ))}
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" /> Créer service
              </button>
            </form>
          </div>

          {/* Agents (UC29) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-600" />
              Agents municipaux ({agents.length})
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {agents.map((a) => (
                <div
                  key={a.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {a.prenom} {a.nom} ({a.matricule})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.toggleAgent(a.id, !a.actif);
                          onRefreshAll();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Erreur');
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        a.actif
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {a.actif ? 'Actif' : 'Inactif'}
                    </button>
                  </div>
                  <div className="text-slate-500">
                    {services.find((s) => s.id === a.idService)?.nom ?? 'Service'}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleCreateAgent} className="space-y-2 pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-700">Créer un agent</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Prénom *"
                  value={agtPrenom}
                  onChange={(e) => setAgtPrenom(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Nom *"
                  value={agtNom}
                  onChange={(e) => setAgtNom(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <input
                type="email"
                required
                placeholder="Email *"
                value={agtEmail}
                onChange={(e) => setAgtEmail(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Matricule (ex. AGT-VOI-099)"
                  value={agtMatricule}
                  onChange={(e) => setAgtMatricule(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={agtTelephone}
                  onChange={(e) => setAgtTelephone(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Fonction"
                  value={agtFonction}
                  onChange={(e) => setAgtFonction(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="password"
                  placeholder="Mot de passe initial"
                  value={agtPassword}
                  onChange={(e) => setAgtPassword(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <select
                value={agtServiceId}
                onChange={(e) => setAgtServiceId(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nom}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Créer agent
              </button>
            </form>
          </div>

          {/* Zones géographiques (UC31) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-600" />
              Zones géographiques ({zones.length})
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {zones.map((z) => (
                <div
                  key={z.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs flex justify-between"
                >
                  <span className="font-medium text-slate-900">{z.nom}</span>
                  <span className="text-slate-500">{z.typeZone}</span>
                </div>
              ))}
            </div>
            <form onSubmit={handleCreateZone} className="space-y-2 pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-700">Ajouter une zone</div>
              <input
                type="text"
                required
                placeholder="Nom de la zone *"
                value={zoneNom}
                onChange={(e) => setZoneNom(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <select
                value={zoneType}
                onChange={(e) =>
                  setZoneType(e.target.value as 'QUARTIER' | 'MUNICIPALITE' | 'DELEGATION')
                }
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="QUARTIER">QUARTIER</option>
                <option value="MUNICIPALITE">MUNICIPALITE</option>
                <option value="DELEGATION">DELEGATION</option>
              </select>
              <select
                value={zoneParent}
                onChange={(e) =>
                  setZoneParent(e.target.value === '' ? '' : Number(e.target.value))
                }
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="">Aucune zone parente</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    Parent : {z.nom}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" /> Créer zone
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
