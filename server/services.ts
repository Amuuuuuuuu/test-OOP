import crypto from 'node:crypto';
import { QUESTIONNAIRE_DEFINITION } from '../src/constants.ts';
import type {
  GlobalStats,
  Priorite,
  ReponseQuestionnaire,
  SignalementDetail,
  SignalementSummary,
  StatutSignalement,
  TypeNotification,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../src/types.ts';
import {
  hashPassword,
  hashTrackingCode,
  store,
  verifyTrackingCode,
  type StoredSignalement,
  type StoredUser,
} from './store.ts';

export class DomainError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sanitizeUser(u: StoredUser): Utilisateur {
  const { passwordHash: _pw, ...rest } = u;
  return rest;
}

export function getUserDisplayName(userId: number | null): string | undefined {
  if (userId == null) return undefined;
  const u = store.users.get(userId);
  return u ? `${u.prenom} ${u.nom}` : undefined;
}

export function getSignalementSummary(s: StoredSignalement): SignalementSummary {
  const zone = store.zones.get(s.idZone);
  const activeAffectation = store.affectations.find(
    (a) => a.idSignalement === s.id && a.dateFin === null
  );
  const service = activeAffectation ? store.services.get(activeAffectation.idService) : undefined;
  const hasTermineeIntervention = store.interventions.some(
    (i) => i.idSignalement === s.id && i.statut === 'TERMINEE'
  );
  return {
    id: s.id,
    reference: s.reference,
    idCitoyenLie: s.idCitoyenLie,
    idZone: s.idZone,
    zoneNom: zone?.nom ?? 'Zone inconnue',
    idSignalementOriginal: s.idSignalementOriginal,
    titre: s.titre,
    description: s.description,
    dateCreation: s.dateCreation,
    dateModification: s.dateModification,
    dateDecision: s.dateDecision,
    typeProbleme: s.typeProbleme,
    prioriteSuggeree: s.prioriteSuggeree,
    priorite: s.priorite,
    statut: s.statut,
    latitude: s.latitude,
    longitude: s.longitude,
    adresse: s.adresse,
    creeAnonymement: s.creeAnonymement,
    confirmationsCount: store.confirmations.filter(
      (c) => c.idSignalement === s.id && c.active
    ).length,
    commentairesCount: store.commentaires.filter((c) => c.idSignalement === s.id).length,
    serviceAffecteId: service?.id ?? null,
    serviceAffecteNom: service?.nom ?? null,
    hasTermineeIntervention,
  };
}

export function getSignalementDetail(
  s: StoredSignalement,
  currentUserId?: number | null
): SignalementDetail {
  const summary = getSignalementSummary(s);
  const affectations = store.affectations
    .filter((a) => a.idSignalement === s.id)
    .map((a) => ({
      ...a,
      serviceNom: store.services.get(a.idService)?.nom ?? 'Service',
    }));
  const interventions = store.interventions
    .filter((i) => i.idSignalement === s.id)
    .map((i) => ({
      ...i,
      agentNom: getUserDisplayName(i.idAgentResponsable),
    }));
  const historiques = store.historiques
    .filter((h) => h.idSignalement === s.id)
    .map((h) => ({
      ...h,
      acteurNom: getUserDisplayName(h.idUtilisateur) ?? 'Système / Anonyme',
    }))
    .sort((a, b) => a.dateModification.localeCompare(b.dateModification));

  const contestations = store.contestations
    .filter((c) => c.idSignalement === s.id)
    .map((c) => ({
      ...c,
      citoyenNom: getUserDisplayName(c.idCitoyen),
    }));

  const doublonsCount = Array.from(store.signalements.values()).filter(
    (other) => other.idSignalementOriginal === s.id
  ).length;

  return {
    ...summary,
    reponsesQuestionnaire: store.reponses.get(s.id) ?? [],
    historiqueStatuts: historiques,
    commentaires: store.commentaires.filter((c) => c.idSignalement === s.id),
    confirmations: store.confirmations.filter((c) => c.idSignalement === s.id && c.active),
    contestations,
    affectations,
    interventions,
    piecesJointes: store.piecesJointes.filter((p) => p.idSignalement === s.id),
    doublonsCount,
    userHasConfirmed:
      currentUserId != null
        ? store.confirmations.some(
            (c) => c.idSignalement === s.id && c.idCitoyen === currentUserId && c.active
          )
        : false,
    userHasPendingContestation:
      currentUserId != null
        ? store.contestations.some(
            (c) =>
              c.idSignalement === s.id &&
              c.idCitoyen === currentUserId &&
              c.statutContestation === 'EN_ATTENTE'
          )
        : false,
  };
}

// === QuestionnaireService ===
export function validateAndComputePriority(
  answers: { codeQuestion: string; valeurReponse: string }[]
): { reponses: ReponseQuestionnaire[]; prioriteSuggeree: Priorite } {
  const now = new Date().toISOString();
  let totalScore = 0;
  const result: ReponseQuestionnaire[] = [];

  for (const q of QUESTIONNAIRE_DEFINITION) {
    const found = answers.find((a) => a.codeQuestion === q.code);
    if (!found) {
      throw new DomainError(`Réponse manquante pour la question : ${q.code}`);
    }
    const opt = q.options.find((o) => o.value === found.valeurReponse);
    if (!opt) {
      throw new DomainError(`Valeur invalide pour ${q.code}`);
    }
    totalScore += opt.score;
    result.push({
      codeQuestion: q.code,
      valeurReponse: opt.value,
      dateReponse: now,
    });
  }

  let prioriteSuggeree: Priorite = 'FAIBLE';
  if (totalScore >= 10) prioriteSuggeree = 'CRITIQUE';
  else if (totalScore >= 7) prioriteSuggeree = 'ELEVEE';
  else if (totalScore >= 4) prioriteSuggeree = 'MOYENNE';

  return { reponses: result, prioriteSuggeree };
}

// === ZoneGeographiqueService ===
export function detectZoneFromCoordinates(lat: number, lng: number): ZoneGeographique | null {
  const candidates = Array.from(store.zones.values()).filter((z) => {
    if (!z.bounds) return false;
    return (
      lat >= z.bounds.minLat &&
      lat <= z.bounds.maxLat &&
      lng >= z.bounds.minLng &&
      lng <= z.bounds.maxLng
    );
  });
  if (candidates.length === 0) return null;
  // Prefer most specific (QUARTIER > MUNICIPALITE > DELEGATION > GOUVERNORAT)
  const rank: Record<ZoneGeographique['typeZone'], number> = {
    QUARTIER: 4,
    MUNICIPALITE: 3,
    DELEGATION: 2,
    GOUVERNORAT: 1,
  };
  candidates.sort((a, b) => rank[b.typeZone] - rank[a.typeZone]);
  return candidates[0];
}

// === NotificationService ===
function createNotification(params: {
  idUtilisateur: number;
  idSignalement?: number | null;
  idIntervention?: number | null;
  titre: string;
  contenu: string;
  typeNotification: TypeNotification;
}) {
  const user = store.users.get(params.idUtilisateur);
  if (!user) return;
  if (user.role === 'CITOYEN' && user.notificationsInApp === false) return;

  const now = new Date().toISOString();
  store.notifications.unshift({
    id: ++store.nextIds.notification,
    idUtilisateur: params.idUtilisateur,
    idSignalement: params.idSignalement ?? null,
    idIntervention: params.idIntervention ?? null,
    titre: params.titre,
    contenu: params.contenu,
    dateCreation: now,
    dateEnvoi: now,
    dateLecture: null,
    typeNotification: params.typeNotification,
    canal: 'APPLICATION',
    statutEnvoi: 'ENVOYEE',
  });
}

function addHistorique(
  idSignalement: number,
  idUtilisateur: number | null,
  ancienStatut: StatutSignalement | null,
  nouveauStatut: StatutSignalement,
  commentaire?: string
) {
  store.historiques.push({
    id: ++store.nextIds.historique,
    idSignalement,
    idUtilisateur,
    ancienStatut,
    nouveauStatut,
    dateModification: new Date().toISOString(),
    commentaire,
  });
}

// === Auth ===
export function loginUser(email: string, password: string) {
  const normalized = email.trim().toLowerCase();
  const user = Array.from(store.users.values()).find(
    (u) => u.email.toLowerCase() === normalized
  );
  if (!user || !user.actif) {
    throw new DomainError('Identifiants invalides ou compte désactivé', 401);
  }
  if (user.passwordHash !== hashPassword(password)) {
    throw new DomainError('Identifiants invalides', 401);
  }
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions.set(token, user.id);
  return { token, user: sanitizeUser(user) };
}

export function registerCitizen(input: {
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  adresse?: string;
  password: string;
}) {
  const normalized = input.email.trim().toLowerCase();
  if (!input.nom?.trim() || !input.prenom?.trim() || !normalized || !input.password) {
    throw new DomainError('Nom, prénom, email et mot de passe sont obligatoires');
  }
  if (input.password.length < 6) {
    throw new DomainError('Le mot de passe doit contenir au moins 6 caractères');
  }
  const exists = Array.from(store.users.values()).some(
    (u) => u.email.toLowerCase() === normalized
  );
  if (exists) {
    throw new DomainError('Un compte existe déjà avec cet email', 409);
  }
  const id = ++store.nextIds.utilisateur;
  const user: StoredUser = {
    id,
    nom: input.nom.trim(),
    prenom: input.prenom.trim(),
    email: normalized,
    telephone: input.telephone?.trim(),
    adresse: input.adresse?.trim(),
    dateCreation: new Date().toISOString(),
    actif: true,
    role: 'CITOYEN',
    points: 0,
    rayonNotification: 2,
    notificationsInApp: true,
    notificationsEmail: false,
    notificationsSMS: false,
    passwordHash: hashPassword(input.password),
  };
  store.users.set(id, user);
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions.set(token, id);
  return { token, user: sanitizeUser(user) };
}

// === SignalementService ===
export function createSignalement(
  input: {
    idOperation: string;
    titre: string;
    description: string;
    typeProbleme: TypeProbleme;
    latitude: number;
    longitude: number;
    adresse?: string;
    idZone?: number;
    creeAnonymement: boolean;
    codeSuivi?: string;
    reponsesQuestionnaire: { codeQuestion: string; valeurReponse: string }[];
    piecesJointes?: { nomFichier: string; dataUrl: string; description?: string }[];
  },
  currentUser: StoredUser | null
): { signalement: SignalementDetail; idempotentReplay: boolean } {
  if (!input.idOperation) {
    throw new DomainError('idOperation (UUID d’idempotence) obligatoire');
  }

  // Idempotency check BEFORE payload validation (as specified in Control Flow V12)
  const existingId = store.signalementByOperation.get(input.idOperation);
  if (existingId != null) {
    const existing = store.signalements.get(existingId)!;
    if (existing.creeAnonymement) {
      if (!input.codeSuivi || !verifyTrackingCode(input.codeSuivi, existing.codeSuiviHash)) {
        throw new DomainError(
          'Impossible de confirmer l’accès au signalement existant avec le code fourni',
          403
        );
      }
    } else if (!currentUser || existing.idCitoyenLie !== currentUser.id) {
      throw new DomainError('Accès non autorisé à cette opération', 403);
    }
    return {
      signalement: getSignalementDetail(existing, currentUser?.id),
      idempotentReplay: true,
    };
  }

  // Validate data
  if (!input.titre?.trim() || input.titre.trim().length < 5) {
    throw new DomainError('Le titre doit contenir au moins 5 caractères');
  }
  if (!input.description?.trim() || input.description.trim().length < 10) {
    throw new DomainError('La description doit contenir au moins 10 caractères');
  }
  if (
    typeof input.latitude !== 'number' ||
    typeof input.longitude !== 'number' ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw new DomainError('Coordonnées géographiques invalides');
  }

  const isAnonymous = input.creeAnonymement || !currentUser || currentUser.role !== 'CITOYEN';
  if (isAnonymous) {
    if (!input.codeSuivi || input.codeSuivi.trim().length < 8) {
      throw new DomainError('Un code de suivi sécurisé est obligatoire pour un signalement anonyme');
    }
  }

  // Validate questionnaire & compute suggested priority
  const { reponses, prioriteSuggeree } = validateAndComputePriority(
    input.reponsesQuestionnaire || []
  );

  // Determine ZoneGeographique
  let zone = input.idZone ? store.zones.get(input.idZone) ?? null : null;
  if (!zone) {
    zone = detectZoneFromCoordinates(input.latitude, input.longitude);
  }
  if (!zone) {
    throw new DomainError(
      'Zone géographique introuvable automatiquement ; veuillez sélectionner une zone administrative.',
      422
    );
  }

  const id = ++store.nextIds.signalement;
  const reference = `CT-2026-${String(id).padStart(4, '0')}`;
  const now = new Date().toISOString();

  const created: StoredSignalement = {
    id,
    idOperation: input.idOperation,
    reference,
    idCitoyenLie: isAnonymous ? null : currentUser!.id,
    idZone: zone.id,
    idSignalementOriginal: null,
    codeSuiviHash: isAnonymous ? hashTrackingCode(input.codeSuivi!) : null,
    titre: input.titre.trim(),
    description: input.description.trim(),
    dateCreation: now,
    dateModification: now,
    dateDecision: null,
    typeProbleme: input.typeProbleme,
    prioriteSuggeree,
    priorite: null,
    statut: 'EN_ATTENTE_VALIDATION',
    latitude: input.latitude,
    longitude: input.longitude,
    adresse: input.adresse?.trim(),
    creeAnonymement: isAnonymous,
  };

  store.signalements.set(id, created);
  store.signalementByOperation.set(input.idOperation, id);
  store.signalementByReference.set(reference, id);
  store.reponses.set(id, reponses);

  addHistorique(
    id,
    isAnonymous ? null : currentUser!.id,
    null,
    'EN_ATTENTE_VALIDATION',
    isAnonymous ? 'Création anonyme' : 'Création par citoyen authentifié'
  );

  if (!isAnonymous && currentUser) {
    currentUser.points = (currentUser.points ?? 0) + 10;
  }

  // Optional attachments (AVANT_INTERVENTION)
  if (Array.isArray(input.piecesJointes)) {
    for (const pj of input.piecesJointes.slice(0, 4)) {
      if (!pj.dataUrl || !pj.nomFichier) continue;
      store.piecesJointes.push({
        id: ++store.nextIds.pieceJointe,
        idSignalement: id,
        idIntervention: null,
        idAuteur: isAnonymous ? null : currentUser!.id,
        nomFichier: pj.nomFichier,
        dataUrl: pj.dataUrl,
        typeFichier: 'IMAGE',
        dateAjout: now,
        description: pj.description,
        categoriePieceJointe: 'AVANT_INTERVENTION',
      });
    }
  }

  return {
    signalement: getSignalementDetail(created, currentUser?.id),
    idempotentReplay: false,
  };
}

export function trackAnonymousSignalement(reference: string, codeSuivi: string) {
  const ref = reference.trim().toUpperCase();
  const id = store.signalementByReference.get(ref);
  if (id == null) {
    throw new DomainError('Référence ou code de suivi invalide', 404);
  }
  const sig = store.signalements.get(id)!;
  if (!sig.creeAnonymement || !verifyTrackingCode(codeSuivi, sig.codeSuiviHash)) {
    throw new DomainError('Référence ou code de suivi invalide', 403);
  }
  return getSignalementDetail(sig, null);
}

export function linkAnonymousSignalement(
  reference: string,
  codeSuivi: string,
  citizen: StoredUser
) {
  if (citizen.role !== 'CITOYEN') {
    throw new DomainError('Seul un citoyen peut rattacher un signalement à son compte', 403);
  }
  const ref = reference.trim().toUpperCase();
  const id = store.signalementByReference.get(ref);
  if (id == null) {
    throw new DomainError('Référence ou code de suivi invalide', 404);
  }
  const sig = store.signalements.get(id)!;
  if (!sig.creeAnonymement || !verifyTrackingCode(codeSuivi, sig.codeSuiviHash)) {
    throw new DomainError('Vérification échouée : référence ou code secret incorrect', 403);
  }
  if (sig.idCitoyenLie != null && sig.idCitoyenLie !== citizen.id) {
    throw new DomainError('Ce signalement est déjà rattaché à un compte citoyen', 409);
  }
  sig.idCitoyenLie = citizen.id;
  sig.dateModification = new Date().toISOString();
  // Note UC16: creeAnonymement reste vrai!
  return getSignalementDetail(sig, citizen.id);
}

// === Citizen interactions ===
export function addComment(signalementId: number, contenu: string, user: StoredUser) {
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  if (!contenu?.trim()) throw new DomainError('Le commentaire ne peut pas être vide');

  const comment = {
    id: ++store.nextIds.commentaire,
    idSignalement: signalementId,
    idUtilisateur: user.id,
    auteurNom: `${user.prenom} ${user.nom}`,
    auteurRole: user.role,
    contenu: contenu.trim(),
    dateCreation: new Date().toISOString(),
  };
  store.commentaires.push(comment);
  return comment;
}

export function toggleConfirmation(
  signalementId: number,
  citizen: StoredUser,
  commentaire?: string
) {
  if (citizen.role !== 'CITOYEN') {
    throw new DomainError('Action réservée aux citoyens', 403);
  }
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  if (sig.statut === 'EN_ATTENTE_VALIDATION' || sig.statut === 'REJETE' || sig.statut === 'RESOLU') {
    throw new DomainError('La confirmation n’est possible que sur un signalement validé non résolu');
  }

  const existing = store.confirmations.find(
    (c) => c.idSignalement === signalementId && c.idCitoyen === citizen.id && c.active
  );
  if (existing) {
    existing.active = false;
    return { active: false };
  }
  store.confirmations.push({
    id: ++store.nextIds.confirmation,
    idSignalement: signalementId,
    idCitoyen: citizen.id,
    dateConfirmation: new Date().toISOString(),
    commentaire: commentaire?.trim(),
    active: true,
  });
  citizen.points = (citizen.points ?? 0) + 5;
  return { active: true };
}

export function createContestation(
  signalementId: number,
  citizen: StoredUser,
  motif: string
) {
  if (citizen.role !== 'CITOYEN') {
    throw new DomainError('Action réservée aux citoyens', 403);
  }
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  if (sig.statut !== 'RESOLU') {
    throw new DomainError('Une contestation n’est possible que si le signalement est RESOLU');
  }
  if (!motif?.trim() || motif.trim().length < 10) {
    throw new DomainError('Veuillez préciser le motif de la contestation (10 caractères min.)');
  }
  const pending = store.contestations.find(
    (c) =>
      c.idSignalement === signalementId &&
      c.idCitoyen === citizen.id &&
      c.statutContestation === 'EN_ATTENTE'
  );
  if (pending) {
    throw new DomainError('Vous avez déjà une contestation en attente pour ce signalement', 409);
  }
  const created = {
    id: ++store.nextIds.contestation,
    idSignalement: signalementId,
    idCitoyen: citizen.id,
    motif: motif.trim(),
    dateCreation: new Date().toISOString(),
    statutContestation: 'EN_ATTENTE' as const,
  };
  store.contestations.push(created);

  // Notify central admin
  const admin = Array.from(store.users.values()).find((u) => u.role === 'ADMINISTRATEUR');
  if (admin) {
    createNotification({
      idUtilisateur: admin.id,
      idSignalement: sig.id,
      titre: `Nouvelle contestation sur ${sig.reference}`,
      contenu: `${citizen.prenom} ${citizen.nom} conteste la résolution : "${created.motif}"`,
      typeNotification: 'CONTESTATION',
    });
  }
  return created;
}

// === Admin actions ===
export function validateSignalement(
  signalementId: number,
  admin: StoredUser,
  prioriteFinale: Priorite,
  commentaire?: string
) {
  if (admin.role !== 'ADMINISTRATEUR') throw new DomainError('Réservé à l’administrateur', 403);
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  if (sig.statut !== 'EN_ATTENTE_VALIDATION') {
    throw new DomainError('Seul un signalement en attente peut être validé');
  }

  const now = new Date().toISOString();
  const prev = sig.statut;
  sig.statut = 'VALIDE';
  sig.priorite = prioriteFinale;
  sig.dateDecision = now;
  sig.dateModification = now;

  addHistorique(
    sig.id,
    admin.id,
    prev,
    'VALIDE',
    commentaire?.trim() || `Validé avec priorité ${prioriteFinale}`
  );

  if (sig.idCitoyenLie) {
    createNotification({
      idUtilisateur: sig.idCitoyenLie,
      idSignalement: sig.id,
      titre: `Signalement ${sig.reference} validé`,
      contenu: `Votre signalement a été validé (priorité ${prioriteFinale}).`,
      typeNotification: 'VALIDATION',
    });
  }
  return getSignalementDetail(sig, admin.id);
}

export function rejectSignalement(signalementId: number, admin: StoredUser, motif: string) {
  if (admin.role !== 'ADMINISTRATEUR') throw new DomainError('Réservé à l’administrateur', 403);
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  if (sig.statut !== 'EN_ATTENTE_VALIDATION') {
    throw new DomainError('Seul un signalement en attente peut être rejeté');
  }
  if (!motif?.trim()) throw new DomainError('Un motif de rejet est obligatoire');

  const now = new Date().toISOString();
  const prev = sig.statut;
  sig.statut = 'REJETE';
  sig.dateDecision = now;
  sig.dateModification = now;

  addHistorique(sig.id, admin.id, prev, 'REJETE', motif.trim());

  if (sig.idCitoyenLie) {
    createNotification({
      idUtilisateur: sig.idCitoyenLie,
      idSignalement: sig.id,
      titre: `Signalement ${sig.reference} rejeté`,
      contenu: `Motif : ${motif.trim()}`,
      typeNotification: 'REJET',
    });
  }
  return getSignalementDetail(sig, admin.id);
}

export function markDuplicateSignalement(
  signalementId: number,
  admin: StoredUser,
  idSignalementOriginal: number,
  commentaire?: string
) {
  if (admin.role !== 'ADMINISTRATEUR') throw new DomainError('Réservé à l’administrateur', 403);
  const sig = store.signalements.get(signalementId);
  const orig = store.signalements.get(idSignalementOriginal);
  if (!sig || !orig) throw new DomainError('Signalement introuvable', 404);
  if (sig.id === orig.id) {
    throw new DomainError('Un signalement ne peut pas être son propre doublon');
  }
  if (orig.statut === 'DOUBLON' || orig.statut === 'REJETE') {
    throw new DomainError('Le signalement original ne peut pas être un doublon ou rejeté');
  }
  if (sig.statut !== 'EN_ATTENTE_VALIDATION') {
    throw new DomainError('Seul un signalement en attente peut être marqué comme doublon');
  }

  const now = new Date().toISOString();
  const prev = sig.statut;
  sig.statut = 'DOUBLON';
  sig.idSignalementOriginal = orig.id;
  sig.dateDecision = now;
  sig.dateModification = now;

  addHistorique(
    sig.id,
    admin.id,
    prev,
    'DOUBLON',
    commentaire?.trim() || `Doublon du signalement ${orig.reference}`
  );
  return getSignalementDetail(sig, admin.id);
}

export function assignSignalementToService(
  signalementId: number,
  admin: StoredUser,
  idService: number,
  commentaire?: string
) {
  if (admin.role !== 'ADMINISTRATEUR') throw new DomainError('Réservé à l’administrateur', 403);
  const sig = store.signalements.get(signalementId);
  const service = store.services.get(idService);
  if (!sig || !service) throw new DomainError('Signalement ou service introuvable', 404);
  if (!service.actif) throw new DomainError('Ce service est actuellement désactivé');
  if (!service.competences.includes(sig.typeProbleme)) {
    throw new DomainError(
      `Le service "${service.nom}" ne possède pas la compétence pour ${sig.typeProbleme}`
    );
  }
  if (!service.zoneIds.includes(sig.idZone)) {
    throw new DomainError(
      `Le service "${service.nom}" ne couvre pas la zone géographique de ce signalement`
    );
  }
  if (
    sig.statut !== 'VALIDE' &&
    sig.statut !== 'AFFECTE_AU_SERVICE_COMPETENT'
  ) {
    throw new DomainError('Le signalement doit être VALIDE (ou transférable) pour être affecté');
  }

  const now = new Date().toISOString();
  // Close any active affectation (transfer rule)
  for (const a of store.affectations) {
    if (a.idSignalement === sig.id && a.dateFin === null) {
      a.dateFin = now;
    }
  }

  const aff = {
    id: ++store.nextIds.affectation,
    idSignalement: sig.id,
    idService: service.id,
    idAdministrateur: admin.id,
    dateAffectation: now,
    dateFin: null,
    commentaire: commentaire?.trim(),
  };
  store.affectations.push(aff);

  const prev = sig.statut;
  sig.statut = 'AFFECTE_AU_SERVICE_COMPETENT';
  sig.dateModification = now;
  addHistorique(
    sig.id,
    admin.id,
    prev,
    'AFFECTE_AU_SERVICE_COMPETENT',
    commentaire?.trim() || `Affecté à ${service.nom}`
  );

  // Notify agents of service + citizen
  for (const u of store.users.values()) {
    if (u.role === 'AGENT' && u.idService === service.id) {
      createNotification({
        idUtilisateur: u.id,
        idSignalement: sig.id,
        titre: `Nouvelle affectation : ${sig.reference}`,
        contenu: `${sig.titre} a été affecté à votre service.`,
        typeNotification: 'AFFECTATION',
      });
    }
  }
  if (sig.idCitoyenLie) {
    createNotification({
      idUtilisateur: sig.idCitoyenLie,
      idSignalement: sig.id,
      titre: `Signalement ${sig.reference} affecté`,
      contenu: `Votre signalement a été affecté à : ${service.nom}.`,
      typeNotification: 'AFFECTATION',
    });
  }
  return getSignalementDetail(sig, admin.id);
}

export function resolveSignalement(
  signalementId: number,
  admin: StoredUser,
  commentaire?: string
) {
  if (admin.role !== 'ADMINISTRATEUR') {
    throw new DomainError('Seul l’Administrateur central peut marquer un signalement RESOLU', 403);
  }
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);

  const hasCompleted = store.interventions.some(
    (i) => i.idSignalement === sig.id && i.statut === 'TERMINEE'
  );
  if (!hasCompleted) {
    throw new DomainError(
      'Une intervention terminée doit être examinée avant de décider la résolution'
    );
  }
  const hasActive = store.interventions.some(
    (i) =>
      i.idSignalement === sig.id &&
      (i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE' || i.statut === 'EN_COURS')
  );
  if (hasActive) {
    throw new DomainError('Des interventions sont encore en cours ou planifiées sur ce dossier');
  }

  const now = new Date().toISOString();
  const prev = sig.statut;
  sig.statut = 'RESOLU';
  sig.dateDecision = now;
  sig.dateModification = now;

  for (const a of store.affectations) {
    if (a.idSignalement === sig.id && a.dateFin === null) {
      a.dateFin = now;
    }
  }

  addHistorique(
    sig.id,
    admin.id,
    prev,
    'RESOLU',
    commentaire?.trim() || 'Résolution confirmée par l’administrateur central après examen'
  );

  if (sig.idCitoyenLie) {
    createNotification({
      idUtilisateur: sig.idCitoyenLie,
      idSignalement: sig.id,
      titre: `Signalement ${sig.reference} résolu`,
      contenu: 'L’administrateur central a confirmé la résolution de votre signalement.',
      typeNotification: 'RESOLUTION',
    });
  }
  return getSignalementDetail(sig, admin.id);
}

export function processContestation(
  contestationId: number,
  admin: StoredUser,
  decision: 'ACCEPTEE' | 'REJETEE',
  decisionAdmin: string,
  nouvellePriorite?: Priorite
) {
  if (admin.role !== 'ADMINISTRATEUR') throw new DomainError('Réservé à l’administrateur', 403);
  const cont = store.contestations.find((c) => c.id === contestationId);
  if (!cont) throw new DomainError('Contestation introuvable', 404);
  if (cont.statutContestation !== 'EN_ATTENTE') {
    throw new DomainError('Cette contestation a déjà été traitée');
  }
  if (!decisionAdmin?.trim()) {
    throw new DomainError('La justification de la décision est obligatoire');
  }

  const sig = store.signalements.get(cont.idSignalement)!;
  const now = new Date().toISOString();
  cont.statutContestation = decision;
  cont.decisionAdmin = decisionAdmin.trim();
  cont.idAdministrateurDecision = admin.id;
  cont.dateDecision = now;

  if (decision === 'ACCEPTEE') {
    // UC32 rule: RESOLU -> VALIDE, close active affectation, atomic HistoriqueStatut
    for (const a of store.affectations) {
      if (a.idSignalement === sig.id && a.dateFin === null) {
        a.dateFin = now;
      }
    }
    const prev = sig.statut;
    sig.statut = 'VALIDE';
    if (nouvellePriorite) sig.priorite = nouvellePriorite;
    sig.dateModification = now;
    addHistorique(sig.id, admin.id, prev, 'VALIDE', `Contestation acceptée : ${decisionAdmin.trim()}`);
  }

  createNotification({
    idUtilisateur: cont.idCitoyen,
    idSignalement: sig.id,
    titre: `Contestation ${decision === 'ACCEPTEE' ? 'acceptée' : 'rejetée'} (${sig.reference})`,
    contenu: decisionAdmin.trim(),
    typeNotification: 'CONTESTATION',
  });

  return getSignalementDetail(sig, admin.id);
}

// === InterventionService ===
function syncSignalementStatutFromInterventions(
  sig: StoredSignalement,
  actorId: number,
  commentaire?: string
) {
  const activeAffectation = store.affectations.find(
    (a) => a.idSignalement === sig.id && a.dateFin === null
  );
  if (!activeAffectation) return;

  const activeInts = store.interventions.filter(
    (i) => i.idAffectation === activeAffectation.id
  );
  let targetStatut: StatutSignalement = 'AFFECTE_AU_SERVICE_COMPETENT';
  if (activeInts.some((i) => i.statut === 'EN_COURS')) {
    targetStatut = 'EN_COURS_INTERVENTION';
  } else if (activeInts.some((i) => i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE')) {
    targetStatut = 'INTERVENTION_PROGRAMMEE';
  }

  if (sig.statut !== targetStatut) {
    const prev = sig.statut;
    sig.statut = targetStatut;
    sig.dateModification = new Date().toISOString();
    addHistorique(sig.id, actorId, prev, targetStatut, commentaire);
  }
}

function assertAgentAccess(sig: StoredSignalement, agent: StoredUser) {
  if (agent.role !== 'AGENT') throw new DomainError('Réservé aux agents de service', 403);
  const aff = store.affectations.find(
    (a) => a.idSignalement === sig.id && a.dateFin === null
  );
  if (!aff || aff.idService !== agent.idService) {
    throw new DomainError('Ce signalement n’est pas affecté à votre service', 403);
  }
  return aff;
}

export function scheduleIntervention(
  signalementId: number,
  agent: StoredUser,
  input: { dateProgrammation: string; dureeEstimee: number; nomEquipe: string; observation?: string }
) {
  const sig = store.signalements.get(signalementId);
  if (!sig) throw new DomainError('Signalement introuvable', 404);
  const aff = assertAgentAccess(sig, agent);

  if (!input.dateProgrammation || !input.nomEquipe?.trim() || !input.dureeEstimee || input.dureeEstimee <= 0) {
    throw new DomainError('Date, équipe et durée estimée (> 0) sont obligatoires');
  }

  const created = {
    id: ++store.nextIds.intervention,
    idAffectation: aff.id,
    idSignalement: sig.id,
    idAgentResponsable: agent.id,
    dateProgrammation: input.dateProgrammation,
    dateDebut: null,
    dateFin: null,
    dateAnnulation: null,
    motifAnnulation: null,
    dureeEstimee: input.dureeEstimee,
    nomEquipe: input.nomEquipe.trim(),
    statut: 'PLANIFIEE' as const,
    descriptionTravaux: null,
    observation: input.observation?.trim() ?? null,
  };
  store.interventions.push(created);

  syncSignalementStatutFromInterventions(
    sig,
    agent.id,
    `Intervention programmée (${created.nomEquipe})`
  );

  if (sig.idCitoyenLie) {
    createNotification({
      idUtilisateur: sig.idCitoyenLie,
      idSignalement: sig.id,
      idIntervention: created.id,
      titre: `Intervention programmée (${sig.reference})`,
      contenu: `Équipe ${created.nomEquipe} programmée.`,
      typeNotification: 'PROGRAMMATION',
    });
  }
  return getSignalementDetail(sig, agent.id);
}

export function startIntervention(interventionId: number, agent: StoredUser) {
  const interv = store.interventions.find((i) => i.id === interventionId);
  if (!interv) throw new DomainError('Intervention introuvable', 404);
  const sig = store.signalements.get(interv.idSignalement)!;
  assertAgentAccess(sig, agent);

  if (interv.statut !== 'PLANIFIEE' && interv.statut !== 'REPORTEE') {
    throw new DomainError('Seule une intervention planifiée ou reportée peut être démarrée');
  }
  interv.statut = 'EN_COURS';
  interv.dateDebut = new Date().toISOString();
  syncSignalementStatutFromInterventions(sig, agent.id, `Intervention #${interv.id} démarrée`);
  return getSignalementDetail(sig, agent.id);
}

export function postponeIntervention(
  interventionId: number,
  agent: StoredUser,
  nouvelleDate: string,
  observation?: string
) {
  const interv = store.interventions.find((i) => i.id === interventionId);
  if (!interv) throw new DomainError('Intervention introuvable', 404);
  const sig = store.signalements.get(interv.idSignalement)!;
  assertAgentAccess(sig, agent);

  if (interv.statut !== 'PLANIFIEE' && interv.statut !== 'REPORTEE') {
    throw new DomainError('Seule une intervention planifiée ou reportée peut être reportée');
  }
  if (!nouvelleDate) throw new DomainError('Nouvelle date requise');
  interv.dateProgrammation = nouvelleDate;
  interv.statut = 'REPORTEE';
  if (observation?.trim()) interv.observation = observation.trim();

  syncSignalementStatutFromInterventions(sig, agent.id, `Intervention #${interv.id} reportée`);
  return getSignalementDetail(sig, agent.id);
}

export function cancelIntervention(
  interventionId: number,
  agent: StoredUser,
  motif: string,
  travauxPartiels?: string
) {
  const interv = store.interventions.find((i) => i.id === interventionId);
  if (!interv) throw new DomainError('Intervention introuvable', 404);
  const sig = store.signalements.get(interv.idSignalement)!;
  assertAgentAccess(sig, agent);

  if (interv.statut === 'TERMINEE' || interv.statut === 'ANNULEE') {
    throw new DomainError('Impossible d’annuler une intervention déjà terminée ou annulée');
  }
  if (!motif?.trim()) throw new DomainError('Le motif d’annulation est obligatoire');
  if (interv.dateDebut && !travauxPartiels?.trim() && !interv.descriptionTravaux?.trim()) {
    throw new DomainError(
      'Une intervention déjà démarrée doit consigner les travaux partiels avant annulation'
    );
  }
  if (travauxPartiels?.trim()) interv.descriptionTravaux = travauxPartiels.trim();
  interv.statut = 'ANNULEE';
  interv.dateAnnulation = new Date().toISOString();
  interv.motifAnnulation = motif.trim();

  syncSignalementStatutFromInterventions(
    sig,
    agent.id,
    `Intervention #${interv.id} annulée : ${motif.trim()}`
  );
  return getSignalementDetail(sig, agent.id);
}

export function completeIntervention(
  interventionId: number,
  agent: StoredUser,
  input: {
    descriptionTravaux: string;
    observation?: string;
    photosApres?: { nomFichier: string; dataUrl: string }[];
  }
) {
  const interv = store.interventions.find((i) => i.id === interventionId);
  if (!interv) throw new DomainError('Intervention introuvable', 404);
  const sig = store.signalements.get(interv.idSignalement)!;
  assertAgentAccess(sig, agent);

  if (interv.statut !== 'EN_COURS') {
    throw new DomainError('Seule une intervention EN_COURS peut être terminée');
  }
  if (!input.descriptionTravaux?.trim()) {
    throw new DomainError('La description des travaux réalisés est obligatoire');
  }
  const now = new Date().toISOString();
  interv.statut = 'TERMINEE';
  interv.dateFin = now;
  interv.descriptionTravaux = input.descriptionTravaux.trim();
  if (input.observation?.trim()) interv.observation = input.observation.trim();

  if (Array.isArray(input.photosApres)) {
    for (const pj of input.photosApres.slice(0, 4)) {
      if (!pj.dataUrl || !pj.nomFichier) continue;
      store.piecesJointes.push({
        id: ++store.nextIds.pieceJointe,
        idSignalement: sig.id,
        idIntervention: interv.id,
        idAuteur: agent.id,
        nomFichier: pj.nomFichier,
        dataUrl: pj.dataUrl,
        typeFichier: 'IMAGE',
        dateAjout: now,
        description: 'Photo après intervention',
        categoriePieceJointe: 'APRES_INTERVENTION',
      });
    }
  }

  // Note UC39: Terminer une intervention ne marque JAMAIS RESOLU automatiquement!
  syncSignalementStatutFromInterventions(
    sig,
    agent.id,
    'Intervention terminée — en attente de décision de résolution par l’administrateur central'
  );

  // Notify central admin for UC47/UC48 examination
  const admin = Array.from(store.users.values()).find((u) => u.role === 'ADMINISTRATEUR');
  if (admin) {
    createNotification({
      idUtilisateur: admin.id,
      idSignalement: sig.id,
      idIntervention: interv.id,
      titre: `Intervention terminée sur ${sig.reference}`,
      contenu: `L’agent ${agent.prenom} ${agent.nom} a terminé l’intervention. Examen de résolution requis.`,
      typeNotification: 'CHANGEMENT_STATUT',
    });
  }

  return getSignalementDetail(sig, agent.id);
}

// === StatistiquesService ===
export function getGlobalStats(): GlobalStats {
  const all = Array.from(store.signalements.values());
  const parType: Record<TypeProbleme, number> = {
    NID_DE_POULE: 0,
    FISSURE_CHAUSSEE: 0,
    DEGRADATION_CHAUSSEE: 0,
    TROTTOIR_ENDOMMAGE: 0,
    OCCUPATION_ILLICITE_TROTTOIR: 0,
    STATIONNEMENT_OBSTRUCTIF: 0,
  };
  for (const s of all) {
    parType[s.typeProbleme] = (parType[s.typeProbleme] || 0) + 1;
  }

  const parService = Array.from(store.services.values()).map((srv) => {
    const affs = store.affectations.filter((a) => a.idService === srv.id);
    const affIds = new Set(affs.map((a) => a.id));
    const ints = store.interventions.filter((i) => affIds.has(i.idAffectation));
    return {
      serviceId: srv.id,
      serviceNom: srv.nom,
      totalAffectes: affs.filter((a) => a.dateFin === null).length,
      interventionsTerminees: ints.filter((i) => i.statut === 'TERMINEE').length,
      interventionsEnCours: ints.filter(
        (i) => i.statut === 'EN_COURS' || i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE'
      ).length,
    };
  });

  return {
    totalSignalements: all.length,
    enAttenteValidation: all.filter((s) => s.statut === 'EN_ATTENTE_VALIDATION').length,
    enCoursTraitement: all.filter((s) =>
      [
        'VALIDE',
        'AFFECTE_AU_SERVICE_COMPETENT',
        'INTERVENTION_PROGRAMMEE',
        'EN_COURS_INTERVENTION',
      ].includes(s.statut)
    ).length,
    resolus: all.filter((s) => s.statut === 'RESOLU').length,
    rejetes: all.filter((s) => s.statut === 'REJETE').length,
    doublons: all.filter((s) => s.statut === 'DOUBLON').length,
    contestationsEnAttente: store.contestations.filter(
      (c) => c.statutContestation === 'EN_ATTENTE'
    ).length,
    interventionsActives: store.interventions.filter((i) =>
      ['PLANIFIEE', 'REPORTEE', 'EN_COURS'].includes(i.statut)
    ).length,
    parType,
    parService,
  };
}

export { sanitizeUser };
