import type {
  GlobalStats,
  Notification,
  Priorite,
  Service,
  SignalementDetail,
  SignalementSummary,
  Utilisateur,
  ZoneGeographique,
} from './types';

const TOKEN_KEY = 'civitrack_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: Utilisateur | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ token: string; user: Utilisateur }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    nom: string;
    prenom: string;
    email: string;
    telephone?: string;
    adresse?: string;
    password: string;
  }) =>
    request<{ token: string; user: Utilisateur }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: Partial<Utilisateur>) =>
    request<{ user: Utilisateur }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Referentials
  getZones: () => request<ZoneGeographique[]>('/api/zones'),
  createZone: (payload: {
    nom: string;
    typeZone: string;
    idZoneParent?: number | null;
    codePostal?: string;
    description?: string;
    lat?: number;
    lng?: number;
  }) =>
    request<ZoneGeographique>('/api/zones', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  detectZone: (lat: number, lng: number) =>
    request<{ zone: ZoneGeographique | null }>(`/api/zones/detect?lat=${lat}&lng=${lng}`),
  getServices: () => request<Service[]>('/api/services'),
  createService: (payload: Partial<Service>) =>
    request<Service>('/api/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateService: (id: number, payload: Partial<Service>) =>
    request<Service>(`/api/services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAgents: () => request<Utilisateur[]>('/api/agents'),
  createAgent: (payload: Record<string, unknown>) =>
    request<Utilisateur>('/api/agents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Signalements
  getPublicSignalements: () => request<SignalementSummary[]>('/api/signalements/public'),
  getMySignalements: () => request<SignalementSummary[]>('/api/signalements/mine'),
  getAdminSignalements: () => request<SignalementSummary[]>('/api/signalements/admin'),
  getServiceSignalements: () => request<SignalementSummary[]>('/api/signalements/service'),
  getSignalementDetail: (id: number) => request<SignalementDetail>(`/api/signalements/${id}`),
  createSignalement: (payload: Record<string, unknown>) =>
    request<{ signalement: SignalementDetail; idempotentReplay: boolean }>(
      '/api/signalements',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  trackAnonymous: (reference: string, codeSuivi: string) =>
    request<SignalementDetail>('/api/signalements/suivi-anonyme', {
      method: 'POST',
      body: JSON.stringify({ reference, codeSuivi }),
    }),
  linkAnonymous: (reference: string, codeSuivi: string) =>
    request<SignalementDetail>('/api/signalements/lier-anonyme', {
      method: 'POST',
      body: JSON.stringify({ reference, codeSuivi }),
    }),

  // Citizen interactions
  addComment: (id: number, contenu: string) =>
    request('/api/signalements/' + id + '/commentaires', {
      method: 'POST',
      body: JSON.stringify({ contenu }),
    }),
  toggleConfirmation: (id: number, commentaire?: string) =>
    request<{ active: boolean }>(`/api/signalements/${id}/confirmations`, {
      method: 'POST',
      body: JSON.stringify({ commentaire }),
    }),
  addUpdatedPhoto: (id: number, payload: { nomFichier: string; dataUrl: string; description?: string }) =>
    request(`/api/signalements/${id}/photos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createContestation: (id: number, motif: string) =>
    request(`/api/signalements/${id}/contestations`, {
      method: 'POST',
      body: JSON.stringify({ motif }),
    }),

  // Admin
  validateSignalement: (id: number, priorite: Priorite, commentaire?: string) =>
    request<SignalementDetail>(`/api/admin/signalements/${id}/valider`, {
      method: 'POST',
      body: JSON.stringify({ priorite, commentaire }),
    }),
  rejectSignalement: (id: number, motif: string) =>
    request<SignalementDetail>(`/api/admin/signalements/${id}/rejeter`, {
      method: 'POST',
      body: JSON.stringify({ motif }),
    }),
  markDuplicate: (id: number, idSignalementOriginal: number, commentaire?: string) =>
    request<SignalementDetail>(`/api/admin/signalements/${id}/doublon`, {
      method: 'POST',
      body: JSON.stringify({ idSignalementOriginal, commentaire }),
    }),
  assignService: (id: number, idService: number, commentaire?: string) =>
    request<SignalementDetail>(`/api/admin/signalements/${id}/affecter`, {
      method: 'POST',
      body: JSON.stringify({ idService, commentaire }),
    }),
  resolveSignalement: (id: number, commentaire?: string) =>
    request<SignalementDetail>(`/api/admin/signalements/${id}/resoudre`, {
      method: 'POST',
      body: JSON.stringify({ commentaire }),
    }),
  getAdminContestations: () =>
    request<
      Array<{
        id: number;
        idSignalement: number;
        idCitoyen: number;
        citoyenNom: string;
        signalementReference: string;
        signalementTitre: string;
        motif: string;
        dateCreation: string;
        statutContestation: 'EN_ATTENTE' | 'ACCEPTEE' | 'REJETEE';
        decisionAdmin?: string;
        dateDecision?: string;
      }>
    >('/api/admin/contestations'),
  processContestation: (
    id: number,
    decision: 'ACCEPTEE' | 'REJETEE',
    decisionAdmin: string,
    nouvellePriorite?: Priorite
  ) =>
    request<SignalementDetail>(`/api/admin/contestations/${id}/traiter`, {
      method: 'POST',
      body: JSON.stringify({ decision, decisionAdmin, nouvellePriorite }),
    }),
  getAdminStats: () => request<GlobalStats>('/api/admin/stats'),

  // Agent
  scheduleIntervention: (
    signalementId: number,
    payload: { dateProgrammation: string; dureeEstimee: number; nomEquipe: string; observation?: string }
  ) =>
    request<SignalementDetail>(`/api/agent/signalements/${signalementId}/interventions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startIntervention: (interventionId: number) =>
    request<SignalementDetail>(`/api/agent/interventions/${interventionId}/demarrer`, {
      method: 'POST',
    }),
  postponeIntervention: (interventionId: number, nouvelleDate: string, observation?: string) =>
    request<SignalementDetail>(`/api/agent/interventions/${interventionId}/reporter`, {
      method: 'POST',
      body: JSON.stringify({ nouvelleDate, observation }),
    }),
  cancelIntervention: (interventionId: number, motif: string, travauxPartiels?: string) =>
    request<SignalementDetail>(`/api/agent/interventions/${interventionId}/annuler`, {
      method: 'POST',
      body: JSON.stringify({ motif, travauxPartiels }),
    }),
  completeIntervention: (
    interventionId: number,
    payload: {
      descriptionTravaux: string;
      observation?: string;
      photosApres?: { nomFichier: string; dataUrl: string }[];
    }
  ) =>
    request<SignalementDetail>(`/api/agent/interventions/${interventionId}/terminer`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAgentStats: () =>
    request<{
      service: Service | null;
      stats: {
        serviceId: number;
        serviceNom: string;
        totalAffectes: number;
        interventionsTerminees: number;
        interventionsEnCours: number;
      } | null;
    }>('/api/agent/stats'),

  // Notifications
  getNotifications: () => request<Notification[]>('/api/notifications'),
  markNotificationRead: (id: number) =>
    request<Notification>(`/api/notifications/${id}/lire`, { method: 'POST' }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/lire-tout', { method: 'POST' }),
};
