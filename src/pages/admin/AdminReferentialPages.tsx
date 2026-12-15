import React, { useMemo, useState } from 'react';
import { api } from '../../api';
import {
  EmptyState,
  MaterialIcon,
  StatCard,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import {
  PRIORITE_LABELS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
  ZONE_TYPE_LABELS,
} from '../../constants';
import type {
  GlobalStats,
  Priorite,
  Service,
  StatutSignalement,
  TypeProbleme,
  TypeZone,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

export function ServicesMgmtPage({
  services,
  zones,
  onRefresh,
}: {
  services: Service[];
  zones: ZoneGeographique[];
  onRefresh: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<number>(services[0]?.id || 0);
  const [tab, setTab] = useState<'DETAILS' | 'COMPETENCES' | 'ZONES'>('DETAILS');
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [newNom, setNewNom] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTel, setNewTel] = useState('');

  // Edit form
  const selected = useMemo(
    () => services.find((s) => s.id === selectedId) || services[0] || null,
    [services, selectedId]
  );

  const [editNom, setEditNom] = useState(selected?.nom || '');
  const [editDesc, setEditDesc] = useState(selected?.description || '');
  const [editEmail, setEditEmail] = useState(selected?.email || '');
  const [editTel, setEditTel] = useState(selected?.telephone || '');
  const [draftCompetences, setDraftCompetences] = useState<TypeProbleme[]>(
    selected?.competences || []
  );
  const [draftZones, setDraftZones] = useState<number[]>(selected?.zoneIds || []);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectService = (sv: Service) => {
    setSelectedId(sv.id);
    setEditNom(sv.nom);
    setEditDesc(sv.description || '');
    setEditEmail(sv.email || '');
    setEditTel(sv.telephone || '');
    setDraftCompetences(sv.competences || []);
    setDraftZones(sv.zoneIds || []);
    setFeedback(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNom.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const created = await api.createService({
        nom: newNom.trim(),
        description: newDesc.trim() || undefined,
        email: newEmail.trim() || undefined,
        telephone: newTel.trim() || undefined,
        actif: true,
      });
      setNewNom('');
      setNewDesc('');
      setNewEmail('');
      setNewTel('');
      setCreateOpen(false);
      await onRefresh();
      selectService(created);
      setFeedback({ type: 'ok', text: `Service « ${created.nom} » créé.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la création.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !editNom.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.updateService(selected.id, {
        nom: editNom.trim(),
        description: editDesc.trim(),
        email: editEmail.trim(),
        telephone: editTel.trim(),
        actif: selected.actif,
      });
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Service mis à jour.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur de mise à jour.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async () => {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.toggleService(selected.id, !selected.actif);
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Service ${selected.actif ? 'désactivé' : 'activé'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCompetences = async () => {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.setServiceCompetences(selected.id, draftCompetences);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Compétences enregistrées.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveZones = async () => {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.setServiceZones(selected.id, draftZones);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Zones de couverture enregistrées.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Gestion des services municipaux
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Configurez les services techniques, leurs compétences métiers et leur périmètre
            géographique.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="ct-btn-primary"
        >
          <MaterialIcon name="add_circle" size={18} />
          <span>Créer un service</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm font-bold ${
            feedback.type === 'ok'
              ? 'bg-status-resolved-bg border-status-resolved-border text-status-resolved'
              : 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle bg-light-surface-variant font-display text-base font-bold text-primary-navy">
            Services ({services.length})
          </div>
          <div className="divide-y divide-border-subtle">
            {services.map((sv) => (
              <button
                key={sv.id}
                type="button"
                onClick={() => selectService(sv)}
                className={`w-full text-left p-4 hover:bg-light-surface-variant flex items-center justify-between gap-3 cursor-pointer ${
                  selected?.id === sv.id ? 'bg-light-primary-container/40' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-primary-navy truncate">{sv.nom}</div>
                  <div className="text-xs text-light-on-surface-variant mt-0.5">
                    {(sv.competences || []).length} compétence(s) • {(sv.zoneIds || []).length}{' '}
                    zone(s)
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                    sv.actif
                      ? 'bg-status-resolved-bg text-status-resolved'
                      : 'bg-status-rejected-bg text-status-rejected'
                  }`}
                >
                  {sv.actif ? 'Actif' : 'Inactif'}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 ct-card p-6 space-y-5">
          {!selected ? (
            <p className="text-sm text-light-on-surface-variant">Sélectionnez un service.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-primary-navy">
                    {selected.nom}
                  </h2>
                  <p className="text-xs text-light-on-surface-variant">{selected.email || '—'}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleToggle}
                  className={selected.actif ? 'ct-btn-danger' : 'ct-btn-teal'}
                >
                  {selected.actif ? 'Désactiver le service' : 'Activer le service'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['DETAILS', 'COMPETENCES', 'ZONES'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      tab === t
                        ? 'bg-primary-blue text-white'
                        : 'bg-light-surface-variant text-primary-navy'
                    }`}
                  >
                    {t === 'DETAILS'
                      ? 'Informations'
                      : t === 'COMPETENCES'
                        ? 'Compétences'
                        : 'Zones géographiques'}
                  </button>
                ))}
              </div>

              {tab === 'DETAILS' && (
                <form onSubmit={handleSaveDetails} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-primary-navy mb-1">Nom *</label>
                    <input
                      type="text"
                      value={editNom}
                      onChange={(e) => setEditNom(e.target.value)}
                      className="ct-input"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-primary-navy mb-1">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="ct-input"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold text-primary-navy mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="ct-input"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-primary-navy mb-1">
                        Téléphone
                      </label>
                      <input
                        type="tel"
                        value={editTel}
                        onChange={(e) => setEditTel(e.target.value)}
                        className="ct-input"
                      />
                    </div>
                  </div>
                  <button type="submit" disabled={busy} className="ct-btn-primary">
                    <MaterialIcon name="save" size={18} />
                    <span>Enregistrer</span>
                  </button>
                </form>
              )}

              {tab === 'COMPETENCES' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => {
                      const checked = draftCompetences.includes(t);
                      return (
                        <label
                          key={t}
                          className="p-3 rounded-lg border border-border-subtle bg-light-surface-variant flex items-center gap-2.5 text-sm cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDraftCompetences((prev) =>
                                checked ? prev.filter((x) => x !== t) : [...prev, t]
                              )
                            }
                            className="accent-primary-blue"
                          />
                          <span className="font-bold text-primary-navy">
                            {TYPE_PROBLEME_LABELS[t]}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveCompetences}
                    className="ct-btn-primary"
                  >
                    <MaterialIcon name="save" size={18} />
                    <span>Enregistrer les compétences</span>
                  </button>
                </div>
              )}

              {tab === 'ZONES' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                    {zones.map((z) => {
                      const checked = draftZones.includes(z.id);
                      return (
                        <label
                          key={z.id}
                          className="p-3 rounded-lg border border-border-subtle bg-light-surface-variant flex items-center gap-2.5 text-sm cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDraftZones((prev) =>
                                checked ? prev.filter((x) => x !== z.id) : [...prev, z.id]
                              )
                            }
                            className="accent-primary-blue"
                          />
                          <div>
                            <div className="font-bold text-primary-navy">{z.nom}</div>
                            <div className="text-[11px] text-light-on-surface-variant">
                              {ZONE_TYPE_LABELS[z.typeZone]}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveZones}
                    className="ct-btn-primary"
                  >
                    <MaterialIcon name="save" size={18} />
                    <span>Enregistrer la couverture</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary-navy/50 flex items-center justify-center p-4"
        >
          <form onSubmit={handleCreate} className="ct-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="font-display text-lg font-bold text-primary-navy">
                Nouveau service municipal
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-light-outline hover:text-primary-navy"
              >
                <MaterialIcon name="close" size={20} />
              </button>
            </div>
            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">Nom *</label>
              <input
                type="text"
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                className="ct-input"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">Description</label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="ct-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Email</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="ct-input"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={newTel}
                  onChange={(e) => setNewTel(e.target.value)}
                  className="ct-input"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="ct-btn-secondary"
              >
                Annuler
              </button>
              <button type="submit" disabled={busy} className="ct-btn-primary">
                Créer le service
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AgentsMgmtPage({
  agents,
  services,
  onRefresh,
}: {
  agents: Utilisateur[];
  services: Service[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);

  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [matricule, setMatricule] = useState('');
  const [fonction, setFonction] = useState('Agent Technique');
  const [idService, setIdService] = useState<number>(services[0]?.id || 1);
  const [password, setPassword] = useState('agent123');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agents.filter((a) => {
      if (serviceFilter !== 'ALL' && String(a.idService || '') !== serviceFilter) return false;
      if (q) {
        const hay = `${a.prenom} ${a.nom} ${a.email} ${a.matricule || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [agents, search, serviceFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api.createAgent({
        prenom: prenom.trim(),
        nom: nom.trim(),
        email: email.trim(),
        telephone: telephone.trim() || undefined,
        matricule: matricule.trim() || undefined,
        fonction: fonction.trim() || undefined,
        idService,
        password,
      });
      setPrenom('');
      setNom('');
      setEmail('');
      setTelephone('');
      setMatricule('');
      setCreateOpen(false);
      setFeedback({ type: 'ok', text: 'Compte agent créé avec succès.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la création.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (agent: Utilisateur) => {
    setBusy(true);
    setFeedback(null);
    try {
      await api.toggleAgent(agent.id, !agent.actif);
      setFeedback({
        type: 'ok',
        text: `Agent ${agent.prenom} ${agent.nom} ${agent.actif ? 'désactivé' : 'activé'}.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action refusée.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Gestion des agents municipaux
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Créez des comptes agents rattachés aux services et gérez leur statut d&apos;accès.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="ct-btn-primary">
          <MaterialIcon name="person_add" size={18} />
          <span>Créer un agent</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total agents" value={agents.length} icon="badge" tone="blue" />
        <StatCard
          label="Actifs"
          value={agents.filter((a) => a.actif).length}
          icon="check_circle"
          tone="green"
        />
        <StatCard
          label="Désactivés"
          value={agents.filter((a) => !a.actif).length}
          icon="block"
          tone="red"
        />
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm font-bold ${
            feedback.type === 'ok'
              ? 'bg-status-resolved-bg border-status-resolved-border text-status-resolved'
              : 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par nom, email ou matricule..."
          className="ct-input"
        />
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="ct-input"
        >
          <option value="ALL">Tous les services</option>
          {services.map((sv) => (
            <option key={sv.id} value={String(sv.id)}>
              {sv.nom}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="badge"
          title="Aucun agent trouvé"
          description="Modifiez vos filtres ou créez un nouveau compte agent."
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Matricule</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Fonction</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((a) => {
                  const sv = services.find((s) => s.id === a.idService);
                  return (
                    <tr key={a.id} className="hover:bg-light-surface-variant/60">
                      <td className="py-3 px-4 font-mono-stat text-xs font-bold text-primary-blue">
                        {a.matricule || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-primary-navy">
                          {a.prenom} {a.nom}
                        </div>
                        <div className="text-xs text-light-on-surface-variant">{a.email}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">{sv?.nom || '—'}</td>
                      <td className="py-3 px-4 text-xs">{a.fonction || 'Agent'}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            a.actif
                              ? 'bg-status-resolved-bg text-status-resolved'
                              : 'bg-status-rejected-bg text-status-rejected'
                          }`}
                        >
                          {a.actif ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggle(a)}
                          className={a.actif ? 'ct-btn-danger' : 'ct-btn-teal'}
                        >
                          {a.actif ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary-navy/50 flex items-center justify-center p-4"
        >
          <form onSubmit={handleCreate} className="ct-card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="font-display text-lg font-bold text-primary-navy">
                Créer un compte agent
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-light-outline hover:text-primary-navy"
              >
                <MaterialIcon name="close" size={20} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Prénom *</label>
                <input
                  type="text"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  className="ct-input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Nom *</label>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="ct-input"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="ct-input"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className="ct-input"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Service *</label>
                <select
                  value={idService}
                  onChange={(e) => setIdService(Number(e.target.value))}
                  className="ct-input"
                >
                  {services.map((sv) => (
                    <option key={sv.id} value={sv.id}>
                      {sv.nom}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Matricule</label>
                <input
                  type="text"
                  value={matricule}
                  onChange={(e) => setMatricule(e.target.value)}
                  placeholder="Auto si vide"
                  className="ct-input font-mono-stat"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Fonction</label>
                <input
                  type="text"
                  value={fonction}
                  onChange={(e) => setFonction(e.target.value)}
                  className="ct-input"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">
                  Mot de passe initial *
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="ct-input"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="ct-btn-secondary"
              >
                Annuler
              </button>
              <button type="submit" disabled={busy} className="ct-btn-primary">
                Créer l&apos;agent
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ZonesMgmtPage({
  zones,
  services,
  onRefresh,
}: {
  zones: ZoneGeographique[];
  services: Service[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeZone>('ALL');
  const [createOpen, setCreateOpen] = useState(false);

  const [nom, setNom] = useState('');
  const [typeZone, setTypeZone] = useState<TypeZone>('QUARTIER');
  const [idZoneParent, setIdZoneParent] = useState<string>('');
  const [codePostal, setCodePostal] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return zones.filter((z) => {
      if (typeFilter !== 'ALL' && z.typeZone !== typeFilter) return false;
      if (q) {
        const hay = `${z.nom} ${z.codePostal || ''} ${z.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [zones, search, typeFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.createZone({
        nom: nom.trim(),
        typeZone,
        idZoneParent: idZoneParent ? Number(idZoneParent) : null,
        codePostal: codePostal.trim() || undefined,
        description: description.trim() || undefined,
      });
      setNom('');
      setCodePostal('');
      setDescription('');
      setCreateOpen(false);
      setFeedback({ type: 'ok', text: 'Zone géographique créée.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la création.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Zones géographiques
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Hiérarchie territoriale des gouvernorats, délégations, municipalités et quartiers.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="ct-btn-primary">
          <MaterialIcon name="add_location_alt" size={18} />
          <span>Créer une zone</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm font-bold ${
            feedback.type === 'ok'
              ? 'bg-status-resolved-bg border-status-resolved-border text-status-resolved'
              : 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par nom ou code postal..."
          className="ct-input"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TypeZone)}
          className="ct-input"
        >
          <option value="ALL">Tous les niveaux</option>
          {(Object.keys(ZONE_TYPE_LABELS) as TypeZone[]).map((t) => (
            <option key={t} value={t}>
              {ZONE_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div className="ct-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                <th className="py-3 px-4">Nom</th>
                <th className="py-3 px-4">Niveau</th>
                <th className="py-3 px-4">Zone parente</th>
                <th className="py-3 px-4">Code postal</th>
                <th className="py-3 px-4">Services couvrants</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-sm">
              {filtered.map((z) => {
                const parent = zones.find((p) => p.id === z.idZoneParent);
                const covering = services.filter((sv) => (sv.zoneIds || []).includes(z.id));
                return (
                  <tr key={z.id} className="hover:bg-light-surface-variant/60">
                    <td className="py-3 px-4">
                      <div className="font-bold text-primary-navy">{z.nom}</div>
                      {z.description && (
                        <div className="text-xs text-light-on-surface-variant">{z.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-primary-blue">
                      {ZONE_TYPE_LABELS[z.typeZone]}
                    </td>
                    <td className="py-3 px-4 text-xs text-light-on-surface-variant">
                      {parent?.nom || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-stat text-xs">{z.codePostal || '—'}</td>
                    <td className="py-3 px-4 text-xs">
                      {covering.length === 0 ? (
                        <span className="text-light-outline">Aucun service</span>
                      ) : (
                        covering.map((sv) => sv.nom).join(', ')
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary-navy/50 flex items-center justify-center p-4"
        >
          <form onSubmit={handleCreate} className="ct-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="font-display text-lg font-bold text-primary-navy">
                Nouvelle zone géographique
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-light-outline hover:text-primary-navy"
              >
                <MaterialIcon name="close" size={20} />
              </button>
            </div>
            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">Nom *</label>
              <input
                type="text"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="ct-input"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">Type *</label>
                <select
                  value={typeZone}
                  onChange={(e) => setTypeZone(e.target.value as TypeZone)}
                  className="ct-input"
                >
                  {(Object.keys(ZONE_TYPE_LABELS) as TypeZone[]).map((t) => (
                    <option key={t} value={t}>
                      {ZONE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1">
                  Code postal
                </label>
                <input
                  type="text"
                  value={codePostal}
                  onChange={(e) => setCodePostal(e.target.value)}
                  className="ct-input font-mono-stat"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">
                Zone parente
              </label>
              <select
                value={idZoneParent}
                onChange={(e) => setIdZoneParent(e.target.value)}
                className="ct-input"
              >
                <option value="">Aucune (racine)</option>
                {zones.map((z) => (
                  <option key={z.id} value={String(z.id)}>
                    {z.nom} ({ZONE_TYPE_LABELS[z.typeZone]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="ct-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="ct-btn-secondary"
              >
                Annuler
              </button>
              <button type="submit" disabled={busy} className="ct-btn-primary">
                Créer la zone
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function GlobalStatsPage({ globalStats }: { globalStats: GlobalStats | null }) {
  const handleExportJson = () => {
    if (!globalStats) return;
    const blob = new Blob([JSON.stringify(globalStats, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civitrack-stats-${formatDateFr(new Date().toISOString()).replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!globalStats) {
    return (
      <div className="ct-card p-8 text-center text-sm text-light-on-surface-variant">
        Chargement des statistiques globales...
      </div>
    );
  }

  const total = Math.max(1, globalStats.total);
  const resRate = Math.round((globalStats.resolus / total) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Statistiques globales
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Indicateurs de performance municipaux par catégorie, statut, priorité et service.
          </p>
        </div>
        <button type="button" onClick={handleExportJson} className="ct-btn-secondary">
          <MaterialIcon name="download" size={18} />
          <span>Exporter JSON</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total dossiers" value={globalStats.total} icon="analytics" tone="blue" />
        <StatCard
          label="En attente"
          value={globalStats.enAttenteValidation}
          icon="hourglass_empty"
          tone="indigo"
        />
        <StatCard
          label="En cours de traitement"
          value={globalStats.enCoursTraitement}
          icon="engineering"
          tone="amber"
        />
        <StatCard
          label="Taux de résolution"
          value={`${resRate}%`}
          sublabel={`${globalStats.resolus} résolu(s)`}
          icon="check_circle"
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="ct-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-primary-navy">Par catégorie</h2>
          {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => {
            const cnt = globalStats.parType[t] || 0;
            const pct = Math.round((cnt / total) * 100);
            return (
              <div key={t} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>{TYPE_PROBLEME_LABELS[t]}</span>
                  <span className="font-mono-stat text-primary-blue">{cnt}</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-variant overflow-hidden">
                  <div className="h-full bg-primary-blue" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="ct-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-primary-navy">Par statut</h2>
          {(Object.keys(STATUT_SIGNALEMENT_LABELS) as StatutSignalement[]).map((st) => {
            const cnt = globalStats.parStatut[st] || 0;
            const pct = Math.round((cnt / total) * 100);
            return (
              <div key={st} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>{STATUT_SIGNALEMENT_LABELS[st]}</span>
                  <span className="font-mono-stat text-primary-blue">{cnt}</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-variant overflow-hidden">
                  <div className="h-full bg-secondary-teal" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="ct-card p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-primary-navy">Par priorité</h2>
          {(Object.keys(PRIORITE_LABELS) as Priorite[]).map((p) => {
            const cnt = globalStats.parPriorite[p] || 0;
            const pct = Math.round((cnt / total) * 100);
            return (
              <div key={p} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>{PRIORITE_LABELS[p]}</span>
                  <span className="font-mono-stat text-primary-blue">{cnt}</span>
                </div>
                <div className="h-2 rounded-full bg-light-surface-variant overflow-hidden">
                  <div className="h-full bg-primary-navy" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ct-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border-subtle bg-light-surface-variant font-display text-base font-bold text-primary-navy">
          Performance par service
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4">Signalements</th>
                <th className="py-3 px-4">Résolus</th>
                <th className="py-3 px-4">Interventions totales</th>
                <th className="py-3 px-4">En cours</th>
                <th className="py-3 px-4">Terminées</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-sm">
              {globalStats.parService.map((sv) => (
                <tr key={sv.idService}>
                  <td className="py-3 px-4 font-bold text-primary-navy">{sv.nom}</td>
                  <td className="py-3 px-4 font-mono-stat">{sv.totalSignalements}</td>
                  <td className="py-3 px-4 font-mono-stat text-status-resolved">{sv.resolus}</td>
                  <td className="py-3 px-4 font-mono-stat">{sv.totalInterventions}</td>
                  <td className="py-3 px-4 font-mono-stat text-status-in-progress">
                    {sv.interventionsEnCours}
                  </td>
                  <td className="py-3 px-4 font-mono-stat">{sv.interventionsTerminees}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
