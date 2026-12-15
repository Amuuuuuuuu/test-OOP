import React, { useState } from 'react';
import { api, setStoredToken } from '../../api';
import { MaterialIcon } from '../../components/ui/CivicPrimitives';
import type { NavParams, RouteId } from '../../routes';
import type { Utilisateur } from '../../types';

interface RegisterPageProps {
  onSuccess: (user: Utilisateur) => void;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

export function RegisterPage({ onSuccess, onNavigate }: RegisterPageProps) {
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [adresse, setAdresse] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notificationsEmail, setNotificationsEmail] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!prenom.trim() || !nom.trim() || !email.trim() || !password) {
      setError('Veuillez renseigner tous les champs obligatoires.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setError('La confirmation du mot de passe ne correspond pas.');
      return;
    }
    if (!acceptTerms) {
      setError('Veuillez accepter les conditions d’utilisation du service civique.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        prenom: prenom.trim(),
        nom: nom.trim(),
        email: email.trim(),
        telephone: telephone.trim() || undefined,
        adresse: adresse.trim() || undefined,
        password,
        notificationsEmail,
      });
      setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création du compte.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-4 sm:py-8">
      <div className="ct-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-light-primary-container border border-border-subtle flex items-center justify-center p-2 shrink-0">
            <img src="/civitrack-logo.png" alt="CiviTrack" className="w-8 h-8 object-contain" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-navy">
              Inscription Citoyen
            </h1>
            <p className="text-sm text-light-on-surface-variant">
              Suivez vos signalements, recevez des notifications et gagnez des points civiques.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm flex items-start gap-2.5"
          >
            <MaterialIcon name="error" size={18} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-prenom" className="block text-sm font-bold text-primary-navy mb-1.5">
                Prénom *
              </label>
              <input
                id="reg-prenom"
                type="text"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder="Amira"
                className="ct-input"
                required
              />
            </div>
            <div>
              <label htmlFor="reg-nom" className="block text-sm font-bold text-primary-navy mb-1.5">
                Nom *
              </label>
              <input
                id="reg-nom"
                type="text"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ben Salah"
                className="ct-input"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-bold text-primary-navy mb-1.5">
                Adresse e-mail *
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amira@exemple.tn"
                className="ct-input"
                required
              />
            </div>
            <div>
              <label htmlFor="reg-tel" className="block text-sm font-bold text-primary-navy mb-1.5">
                Téléphone
              </label>
              <input
                id="reg-tel"
                type="tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="+216 55 000 000"
                className="ct-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-adresse" className="block text-sm font-bold text-primary-navy mb-1.5">
              Adresse de résidence (optionnelle)
            </label>
            <input
              id="reg-adresse"
              type="text"
              value={adresse}
              onChange={(e) => setAdresse(e.target.value)}
              placeholder="Avenue Habib Bourguiba, Tunis"
              className="ct-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-pass" className="block text-sm font-bold text-primary-navy mb-1.5">
                Mot de passe * (min. 6 car.)
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="ct-input pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-outline hover:text-primary-navy p-1 cursor-pointer"
                  aria-label="Afficher ou masquer"
                >
                  <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="reg-pass-confirm" className="block text-sm font-bold text-primary-navy mb-1.5">
                Confirmer le mot de passe *
              </label>
              <input
                id="reg-pass-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••"
                className="ct-input"
                required
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 text-sm text-light-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEmail}
                onChange={(e) => setNotificationsEmail(e.target.checked)}
                className="mt-1 rounded border-border-default text-primary-blue"
              />
              <span>Recevoir les mises à jour de mes signalements par e-mail.</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm text-light-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-1 rounded border-border-default text-primary-blue"
              />
              <span>
                J&apos;accepte la charte d&apos;usage civique de CiviTrack et m&apos;engage à soumettre des
                signalements exacts.
              </span>
            </label>
          </div>

          <button type="submit" disabled={loading} className="ct-btn-primary w-full">
            <MaterialIcon name={loading ? 'sync' : 'person_add'} size={18} />
            <span>{loading ? 'Création du compte...' : 'Créer mon compte citoyen'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-light-on-surface-variant">Vous avez déjà un compte ?</span>
          <button
            type="button"
            onClick={() => onNavigate('LOGIN')}
            className="font-bold text-primary-blue hover:underline cursor-pointer"
          >
            Se connecter
          </button>
        </div>
      </div>
    </div>
  );
}
