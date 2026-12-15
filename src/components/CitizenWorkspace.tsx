import { Bell, CheckCheck, KeyRound, Save, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  STATUT_SIGNALEMENT_COLORS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type { Notification, SignalementSummary, Utilisateur } from '../types';

interface CitizenWorkspaceProps {
  user: Utilisateur;
  mySignalements: SignalementSummary[];
  notifications: Notification[];
  onSelectSignalement: (id: number) => void;
  onUserUpdated: (user: Utilisateur) => void;
  onRefreshNotifications: () => void;
  onOpenTrackModal: () => void;
}

export function CitizenWorkspace({
  user,
  mySignalements,
  notifications,
  onSelectSignalement,
  onUserUpdated,
  onRefreshNotifications,
  onOpenTrackModal,
}: CitizenWorkspaceProps) {
  const [nom, setNom] = useState(user.nom);
  const [prenom, setPrenom] = useState(user.prenom);
  const [telephone, setTelephone] = useState(user.telephone ?? '');
  const [adresse, setAdresse] = useState(user.adresse ?? '');
  const [rayon, setRayon] = useState(user.rayonNotification ?? 2);
  const [inApp, setInApp] = useState(user.notificationsInApp ?? true);
  const [emailNotif, setEmailNotif] = useState(user.notificationsEmail ?? false);
  const [smsNotif, setSmsNotif] = useState(user.notificationsSMS ?? false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const updatedUser = await api.updateProfile({
        nom,
        prenom,
        telephone,
        adresse,
        rayonNotification: Number(rayon),
        notificationsInApp: inApp,
        notificationsEmail: emailNotif,
        notificationsSMS: smsNotif,
      });
      onUserUpdated(updatedUser);
      setSavedMsg('Profil et préférences enregistrés.');
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la mise à jour');
    }
  };

  const unreadCount = notifications.filter((n) => !n.dateLecture).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Historique des signalements */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Mes signalements ({mySignalements.length})
            </h2>
            <p className="text-xs text-slate-500">
              Points citoyens cumulés : <strong>{user.points ?? 0} pts</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTrackModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-300 bg-sky-50 text-sky-800 text-xs font-medium hover:bg-sky-100"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Rattacher un signalement anonyme
          </button>
        </div>

        {mySignalements.length === 0 ? (
          <div className="p-8 rounded-xl border border-slate-200 bg-white text-center text-sm text-slate-500">
            Vous n’avez pas encore de signalement lié à votre compte.
          </div>
        ) : (
          <div className="space-y-3">
            {mySignalements.map((s) => (
              <div
                key={s.id}
                onClick={() => onSelectSignalement(s.id)}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-sky-300 cursor-pointer transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                      {s.reference}
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded border ${STATUT_SIGNALEMENT_COLORS[s.statut]}`}
                    >
                      {STATUT_SIGNALEMENT_LABELS[s.statut]}
                    </span>
                    {s.priorite && (
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded border ${PRIORITE_COLORS[s.priorite]}`}
                      >
                        {PRIORITE_LABELS[s.priorite]}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(s.dateCreation).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <div className="font-medium text-slate-900">{s.titre}</div>
                <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                  <span>{TYPE_PROBLEME_LABELS[s.typeProbleme]}</span>
                  <span>{s.zoneNom}</span>
                  {s.serviceAffecteNom && (
                    <span className="text-indigo-700">{s.serviceAffecteNom}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Notifications */}
        <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-600" />
              Notifications ({unreadCount} non lue{unreadCount > 1 ? 's' : ''})
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await api.markAllNotificationsRead();
                  onRefreshNotifications();
                }}
                className="inline-flex items-center gap-1 text-xs text-sky-700 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tout marquer comme lu
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune notification.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={async () => {
                    if (!n.dateLecture) {
                      await api.markNotificationRead(n.id);
                      onRefreshNotifications();
                    }
                    if (n.idSignalement) onSelectSignalement(n.idSignalement);
                  }}
                  className={`p-3 rounded-lg border text-xs cursor-pointer ${
                    n.dateLecture
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-sky-50/60 border-sky-200 text-slate-900'
                  }`}
                >
                  <div className="flex justify-between font-semibold">
                    <span>{n.titre}</span>
                    <span className="text-[11px] font-normal text-slate-400">
                      {new Date(n.dateCreation).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <p className="mt-0.5">{n.contenu}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Profil & Préférences (UC13, UC14) */}
      <form
        onSubmit={handleSaveProfile}
        className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 h-fit"
      >
        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
          <UserIcon className="w-4 h-4 text-slate-600" />
          Mon profil & préférences
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {errorMsg}
          </div>
        )}

        {savedMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            {savedMsg}
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-600 mb-1">Prénom</label>
            <input
              type="text"
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Nom</label>
            <input
              type="text"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Téléphone</label>
            <input
              type="text"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Adresse</label>
            <input
              type="text"
              value={adresse}
              onChange={(e) => setAdresse(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">
              Rayon de notification proximité (km)
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={rayon}
              onChange={(e) => setRayon(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div className="pt-2 space-y-2 border-t border-slate-200">
            <div className="font-medium text-slate-700">Canaux de notification (UC14)</div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={inApp}
                onChange={(e) => setInApp(e.target.checked)}
              />
              Notifications dans l’application
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={emailNotif}
                onChange={(e) => setEmailNotif(e.target.checked)}
              />
              Notifications par Email
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={smsNotif}
                onChange={(e) => setSmsNotif(e.target.checked)}
              />
              Notifications par SMS
            </label>
          </div>
        </div>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
        >
          <Save className="w-3.5 h-3.5" />
          Enregistrer les préférences
        </button>
      </form>
    </div>
  );
}
