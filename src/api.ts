import type {
  AgentStats,
  CategoriePieceJointe,
  Contestation,
  GlobalStats,
  Intervention,
  Notification,
  PieceJointe,
  Priorite,
  QuestionDefinition,
  RawJavaSignalementDetail,
  Service,
  SignalementDetail,
  SignalementSummary,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from './types';

let memoryToken: string | null = null;

export interface GeoLocationSuggestion {
  formatted: string;
  addressLine1?: string | null;
  street?: string | null;
  city?: string | null;
  postcode?: string | null;
  country?: string | null;
  latitude: number;
  longitude: number;
  confidence?: number | null;
  suggestedZoneId?: number | null;
  suggestedZoneName?: string | null;
}

export interface GeoLookupResponse {
  available: boolean;
  fallbackUsed: boolean;
  status: string;
  message: string;
  suggestions: GeoLocationSuggestion[];
}

export interface DbModeResponse {
  mode: string;
  evaluationMode: boolean;
  label: string;
}

export function getStoredToken(): string | null {
  return memoryToken;
}

export function setStoredToken(token: string | null) {
  memoryToken = token || null;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export function normalizeSignalementSummary(
  s: SignalementSummary,
  zones?: ZoneGeographique[]
): SignalementSummary {
  const matchedZone = zones?.find((z) => z.id === s.idZone);
  return {
    ...s,
    zoneNom: s.zoneNom ?? matchedZone?.nom ?? `Zone #${s.idZone}`,
    serviceAffecteId: s.serviceAffecteId ?? s.idService ?? null,
    serviceAffecteNom: s.serviceAffecteNom ?? s.serviceNom ?? null,
  };
}

export function normalizeSignalementDetail(
  raw: RawJavaSignalementDetail,
  zones?: ZoneGeographique[]
): SignalementDetail {
  const base = normalizeSignalementSummary(raw.signalement, zones);
  const interventions = raw.interventions ?? [];
  const contestations = raw.contestations ?? [];
  const affectation = raw.affectation ?? null;
  const service = raw.service ?? null;

  return {
    ...base,
    zoneNom: raw.zone?.nom ?? base.zoneNom,
    serviceAffecteId: service?.id ?? affectation?.idService ?? base.serviceAffecteId ?? null,
    serviceAffecteNom: service?.nom ?? base.serviceAffecteNom ?? null,
    confirmationsCount: raw.confirmationsCount ?? base.confirmationsCount ?? 0,
    commentairesCount: raw.commentaires?.length ?? base.commentairesCount ?? 0,
    hasTermineeIntervention: interventions.some((i) => i.statut === 'TERMINEE'),
    reponsesQuestionnaire: raw.reponses ?? [],
    historiqueStatuts: raw.historique ?? [],
    commentaires: raw.commentaires ?? [],
    confirmations: [],
    contestations,
    affectations: affectation ? [affectation] : [],
    interventions,
    piecesJointes: raw.piecesJointes ?? [],
    doublonsCount: 0,
    userHasConfirmed: Boolean(raw.hasConfirmed),
    userHasPendingContestation: contestations.some(
      (c) => c.statutContestation === 'EN_ATTENTE'
    ),
  };
}

export function buildMinimalDetailFromSummary(
  sig: SignalementSummary,
  zones?: ZoneGeographique[]
): SignalementDetail {
  const base = normalizeSignalementSummary(sig, zones);
  return {
    ...base,
    confirmationsCount: base.confirmationsCount ?? 0,
    commentairesCount: base.commentairesCount ?? 0,
    reponsesQuestionnaire: [],
    historiqueStatuts: [],
    commentaires: [],
    confirmations: [],
    contestations: [],
    affectations: [],
    interventions: [],
    piecesJointes: [],
    doublonsCount: 0,
    userHasConfirmed: false,
    userHasPendingContestation: false,
  };
}

export const api = {
  // System & Questionnaire
  getDbMode: () => request<DbModeResponse>('/api/system/db-mode'),
  getQuestionnaire: () =>
    request<{ version: string; questions: QuestionDefinition[] }>('/api/questionnaire/active'),

  // Auth
  me: async (): Promise<Utilisateur | null> => {
    try {
      return await request<Utilisateur>('/api/auth/me');
    } catch {
      setStoredToken(null);
      return null;
    }
  },
  login: (email: string, password: string) =>
    request<{ token: string; role: string; user: Utilisateur }>('/api/auth/login', {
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
    notificationsEmail?: boolean;
  }) =>
    request<{ token: string; role: string; user: Utilisateur }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ status: string }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: Partial<Utilisateur>) =>
    request<Utilisateur>('/api/auth/profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ status: string }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Referentials
  getZones: () => request<ZoneGeographique[]>('/api/zones'),
  createZone: (payload: {
    nom: string;
    typeZone: string;
    idZoneParent?: number | null;
    codePostal?: string;
    description?: string;
  }) =>
    request<ZoneGeographique>('/api/admin/zones', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getServices: () => request<Service[]>('/api/services'),
  createService: (payload: {
    nom: string;
    description?: string;
    email?: string;
    telephone?: string;
    actif?: boolean;
  }) =>
    request<Service>('/api/admin/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateService: (
    idService: number,
    payload: { nom: string; description?: string; email?: string; telephone?: string; actif?: boolean }
  ) =>
    request<Service>('/api/admin/services/update', {
      method: 'POST',
      body: JSON.stringify({ idService, ...payload }),
    }),
  toggleService: (idService: number, actif: boolean) =>
    request<Service>('/api/admin/services/toggle', {
      method: 'POST',
      body: JSON.stringify({ idService, actif }),
    }),
  setServiceCompetences: (idService: number, competences: TypeProbleme[]) =>
    request<Service>('/api/admin/services/competences', {
      method: 'POST',
      body: JSON.stringify({ idService, competences }),
    }),
  setServiceZones: (idService: number, zoneIds: number[]) =>
    request<Service>('/api/admin/services/zones', {
      method: 'POST',
      body: JSON.stringify({ idService, zoneIds }),
    }),
  getAgents: () => request<Utilisateur[]>('/api/admin/agents'),
  createAgent: (payload: {
    nom: string;
    prenom: string;
    email: string;
    telephone?: string;
    matricule?: string;
    fonction?: string;
    idService: number;
    password?: string;
  }) =>
    request<Utilisateur>('/api/admin/agents/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleAgent: (idAgent: number, actif: boolean) =>
    request<{ idAgent: number; actif: boolean }>('/api/admin/agents/toggle', {
      method: 'POST',
      body: JSON.stringify({ idAgent, actif }),
    }),

  // Signalements
  getPublicSignalements: () => request<SignalementSummary[]>('/api/signalements/public'),
  getMySignalements: () => request<SignalementSummary[]>('/api/signalements/mine'),
  getAdminSignalements: () => request<SignalementSummary[]>('/api/admin/signalements'),
  getServiceSignalements: () => request<SignalementSummary[]>('/api/signalements/service'),
  getSignalementDetail: async (
    id: number,
    zones?: ZoneGeographique[]
  ): Promise<SignalementDetail> => {
    const raw = await request<RawJavaSignalementDetail>(
      `/api/signalements/detail?idSignalement=${encodeURIComponent(id)}`
    );
    return normalizeSignalementDetail(raw, zones);
  },
  createSignalement: (payload: Record<string, unknown>) =>
    request<SignalementSummary>('/api/signalements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackAnonymous: async (
    reference: string,
    codeSuivi: string,
    zones?: ZoneGeographique[]
  ): Promise<SignalementDetail> => {
    const sig = await request<SignalementSummary>('/api/signalements/suivi-anonyme', {
      method: 'POST',
      body: JSON.stringify({ reference, codeSuivi }),
    });
    try {
      return await api.getSignalementDetail(sig.id, zones);
    } catch {
      return buildMinimalDetailFromSummary(sig, zones);
    }
  },
  linkAnonymous: async (
    reference: string,
    codeSuivi: string,
    zones?: ZoneGeographique[]
  ): Promise<SignalementDetail> => {
    const sig = await request<SignalementSummary>('/api/signalements/lier-anonyme', {
      method: 'POST',
      body: JSON.stringify({ reference, codeSuivi }),
    });
    try {
      return await api.getSignalementDetail(sig.id, zones);
    } catch {
      return buildMinimalDetailFromSummary(sig, zones);
    }
  },

  // Attachments
  uploadPieceJointe: (payload: {
    idSignalement: number;
    idIntervention?: number | null;
    categoriePieceJointe: CategoriePieceJointe;
    nomFichier: string;
    contentType: string;
    base64Data: string;
    description?: string;
    codeSuivi?: string;
  }) =>
    request<PieceJointe>('/api/pieces-jointes/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPieceJointeContent: (idPieceJointe: number) =>
    request<{ id: number; nomFichier: string; dataUrl: string }>(
      `/api/pieces-jointes/content?idPieceJointe=${encodeURIComponent(idPieceJointe)}`
    ),

  // Citizen interactions
  addComment: (idSignalement: number, contenu: string) =>
    request<{ status: string }>('/api/signalements/commenter', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, contenu }),
    }),
  confirmSignalement: (idSignalement: number, commentaire?: string) =>
    request<{ status: string }>('/api/signalements/confirmer', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, commentaire }),
    }),
  createContestation: (idSignalement: number, motif: string) =>
    request<Contestation>('/api/contestations', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, motif }),
    }),

  // Admin
  validateSignalement: (idSignalement: number, priorite: Priorite, commentaire?: string) =>
    request<SignalementSummary>('/api/admin/valider', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, priorite, commentaire }),
    }),
  rejectSignalement: (idSignalement: number, motif: string) =>
    request<SignalementSummary>('/api/admin/rejeter', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, motif }),
    }),
  markDuplicate: (idSignalement: number, idOriginal: number, commentaire?: string) =>
    request<SignalementSummary>('/api/admin/doublon', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, idOriginal, commentaire }),
    }),
  assignService: (idSignalement: number, idService: number, commentaire?: string) =>
    request<unknown>('/api/admin/affecter', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, idService, commentaire }),
    }),
  resolveSignalement: (idSignalement: number, commentaire?: string) =>
    request<SignalementSummary>('/api/admin/resoudre', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, commentaire }),
    }),
  getAdminContestations: () => request<Contestation[]>('/api/admin/contestations'),
  processContestation: (
    idContestation: number,
    decision: 'ACCEPTEE' | 'REJETEE',
    decisionAdmin: string
  ) =>
    request<Contestation>('/api/admin/contestations/decision', {
      method: 'POST',
      body: JSON.stringify({
        idContestation,
        accepter: decision === 'ACCEPTEE',
        decision: decisionAdmin,
      }),
    }),
  getAdminStats: () => request<GlobalStats>('/api/admin/stats'),

  // Agent
  getServiceInterventions: () => request<Intervention[]>('/api/interventions/service'),
  getInterventionsForSignalement: (idSignalement: number) =>
    request<Intervention[]>(
      `/api/interventions/signalement?idSignalement=${encodeURIComponent(idSignalement)}`
    ),
  scheduleIntervention: (
    idSignalement: number,
    payload: {
      dateProgrammation: string;
      dureeEstimee: number;
      nomEquipe: string;
      observation?: string;
    }
  ) =>
    request<Intervention>('/api/interventions', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, ...payload }),
    }),
  interventionAction: (
    idSignalement: number,
    idIntervention: number,
    action: 'DEMARRER' | 'REPORTER' | 'ANNULER' | 'TERMINER',
    extra: {
      nouvelleDate?: string;
      motif?: string;
      travauxPartiels?: string;
      descriptionTravaux?: string;
      observation?: string;
    } = {}
  ) =>
    request<{ status: string }>('/api/interventions/action', {
      method: 'POST',
      body: JSON.stringify({ idSignalement, idIntervention, action, ...extra }),
    }),
  getAgentStats: () => request<AgentStats>('/api/agent/stats'),

  // Notifications
  getNotifications: () => request<Notification[]>('/api/notifications'),
  markNotificationRead: (idNotification: number) =>
    request<{ status: string }>('/api/notifications/lire', {
      method: 'POST',
      body: JSON.stringify({ idNotification }),
    }),
  markAllNotificationsRead: () =>
    request<{ status: string; updated: number }>('/api/notifications/lire-tous', {
      method: 'POST',
    }),

  // Geoapify (server-side proxy)
  geoAutocomplete: (text: string, lat?: number, lng?: number, limit = 5) => {
    const params = new URLSearchParams({ text, limit: String(limit) });
    if (typeof lat === 'number' && typeof lng === 'number') {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    return request<GeoLookupResponse>(`/api/geo/autocomplete?${params.toString()}`);
  },
  geoGeocode: (text: string, limit = 5) => {
    const params = new URLSearchParams({ text, limit: String(limit) });
    return request<GeoLookupResponse>(`/api/geo/geocode?${params.toString()}`);
  },
  geoReverse: (lat: number, lng: number) => {
    const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    return request<GeoLookupResponse>(`/api/geo/reverse?${params.toString()}`);
  },
};
