import React, { useState } from 'react';
import { api } from '../../api';
import { MaterialIcon, formatDateFr } from '../../components/ui/CivicPrimitives';
import { roleLabel } from '../../routes';
import type { Service, Utilisateur } from '../../types';

interface ProfilePageProps {
  currentUser: Utilisateur;
  services: Service[];
  onUserUpdated: (user: Utilisateur) => void;
  onLogout: () => Promise<void>;
}

type ProfileTab = 'INFO' | 'NOTIFS' | 'SECURITY';

export function ProfilePage({
  currentUser,
  services,
  onUserUpdated,
  onLogout,
}: ProfilePageProps) {
  const [tab, setTab] = useState<ProfileTab>('INFO');

  // Personal info state
  const [prenom, setPrenom] = useState(currentUser.prenom || '');
  const [nom, setNom] = useState(currentUser.nom || '');
  const [telephone, setTelephone] = useState(currentUser.telephone || '');
  const [adresse, setAdresse] = useState(currentUser.adresse || '');

  // Citizen notification preferences state
  const [notifInApp, setNotifInApp] = useState(currentUser.notificationsInApp ?? true);
  const [notifEmail, setNotifEmail] = useState(currentUser.notificationsEmail ?? true);
  const [notifSms, setNotifSms] = useState(currentUser.notificationsSMS ?? false);
  const [rayon, setRayon] = useState<number>(currentUser.rayonNotification ?? 5);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const initials = `${currentUser.prenom?.[0] || ''}${currentUser.nom?.[0] || ''}`.toUpperCase() || 'CT';
  const assignedService = currentUser.idService
    ? services.find((s) => s.id === currentUser.idService)?.nom
    : null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!prenom.trim() || !nom.trim()) {
      setFeedback({ type: 'err', text: 'Le prénom et le nom sont obligatoires.' });
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        prenom: prenom.trim(),
        nom: nom.trim(),
        telephone: telephone.trim(),
        adresse: currentUser.role === 'CITOYEN' ? adresse.trim() : undefined,
      });
      onUserUpdated(updated);
      setFeedback({ type: 'ok', text: 'Informations personnelles mises à jour.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifs = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        notificationsInApp: notifInApp,
        notificationsEmail: notifEmail,
        notificationsSMS: notifSms,
        rayonNotification: rayon,
      });
      onUserUpdated(updated);
      setFeedback({ type: 'ok', text: 'Préférences de notifications enregistrées.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible de mettre à jour les préférences.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentPassword || !newPassword) {
      setFeedback({ type: 'err', text: 'Veuillez remplir tous les champs de mot de passe.' });
      return;
    }
    if (newPassword.length < 6) {
      setFeedback({
        type: 'err',
        text: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({
        type: 'err',
        text: 'La confirmation ne correspond pas au nouveau mot de passe.',
      });
      return;
    }
    setSaving(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ type: 'ok', text: 'Mot de passe modifié avec succès.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur lors du changement de mot de passe.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary-navy">Mon profil</h1>
        <p className="text-sm text-light-on-surface-variant mt-0.5">
          Gérez vos coordonnées, préférences de notification et la sécurité de votre compte.
        </p>
      </div>

      {/* Summary header card */}
      <div className="ct-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-navy text-white flex items-center justify-center font-display text-2xl font-bold shrink-0">
            {initials}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-primary-navy">
                {currentUser.prenom} {currentUser.nom}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-light-primary-container text-primary-blue">
                {roleLabel(currentUser.role)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-status-resolved-bg text-status-resolved">
                Compte actif
              </span>
            </div>
            <p className="text-sm text-light-on-surface-variant">{currentUser.email}</p>
            <p className="text-xs text-light-outline">
              Membre depuis le {formatDateFr(currentUser.dateCreation)}
              {currentUser.role === 'CITOYEN' && typeof currentUser.points === 'number'
                ? ` • ${currentUser.points} points civiques`
                : ''}
              {currentUser.matricule ? ` • Matricule ${currentUser.matricule}` : ''}
              {assignedService ? ` • ${assignedService}` : ''}
            </p>
          </div>
        </div>
        <button type="button" onClick={onLogout} className="ct-btn-secondary">
          <MaterialIcon name="logout" size={18} />
          <span>Se déconnecter</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-3">
        <button
          type="button"
          onClick={() => {
            setTab('INFO');
            setFeedback(null);
          }}
          className={`px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
            tab === 'INFO'
              ? 'bg-primary-blue text-white'
              : 'bg-light-surface border border-border-subtle text-primary-navy hover:bg-light-surface-variant'
          }`}
        >
          <MaterialIcon name="person" size={18} />
          <span>Informations personnelles</span>
        </button>
        {currentUser.role === 'CITOYEN' && (
          <button
            type="button"
            onClick={() => {
              setTab('NOTIFS');
              setFeedback(null);
            }}
            className={`px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
              tab === 'NOTIFS'
                ? 'bg-primary-blue text-white'
                : 'bg-light-surface border border-border-subtle text-primary-navy hover:bg-light-surface-variant'
            }`}
          >
            <MaterialIcon name="notifications_active" size={18} />
            <span>Notifications</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setTab('SECURITY');
            setFeedback(null);
          }}
          className={`px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
            tab === 'SECURITY'
              ? 'bg-primary-blue text-white'
              : 'bg-light-surface border border-border-subtle text-primary-navy hover:bg-light-surface-variant'
          }`}
        >
          <MaterialIcon name="shield" size={18} />
          <span>Sécurité</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 rounded-lg text-sm flex items-center gap-2.5 border ${
            feedback.type === 'ok'
              ? 'bg-status-resolved-bg border-status-resolved-border text-status-resolved'
              : 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
          }`}
        >
          <MaterialIcon name={feedback.type === 'ok' ? 'check_circle' : 'error'} size={18} />
          <span>{feedback.text}</span>
        </div>
      )}

      {tab === 'INFO' && (
        <form onSubmit={handleSaveProfile} className="ct-card p-6 space-y-5 max-w-2xl">
          <h3 className="font-display text-lg font-semibold text-primary-navy">
            Coordonnées du compte
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-prenom" className="block text-sm font-bold text-primary-navy mb-1.5">
                Prénom *
              </label>
              <input
                id="prof-prenom"
                type="text"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                className="ct-input"
                required
              />
            </div>
            <div>
              <label htmlFor="prof-nom" className="block text-sm font-bold text-primary-navy mb-1.5">
                Nom *
              </label>
              <input
                id="prof-nom"
                type="text"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="ct-input"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-email" className="block text-sm font-bold text-primary-navy mb-1.5">
                Adresse e-mail
              </label>
              <input
                id="prof-email"
                type="email"
                value={currentUser.email}
                disabled
                className="ct-input"
              />
            </div>
            <div>
              <label htmlFor="prof-tel" className="block text-sm font-bold text-primary-navy mb-1.5">
                Téléphone
              </label>
              <input
                id="prof-tel"
                type="tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                className="ct-input"
              />
            </div>
          </div>

          {currentUser.role === 'CITOYEN' && (
            <div>
              <label htmlFor="prof-adr" className="block text-sm font-bold text-primary-navy mb-1.5">
                Adresse
              </label>
              <input
                id="prof-adr"
                type="text"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                className="ct-input"
              />
            </div>
          )}

          {currentUser.role !== 'CITOYEN' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle">
              <div>
                <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                  Matricule
                </div>
                <div className="font-mono-stat text-sm font-bold text-primary-navy mt-0.5">
                  {currentUser.matricule || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                  Fonction
                </div>
                <div className="text-sm font-bold text-primary-navy mt-0.5">
                  {currentUser.fonction || '—'}
                </div>
              </div>
            </div>
          )}

          <div className="pt-2">
            <button type="submit" disabled={saving} className="ct-btn-primary">
              <MaterialIcon name="save" size={18} />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'NOTIFS' && currentUser.role === 'CITOYEN' && (
        <form onSubmit={handleSaveNotifs} className="ct-card p-6 space-y-5 max-w-2xl">
          <h3 className="font-display text-lg font-semibold text-primary-navy">
            Canaux et périmètre d&apos;alerte
          </h3>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-lg border border-border-subtle bg-light-surface-variant cursor-pointer">
              <div>
                <div className="text-sm font-bold text-primary-navy">Notifications dans l&apos;application</div>
                <div className="text-xs text-light-on-surface-variant">
                  Afficher les mises à jour dans votre centre de notifications CiviTrack.
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifInApp}
                onChange={(e) => setNotifInApp(e.target.checked)}
                className="w-4 h-4 accent-primary-blue"
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-lg border border-border-subtle bg-light-surface-variant cursor-pointer">
              <div>
                <div className="text-sm font-bold text-primary-navy">Notifications par e-mail</div>
                <div className="text-xs text-light-on-surface-variant">
                  Recevoir un e-mail lors de la validation, affectation ou résolution.
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifEmail}
                onChange={(e) => setNotifEmail(e.target.checked)}
                className="w-4 h-4 accent-primary-blue"
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-lg border border-border-subtle bg-light-surface-variant cursor-pointer">
              <div>
                <div className="text-sm font-bold text-primary-navy">Alertes SMS urgentes</div>
                <div className="text-xs text-light-on-surface-variant">
                  Recevoir un SMS en cas d&apos;intervention urgente dans votre secteur.
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifSms}
                onChange={(e) => setNotifSms(e.target.checked)}
                className="w-4 h-4 accent-primary-blue"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="prof-rayon" className="text-sm font-bold text-primary-navy">
                Rayon de veille géographique
              </label>
              <span className="font-mono-stat text-sm font-bold text-primary-blue">{rayon} km</span>
            </div>
            <input
              id="prof-rayon"
              type="range"
              min={1}
              max={25}
              value={rayon}
              onChange={(e) => setRayon(Number(e.target.value))}
              className="w-full accent-primary-blue"
            />
          </div>

          <button type="submit" disabled={saving} className="ct-btn-primary">
            <MaterialIcon name="save" size={18} />
            <span>{saving ? 'Enregistrement...' : 'Enregistrer les préférences'}</span>
          </button>
        </form>
      )}

      {tab === 'SECURITY' && (
        <form onSubmit={handleChangePassword} className="ct-card p-6 space-y-4 max-w-2xl">
          <h3 className="font-display text-lg font-semibold text-primary-navy">
            Changer le mot de passe
          </h3>
          <div>
            <label htmlFor="sec-cur" className="block text-sm font-bold text-primary-navy mb-1.5">
              Mot de passe actuel *
            </label>
            <input
              id="sec-cur"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="ct-input"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sec-new" className="block text-sm font-bold text-primary-navy mb-1.5">
                Nouveau mot de passe * (min. 6 car.)
              </label>
              <input
                id="sec-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="ct-input"
                required
              />
            </div>
            <div>
              <label htmlFor="sec-conf" className="block text-sm font-bold text-primary-navy mb-1.5">
                Confirmer *
              </label>
              <input
                id="sec-conf"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="ct-input"
                required
              />
            </div>
          </div>
          <div className="pt-2">
            <button type="submit" disabled={saving} className="ct-btn-primary">
              <MaterialIcon name="lock_reset" size={18} />
              <span>{saving ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
