import { KeyRound, Link2, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import type { SignalementDetail, Utilisateur } from '../types';

interface AnonymousTrackModalProps {
  currentUser: Utilisateur | null;
  onClose: () => void;
  onFound: (detail: SignalementDetail) => void;
}

export function AnonymousTrackModal({
  currentUser,
  onClose,
  onFound,
}: AnonymousTrackModalProps) {
  const [reference, setReference] = useState('');
  const [codeSuivi, setCodeSuivi] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const detail = await api.trackAnonymous(reference, codeSuivi);
      onFound(detail);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vérification impossible');
    } finally {
      setLoading(false);
    }
  };

  const handleLink = async () => {
    setError(null);
    setLoading(true);
    try {
      const detail = await api.linkAnonymous(reference, codeSuivi);
      onFound(detail);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rattachement impossible');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Suivi de signalement anonyme
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleTrack} className="p-5 space-y-4">
          <p className="text-xs text-slate-600">
            Saisissez la référence et le code secret Base32 fournis lors de la création anonyme.
            Pour tester rapidement : <span className="font-mono font-semibold">CT-2026-0003</span> /{' '}
            <span className="font-mono font-semibold">CIVI7TRACK9ANON3XYZ2</span>
          </p>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Référence du signalement
            </label>
            <input
              type="text"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex. CT-2026-0003"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Code de suivi secret
            </label>
            <input
              type="text"
              required
              value={codeSuivi}
              onChange={(e) => setCodeSuivi(e.target.value)}
              placeholder="Code Base32 à 20 caractères"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              Consulter le dossier
            </button>

            {currentUser?.role === 'CITOYEN' && (
              <button
                type="button"
                disabled={loading || !reference || !codeSuivi}
                onClick={handleLink}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-sky-300 bg-sky-50 text-sky-800 text-sm font-medium hover:bg-sky-100 disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
                Rattacher à mon compte citoyen
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
