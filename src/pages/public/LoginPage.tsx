import React, { useState } from 'react';
import { api, setStoredToken } from '../../api';
import { MaterialIcon } from '../../components/ui/CivicPrimitives';
import type { NavParams, RouteId } from '../../routes';
import type { Utilisateur } from '../../types';

interface LoginPageProps {
  onSuccess: (user: Utilisateur) => void;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Citoyen', email: 'citoyen@civitrack.tn', pass: 'citoyen123', badge: 'Citoyen' },
  { label: 'Agent Voirie', email: 'agent.voirie@civitrack.tn', pass: 'agent123', badge: 'Agent' },
  { label: 'Administrateur', email: 'admin@civitrack.tn', pass: 'admin123', badge: 'Admin' },
];

export function LoginPage({ onSuccess, onNavigate }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Veuillez saisir votre adresse e-mail et votre mot de passe.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(trimmedEmail, password);
      setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Identifiants invalides.');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="max-w-lg mx-auto py-4 sm:py-8">
      <div className="ct-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-light-primary-container border border-border-subtle flex items-center justify-center p-2">
            <img src="/civitrack-logo.png" alt="CiviTrack" className="w-10 h-10 object-contain" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-navy">
              Connexion à CiviTrack
            </h1>
            <p className="text-sm text-light-on-surface-variant mt-1">
              Accédez à votre espace citoyen, agent ou administrateur.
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
          <div>
            <label htmlFor="login-email" className="block text-sm font-bold text-primary-navy mb-1.5">
              Adresse e-mail
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-light-outline pointer-events-none">
                <MaterialIcon name="mail" size={18} />
              </span>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.tn"
                className="ct-input pl-10"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-sm font-bold text-primary-navy">
                Mot de passe
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen((v) => !v)}
                className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
              >
                Mot de passe oublié ?
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-light-outline pointer-events-none">
                <MaterialIcon name="lock" size={18} />
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ct-input pl-10 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-outline hover:text-primary-navy p-1 cursor-pointer"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                <MaterialIcon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
              </button>
            </div>
          </div>

          {forgotOpen && (
            <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle text-xs text-light-on-surface-variant flex items-start gap-2">
              <MaterialIcon name="info" size={16} className="text-primary-blue mt-0.5" />
              <span>
                La réinitialisation en libre-service n&apos;est pas activée sur cette instance.
                Contactez un administrateur municipal pour réinitialiser votre accès.
              </span>
            </div>
          )}

          <button type="submit" disabled={loading} className="ct-btn-primary w-full">
            <MaterialIcon name={loading ? 'sync' : 'login'} size={18} />
            <span>{loading ? 'Connexion en cours...' : 'Se connecter'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-border-subtle space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-light-on-surface-variant">
            Comptes d&apos;évaluation disponibles
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => quickFill(acc.email, acc.pass)}
                className="text-left p-2.5 rounded-lg border border-border-subtle bg-light-surface-variant hover:border-primary-blue hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-primary-navy">{acc.label}</div>
                <div className="text-[11px] text-light-on-surface-variant truncate">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-light-on-surface-variant">Pas encore de compte citoyen ?</span>
          <button
            type="button"
            onClick={() => onNavigate('REGISTER')}
            className="font-bold text-primary-blue hover:underline cursor-pointer"
          >
            Créer un compte
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs text-light-on-surface-variant">
        <button
          type="button"
          onClick={() => onNavigate('PUBLIC_MAP')}
          className="inline-flex items-center gap-1 hover:text-primary-navy cursor-pointer"
        >
          <MaterialIcon name="map" size={15} />
          <span>Consulter la carte publique</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('ANONYMOUS_TRACK')}
          className="inline-flex items-center gap-1 hover:text-primary-navy cursor-pointer"
        >
          <MaterialIcon name="search" size={15} />
          <span>Suivre un signalement anonyme</span>
        </button>
      </div>
    </div>
  );
}
