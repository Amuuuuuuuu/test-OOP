import { LogIn, UserPlus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api, setStoredToken } from '../api';
import type { Utilisateur } from '../types';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (user: Utilisateur) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Citoyenne (Amira)', email: 'citoyen@civitrack.tn', pass: 'citoyen123', role: 'CITOYEN' },
  { label: 'Agent Voirie (Karim)', email: 'agent.voirie@civitrack.tn', pass: 'agent123', role: 'AGENT' },
  { label: 'Agent Police (Salma)', email: 'agent.police@civitrack.tn', pass: 'agent123', role: 'AGENT' },
  { label: 'Admin Central (Mehdi)', email: 'admin@civitrack.tn', pass: 'admin123', role: 'ADMINISTRATEUR' },
];

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [adresse, setAdresse] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register({ nom, prenom, email, telephone, adresse, password });
      setStoredToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’authentification');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPass: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(demoEmail, demoPass);
      setStoredToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-base font-semibold text-slate-900">
            {mode === 'login' ? 'Connexion à CiviTrack' : 'Inscription Citoyen'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-1.5 rounded-md text-xs font-medium ${
                mode === 'login' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-1.5 rounded-md text-xs font-medium ${
                mode === 'register' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'
              }`}
            >
              Créer un compte
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Prénom *"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Nom *"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <input
              type="email"
              required
              placeholder="Adresse email *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            {mode === 'register' && (
              <>
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Adresse"
                  value={adresse}
                  onChange={(e) => setAdresse(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </>
            )}

            <input
              type="password"
              required
              minLength={6}
              placeholder="Mot de passe *"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50"
            >
              {mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  Connexion
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Créer mon compte citoyen
                </>
              )}
            </button>
          </form>

          {mode === 'login' && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-xs font-medium text-slate-500">
                Accès rapide (comptes de démonstration) :
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => quickLogin(acc.email, acc.pass)}
                    className="text-left p-2 rounded-lg border border-slate-200 hover:border-sky-400 hover:bg-sky-50/50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-800">{acc.label}</div>
                    <div className="text-[11px] text-slate-500 truncate">{acc.email}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
