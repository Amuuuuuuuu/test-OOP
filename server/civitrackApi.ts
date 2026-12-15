import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type {
  Affectation,
  AgentStats,
  CategoriePieceJointe,
  Commentaire,
  Confirmation,
  Contestation,
  GlobalStats,
  HistoriqueStatut,
  Intervention,
  Notification,
  PieceJointe,
  Priorite,
  ReponseQuestionnaire,
  Service,
  ServiceStatsItem,
  SignalementDetail,
  SignalementSummary,
  StatutIntervention,
  StatutSignalement,
  TypeNotification,
  TypeProbleme,
  TypeZone,
  UserRole,
  Utilisateur,
  ZoneGeographique,
} from '../src/types';

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface StoredUser extends Utilisateur {
  passwordHash: string;
}

interface StoredSignalement extends SignalementSummary {
  codeSuiviHash?: string | null;
}

interface StoredPieceJointe extends PieceJointe {
  dataUrl: string;
}

interface SessionInfo {
  userId: number;
  role: UserRole;
  expiresAt: number;
}

const QUESTIONNAIRE_DEF = {
  version: 'V1',
  questions: [
    {
      code: 'Q_CIRCULATION',
      label: 'Impact sur la circulation ou les piétons ?',
      options: [
        { value: 'AUCUN_IMPACT_MAJEUR', label: 'Gêne mineure, passage possible', score: 1 },
        { value: 'RALENTISSEMENT', label: 'Ralentissement ou déviation partielle', score: 2 },
        { value: 'VOIE_BLOQUEE', label: 'Voie ou trottoir bloqué', score: 3 },
      ],
    },
    {
      code: 'Q_DANGER_IMMEDIAT',
      label: 'Danger immédiat (chute, accident) ?',
      options: [
        { value: 'NON', label: 'Non, pas de danger immédiat', score: 0 },
        { value: 'MODERE', label: 'Risque modéré surtout la nuit', score: 2 },
        { value: 'ELEVE', label: 'Oui, danger grave et immédiat', score: 4 },
      ],
    },
    {
      code: 'Q_PROXIMITE_ETABLISSEMENT',
      label: "Proximité d'une école, hôpital ou axe principal ?",
      options: [
        { value: 'NON', label: 'Zone résidentielle secondaire', score: 0 },
        { value: 'AXE_PASSANT', label: 'Rue commerçante ou axe passant', score: 1 },
        { value: 'ZONE_SENSIBLE', label: 'École, hôpital ou carrefour majeur', score: 2 },
      ],
    },
    {
      code: 'Q_ETENDUE',
      label: 'Étendue de la dégradation ou obstruction ?',
      options: [
        { value: 'PONCTUELLE', label: 'Ponctuelle (< 1 m²)', score: 1 },
        { value: 'MOYENNE', label: 'Moyenne (1 à 5 m²)', score: 2 },
        { value: 'IMPORTANTE', label: 'Étendue (> 5 m²)', score: 3 },
      ],
    },
  ],
};

const VISIBLE_PUBLIC_STATUTS = new Set<StatutSignalement>([
  'VALIDE',
  'AFFECTE_AU_SERVICE_COMPETENT',
  'INTERVENTION_PROGRAMMEE',
  'EN_COURS_INTERVENTION',
  'RESOLU',
]);

const ACTIVE_INTERVENTION_STATUTS = new Set<StatutIntervention>([
  'PLANIFIEE',
  'REPORTEE',
  'EN_COURS',
]);

const ALL_TYPES: TypeProbleme[] = [
  'NID_DE_POULE',
  'FISSURE_CHAUSSEE',
  'DEGRADATION_CHAUSSEE',
  'TROTTOIR_ENDOMMAGE',
  'OCCUPATION_ILLICITE_TROTTOIR',
  'STATIONNEMENT_OBSTRUCTIF',
];

const ALL_STATUTS: StatutSignalement[] = [
  'EN_ATTENTE_VALIDATION',
  'VALIDE',
  'AFFECTE_AU_SERVICE_COMPETENT',
  'INTERVENTION_PROGRAMMEE',
  'EN_COURS_INTERVENTION',
  'RESOLU',
  'REJETE',
  'DOUBLON',
];

const ALL_PRIORITES: Priorite[] = ['FAIBLE', 'MOYENNE', 'ELEVEE', 'CRITIQUE'];

function hashPassword(rawPassword: string): string {
  if (!rawPassword || rawPassword.length < 6) {
    throw new ApiError(400, 'Le mot de passe doit contenir au moins 6 caractères');
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(rawPassword, salt, 10000, 32, 'sha256');
  return `${salt.toString('base64')}:${derived.toString('base64')}`;
}

function verifyPassword(rawPassword: string, storedHash: string): boolean {
  if (!rawPassword || !storedHash || !storedHash.includes(':')) return false;
  const [saltB64, hashB64] = storedHash.split(':', 2);
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.pbkdf2Sync(rawPassword, salt, 10000, 32, 'sha256');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function normalizeTrackingCode(code: string | undefined | null): string {
  if (!code) return '';
  return code.trim().toUpperCase().replace(/[^A-Z2-7]/g, '');
}

function sha256TrackingCode(rawCode: string | undefined | null): string {
  const normalized = normalizeTrackingCode(rawCode);
  if (!normalized) {
    throw new ApiError(400, 'Code de suivi vide');
  }
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

function verifyTrackingCodeConstantTime(
  rawCode: string | undefined | null,
  expectedHexHash: string | undefined | null
): boolean {
  if (!rawCode || !expectedHexHash) return false;
  let computed: string;
  try {
    computed = sha256TrackingCode(rawCode);
  } catch {
    return false;
  }
  const a = Buffer.from(computed, 'ascii');
  const b = Buffer.from(expectedHexHash, 'ascii');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function stripPassword(u: StoredUser): Utilisateur {
  const { passwordHash: _pw, ...pub } = u;
  return pub;
}

function stripSignalement(s: StoredSignalement): SignalementSummary {
  const { codeSuiviHash: _hash, ...pub } = s;
  return pub;
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600 * 1000).toISOString();
}

function hoursFromNow(h: number): string {
  return new Date(Date.now() + h * 3600 * 1000).toISOString();
}

function calculateSuggestedPriority(reponses: ReponseQuestionnaire[]): Priorite {
  if (!Array.isArray(reponses) || reponses.length === 0) {
    throw new ApiError(400, 'Les réponses au questionnaire sont obligatoires');
  }
  const map = new Map<string, string>();
  for (const r of reponses) {
    if (r.codeQuestion) {
      map.set(r.codeQuestion, r.valeurReponse);
    }
  }
  let totalScore = 0;
  for (const q of QUESTIONNAIRE_DEF.questions) {
    const val = map.get(q.code);
    if (!val || !val.trim()) {
      throw new ApiError(400, `Réponse manquante pour : ${q.code}`);
    }
    const opt = q.options.find((o) => o.value === val);
    if (!opt) {
      throw new ApiError(400, `Valeur invalide pour ${q.code} : ${val}`);
    }
    totalScore += opt.score;
  }
  if (totalScore >= 10) return 'CRITIQUE';
  if (totalScore >= 7) return 'ELEVEE';
  if (totalScore >= 4) return 'MOYENNE';
  return 'FAIBLE';
}

function createInitialStore() {
  const zones: ZoneGeographique[] = [
    {
      id: 1,
      idZoneParent: null,
      nom: 'Gouvernorat de Tunis',
      typeZone: 'GOUVERNORAT',
      codePostal: '1000',
      description: 'Gouvernorat principal de la capitale',
      bounds: { minLat: 36.72, maxLat: 36.93, minLng: 10.05, maxLng: 10.36 },
      center: { lat: 36.8065, lng: 10.1815 },
    },
    {
      id: 2,
      idZoneParent: 1,
      nom: 'Délégation Tunis Médina',
      typeZone: 'DELEGATION',
      codePostal: '1006',
      description: 'Délégation historique centrale',
      bounds: { minLat: 36.79, maxLat: 36.808, minLng: 10.16, maxLng: 10.18 },
      center: { lat: 36.799, lng: 10.171 },
    },
    {
      id: 3,
      idZoneParent: 1,
      nom: 'Municipalité de Tunis',
      typeZone: 'MUNICIPALITE',
      codePostal: '1001',
      description: 'Arrondissement municipal central',
      bounds: { minLat: 36.78, maxLat: 36.86, minLng: 10.14, maxLng: 10.22 },
      center: { lat: 36.81, lng: 10.18 },
    },
    {
      id: 4,
      idZoneParent: 3,
      nom: 'Centre-Ville / Lafayette',
      typeZone: 'QUARTIER',
      codePostal: '1002',
      description: 'Avenue Habib Bourguiba, Lafayette et Belvédère',
      bounds: { minLat: 36.798, maxLat: 36.825, minLng: 10.173, maxLng: 10.192 },
      center: { lat: 36.8112, lng: 10.1792 },
    },
    {
      id: 5,
      idZoneParent: 2,
      nom: 'Médina & Bab Bhar',
      typeZone: 'QUARTIER',
      codePostal: '1006',
      description: 'Secteur historique de la Médina et Bab Bhar',
      bounds: { minLat: 36.792, maxLat: 36.805, minLng: 10.164, maxLng: 10.177 },
      center: { lat: 36.7991, lng: 10.1752 },
    },
    {
      id: 6,
      idZoneParent: 1,
      nom: 'Municipalité de La Marsa',
      typeZone: 'MUNICIPALITE',
      codePostal: '2070',
      description: 'Zone côtière nord-est',
      bounds: { minLat: 36.86, maxLat: 36.91, minLng: 10.3, maxLng: 10.35 },
      center: { lat: 36.8785, lng: 10.326 },
    },
    {
      id: 7,
      idZoneParent: 3,
      nom: 'El Menzah & Mutuelleville',
      typeZone: 'QUARTIER',
      codePostal: '1082',
      description: 'Quartier universitaire et résidentiel nord',
      bounds: { minLat: 36.826, maxLat: 36.855, minLng: 10.155, maxLng: 10.185 },
      center: { lat: 36.842, lng: 10.171 },
    },
  ];

  const services: Service[] = [
    {
      id: 1,
      nom: 'Direction de la Voirie et Chaussées',
      description: 'Réparation des chaussées, nids de poule, fissures et revêtement routier.',
      email: 'voirie@tunis.civitrack.tn',
      telephone: '+216 71 100 201',
      actif: true,
      competences: ['NID_DE_POULE', 'FISSURE_CHAUSSEE', 'DEGRADATION_CHAUSSEE'],
      zoneIds: [1, 2, 3, 4, 5, 6, 7],
    },
    {
      id: 2,
      nom: 'Service Aménagement des Trottoirs',
      description: 'Réfection des trottoirs, bordures et accessibilité piétonne.',
      email: 'trottoirs@tunis.civitrack.tn',
      telephone: '+216 71 100 202',
      actif: true,
      competences: ['TROTTOIR_ENDOMMAGE', 'DEGRADATION_CHAUSSEE'],
      zoneIds: [2, 3, 4, 5, 7],
    },
    {
      id: 3,
      nom: 'Police Municipale & Régulation',
      description: 'Libération des trottoirs occupés et contrôle du stationnement obstructif.',
      email: 'police.municipale@tunis.civitrack.tn',
      telephone: '+216 71 100 203',
      actif: true,
      competences: ['OCCUPATION_ILLICITE_TROTTOIR', 'STATIONNEMENT_OBSTRUCTIF'],
      zoneIds: [1, 2, 3, 4, 5, 6, 7],
    },
    {
      id: 4,
      nom: 'Service Maintenance Signalisation & Chaussée',
      description: "Balisage d'urgence, sécurisation des carrefours et réfections légères.",
      email: 'signalisation@tunis.civitrack.tn',
      telephone: '+216 71 100 204',
      actif: true,
      competences: ['DEGRADATION_CHAUSSEE', 'TROTTOIR_ENDOMMAGE'],
      zoneIds: [1, 3, 4, 6],
    },
  ];

  const adminHash = hashPassword('admin123');
  const agentHash = hashPassword('agent123');
  const citizenHash = hashPassword('citoyen123');

  const users: StoredUser[] = [
    {
      id: 1,
      nom: 'Khelifi',
      prenom: 'Mehdi',
      email: 'admin@civitrack.tn',
      telephone: '+216 71 100 001',
      dateCreation: '2021-09-01T08:00:00.000Z',
      actif: true,
      role: 'ADMINISTRATEUR',
      matricule: 'ADM-CENTRAL-001',
      fonction: 'Administrateur Central CiviTrack',
      dateRecrutement: '2021-09-01',
      idService: null,
      passwordHash: adminHash,
    },
    {
      id: 2,
      nom: 'Gharbi',
      prenom: 'Karim',
      email: 'agent.voirie@civitrack.tn',
      telephone: '+216 71 100 301',
      dateCreation: '2022-03-15T08:00:00.000Z',
      actif: true,
      role: 'AGENT',
      matricule: 'AGT-VOI-042',
      fonction: "Chef d'équipe Voirie",
      dateRecrutement: '2022-03-15',
      idService: 1,
      passwordHash: agentHash,
    },
    {
      id: 3,
      nom: 'Mansouri',
      prenom: 'Salma',
      email: 'agent.police@civitrack.tn',
      telephone: '+216 71 100 305',
      dateCreation: '2023-01-10T08:00:00.000Z',
      actif: true,
      role: 'AGENT',
      matricule: 'AGT-POL-018',
      fonction: 'Inspectrice Régulation Urbaine',
      dateRecrutement: '2023-01-10',
      idService: 3,
      passwordHash: agentHash,
    },
    {
      id: 4,
      nom: 'Jaziri',
      prenom: 'Nabil',
      email: 'agent.trottoirs@civitrack.tn',
      telephone: '+216 71 100 312',
      dateCreation: '2023-06-01T08:00:00.000Z',
      actif: true,
      role: 'AGENT',
      matricule: 'AGT-TRT-011',
      fonction: 'Conducteur Travaux Trottoirs',
      dateRecrutement: '2023-06-01',
      idService: 2,
      passwordHash: agentHash,
    },
    {
      id: 5,
      nom: 'Ben Ali',
      prenom: 'Amira',
      email: 'citoyen@civitrack.tn',
      telephone: '+216 55 210 100',
      adresse: '14 Rue de Palestine, Lafayette',
      dateCreation: hoursAgo(400),
      actif: true,
      role: 'CITOYEN',
      points: 145,
      rayonNotification: 2.5,
      notificationsInApp: true,
      notificationsEmail: true,
      notificationsSMS: false,
      passwordHash: citizenHash,
    },
    {
      id: 6,
      nom: 'Tounsi',
      prenom: 'Karim',
      email: 'karim.tounsi@civitrack.tn',
      telephone: '+216 52 840 220',
      adresse: '8 Avenue Jugurtha, Mutuelleville',
      dateCreation: hoursAgo(380),
      actif: true,
      role: 'CITOYEN',
      points: 85,
      rayonNotification: 1.5,
      notificationsInApp: true,
      notificationsEmail: false,
      notificationsSMS: false,
      passwordHash: citizenHash,
    },
    {
      id: 7,
      nom: 'Bouazizi',
      prenom: 'Ines',
      email: 'ines.bouazizi@civitrack.tn',
      telephone: '+216 50 412 330',
      adresse: '22 Avenue Habib Bourguiba, Tunis',
      dateCreation: hoursAgo(350),
      actif: true,
      role: 'CITOYEN',
      points: 40,
      rayonNotification: 3.0,
      notificationsInApp: true,
      notificationsEmail: true,
      notificationsSMS: false,
      passwordHash: citizenHash,
    },
  ];

  const signalements: StoredSignalement[] = [
    {
      id: 1,
      idOperation: '11111111-1111-4111-8111-111111111101',
      reference: 'CT-2026-0001',
      idCitoyenLie: 5,
      idZone: 4,
      idSignalementOriginal: null,
      titre: 'Nid de poule profond Avenue de la Liberté',
      description:
        'Affaissement important de la chaussée face au numéro 42, dangereux pour les deux-roues et provocant des freinages brusques.',
      dateCreation: hoursAgo(96),
      dateModification: hoursAgo(8),
      dateDecision: hoursAgo(72),
      typeProbleme: 'NID_DE_POULE',
      prioriteSuggeree: 'ELEVEE',
      priorite: 'ELEVEE',
      statut: 'EN_COURS_INTERVENTION',
      latitude: 36.8112,
      longitude: 10.1792,
      adresse: '42 Avenue de la Liberté, Lafayette',
      creeAnonymement: false,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      codeSuiviHash: null,
    },
    {
      id: 2,
      idOperation: '11111111-1111-4111-8111-111111111102',
      reference: 'CT-2026-0002',
      idCitoyenLie: 5,
      idZone: 5,
      idSignalementOriginal: null,
      titre: 'Trottoir effondré près de Bab Bhar',
      description:
        "Dalles descellées sur 4 mètres devant l'arrêt de bus, obligeant les piétons à descendre sur la chaussée.",
      dateCreation: hoursAgo(64),
      dateModification: hoursAgo(48),
      dateDecision: hoursAgo(48),
      typeProbleme: 'TROTTOIR_ENDOMMAGE',
      prioriteSuggeree: 'ELEVEE',
      priorite: 'CRITIQUE',
      statut: 'VALIDE',
      latitude: 36.7991,
      longitude: 10.1752,
      adresse: 'Place de la Victoire, Bab Bhar',
      creeAnonymement: false,
      idService: null,
      serviceNom: null,
      codeSuiviHash: null,
    },
    {
      id: 3,
      idOperation: '11111111-1111-4111-8111-111111111103',
      reference: 'CT-2026-0003',
      idCitoyenLie: null,
      idZone: 7,
      idSignalementOriginal: null,
      titre: 'Nid de poule au carrefour El Menzah 1',
      description:
        "Trou profond sur la voie de droite à l'entrée du rond-point face au centre commercial.",
      dateCreation: hoursAgo(12),
      dateModification: hoursAgo(12),
      dateDecision: null,
      typeProbleme: 'NID_DE_POULE',
      prioriteSuggeree: 'MOYENNE',
      priorite: null,
      statut: 'EN_ATTENTE_VALIDATION',
      latitude: 36.842,
      longitude: 10.171,
      adresse: 'Rond-point El Menzah 1',
      creeAnonymement: true,
      idService: null,
      serviceNom: null,
      codeSuiviHash: sha256TrackingCode('ANON5TEST2CODE3VALID'),
    },
    {
      id: 4,
      idOperation: '11111111-1111-4111-8111-111111111104',
      reference: 'CT-2026-0004',
      idCitoyenLie: 5,
      idZone: 7,
      idSignalementOriginal: null,
      titre: 'Fissure longitudinale devant le lycée El Menzah',
      description:
        "Fissure de plus de 6 mètres le long du passage piéton, risque d'infiltration d'eau.",
      dateCreation: hoursAgo(180),
      dateModification: hoursAgo(12),
      dateDecision: hoursAgo(12),
      typeProbleme: 'FISSURE_CHAUSSEE',
      prioriteSuggeree: 'MOYENNE',
      priorite: 'MOYENNE',
      statut: 'RESOLU',
      latitude: 36.8355,
      longitude: 10.1765,
      adresse: 'Avenue Jugurtha, Mutuelleville',
      creeAnonymement: false,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      codeSuiviHash: null,
    },
    {
      id: 5,
      idOperation: '11111111-1111-4111-8111-111111111105',
      reference: 'CT-2026-0005',
      idCitoyenLie: 6,
      idZone: 5,
      idSignalementOriginal: null,
      titre: 'Bordure de trottoir descellée Rue Mongi Slim',
      description: "Pavés instables sur le trottoir nord devant l'école primaire.",
      dateCreation: hoursAgo(54),
      dateModification: hoursAgo(20),
      dateDecision: hoursAgo(36),
      typeProbleme: 'TROTTOIR_ENDOMMAGE',
      prioriteSuggeree: 'ELEVEE',
      priorite: 'CRITIQUE',
      statut: 'INTERVENTION_PROGRAMMEE',
      latitude: 36.7978,
      longitude: 10.1724,
      adresse: '19 Rue Mongi Slim, Médina',
      creeAnonymement: false,
      idService: 2,
      serviceNom: 'Service Aménagement des Trottoirs',
      codeSuiviHash: null,
    },
    {
      id: 6,
      idOperation: '11111111-1111-4111-8111-111111111106',
      reference: 'CT-2026-0006',
      idCitoyenLie: null,
      idZone: 4,
      idSignalementOriginal: null,
      titre: 'Occupation illicite du trottoir par terrasse non autorisée',
      description:
        'Installation de tables et barrières métalliques bloquant entièrement le passage piéton sur Rue du Maroc.',
      dateCreation: hoursAgo(48),
      dateModification: hoursAgo(24),
      dateDecision: hoursAgo(30),
      typeProbleme: 'OCCUPATION_ILLICITE_TROTTOIR',
      prioriteSuggeree: 'MOYENNE',
      priorite: 'ELEVEE',
      statut: 'AFFECTE_AU_SERVICE_COMPETENT',
      latitude: 36.8054,
      longitude: 10.1835,
      adresse: '18 Rue du Maroc, Centre-Ville',
      creeAnonymement: true,
      idService: 3,
      serviceNom: 'Police Municipale & Régulation',
      codeSuiviHash: sha256TrackingCode('CIVI7TRACK2ANON3XYZ4'),
    },
    {
      id: 7,
      idOperation: '11111111-1111-4111-8111-111111111107',
      reference: 'CT-2026-0007',
      idCitoyenLie: 5,
      idZone: 6,
      idSignalementOriginal: null,
      titre: 'Dégradation sévère de chaussée à La Marsa Corniche',
      description:
        'Bitume arraché sur toute la largeur de la voie droite suite aux intempéries.',
      dateCreation: hoursAgo(36),
      dateModification: hoursAgo(2),
      dateDecision: hoursAgo(20),
      typeProbleme: 'DEGRADATION_CHAUSSEE',
      prioriteSuggeree: 'CRITIQUE',
      priorite: 'CRITIQUE',
      statut: 'AFFECTE_AU_SERVICE_COMPETENT',
      latitude: 36.8785,
      longitude: 10.326,
      adresse: 'Boulevard de la Corniche, La Marsa',
      creeAnonymement: false,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      codeSuiviHash: null,
    },
    {
      id: 8,
      idOperation: '11111111-1111-4111-8111-111111111108',
      reference: 'CT-2026-0008',
      idCitoyenLie: 6,
      idZone: 4,
      idSignalementOriginal: null,
      titre: 'Stationnement obstructif récurrent devant accès pompiers',
      description:
        'Véhicules utilitaires garés en double file bloquant la sortie de secours et le trottoir.',
      dateCreation: hoursAgo(150),
      dateModification: hoursAgo(24),
      dateDecision: hoursAgo(24),
      typeProbleme: 'STATIONNEMENT_OBSTRUCTIF',
      prioriteSuggeree: 'ELEVEE',
      priorite: 'ELEVEE',
      statut: 'RESOLU',
      latitude: 36.8031,
      longitude: 10.1782,
      adresse: 'Rue de Marseille, Tunis',
      creeAnonymement: false,
      idService: 3,
      serviceNom: 'Police Municipale & Régulation',
      codeSuiviHash: null,
    },
    {
      id: 9,
      idOperation: '11111111-1111-4111-8111-111111111109',
      reference: 'CT-2026-0009',
      idCitoyenLie: 7,
      idZone: 4,
      idSignalementOriginal: null,
      titre: 'Livraison ponctuelle de chantier déjà terminée',
      description: 'Camion stationné temporairement avec autorisation municipale expirée.',
      dateCreation: hoursAgo(80),
      dateModification: hoursAgo(70),
      dateDecision: hoursAgo(70),
      typeProbleme: 'STATIONNEMENT_OBSTRUCTIF',
      prioriteSuggeree: 'FAIBLE',
      priorite: null,
      statut: 'REJETE',
      latitude: 36.8012,
      longitude: 10.1815,
      adresse: 'Avenue de Paris, Tunis',
      creeAnonymement: false,
      idService: null,
      serviceNom: null,
      codeSuiviHash: null,
    },
    {
      id: 10,
      idOperation: '11111111-1111-4111-8111-111111111110',
      reference: 'CT-2026-0010',
      idCitoyenLie: 7,
      idZone: 4,
      idSignalementOriginal: 1,
      titre: 'Trou chaussée face au 42 Avenue de la Liberté',
      description:
        'Signalement doublon du même nid de poule devant le numéro 42 Avenue de la Liberté.',
      dateCreation: hoursAgo(70),
      dateModification: hoursAgo(65),
      dateDecision: hoursAgo(65),
      typeProbleme: 'NID_DE_POULE',
      prioriteSuggeree: 'ELEVEE',
      priorite: null,
      statut: 'DOUBLON',
      latitude: 36.81125,
      longitude: 10.17925,
      adresse: '42 Avenue de la Liberté, Lafayette',
      creeAnonymement: false,
      idService: null,
      serviceNom: null,
      codeSuiviHash: null,
    },
    {
      id: 11,
      idOperation: '11111111-1111-4111-8111-111111111111',
      reference: 'CT-2026-0011',
      idCitoyenLie: 6,
      idZone: 4,
      idSignalementOriginal: null,
      titre: 'Affaissement chaussée devant clinique Lafayette',
      description:
        'Reprise de voirie signalée suite à un affaissement réapparu après premières pluies.',
      dateCreation: hoursAgo(120),
      dateModification: hoursAgo(10),
      dateDecision: hoursAgo(10),
      typeProbleme: 'DEGRADATION_CHAUSSEE',
      prioriteSuggeree: 'ELEVEE',
      priorite: 'ELEVEE',
      statut: 'VALIDE',
      latitude: 36.814,
      longitude: 10.1801,
      adresse: 'Rue du Liban, Lafayette',
      creeAnonymement: false,
      idService: null,
      serviceNom: null,
      codeSuiviHash: null,
    },
  ];

  const makeReponses = (
    qCirc: string,
    qDanger: string,
    qProx: string,
    qEtendue: string
  ): ReponseQuestionnaire[] => [
    { codeQuestion: 'Q_CIRCULATION', valeurReponse: qCirc },
    { codeQuestion: 'Q_DANGER_IMMEDIAT', valeurReponse: qDanger },
    { codeQuestion: 'Q_PROXIMITE_ETABLISSEMENT', valeurReponse: qProx },
    { codeQuestion: 'Q_ETENDUE', valeurReponse: qEtendue },
  ];

  const reponsesBySignalement = new Map<number, ReponseQuestionnaire[]>([
    [1, makeReponses('RALENTISSEMENT', 'ELEVE', 'AXE_PASSANT', 'MOYENNE')],
    [2, makeReponses('VOIE_BLOQUEE', 'ELEVE', 'ZONE_SENSIBLE', 'IMPORTANTE')],
    [3, makeReponses('RALENTISSEMENT', 'MODERE', 'AXE_PASSANT', 'PONCTUELLE')],
    [4, makeReponses('AUCUN_IMPACT_MAJEUR', 'MODERE', 'ZONE_SENSIBLE', 'IMPORTANTE')],
    [5, makeReponses('RALENTISSEMENT', 'ELEVE', 'ZONE_SENSIBLE', 'MOYENNE')],
    [6, makeReponses('VOIE_BLOQUEE', 'MODERE', 'AXE_PASSANT', 'MOYENNE')],
    [7, makeReponses('VOIE_BLOQUEE', 'ELEVE', 'ZONE_SENSIBLE', 'IMPORTANTE')],
    [8, makeReponses('VOIE_BLOQUEE', 'ELEVE', 'ZONE_SENSIBLE', 'PONCTUELLE')],
    [9, makeReponses('AUCUN_IMPACT_MAJEUR', 'NON', 'NON', 'PONCTUELLE')],
    [10, makeReponses('RALENTISSEMENT', 'ELEVE', 'AXE_PASSANT', 'MOYENNE')],
    [11, makeReponses('RALENTISSEMENT', 'ELEVE', 'ZONE_SENSIBLE', 'MOYENNE')],
  ]);

  const affectations: Affectation[] = [
    {
      id: 1,
      idSignalement: 1,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(68),
      dateFin: null,
      commentaire: 'Rebouchage à chaud nécessaire',
    },
    {
      id: 2,
      idSignalement: 4,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(130),
      dateFin: hoursAgo(12),
      commentaire: 'Colmatage fissure lycée',
    },
    {
      id: 3,
      idSignalement: 5,
      idService: 2,
      serviceNom: 'Service Aménagement des Trottoirs',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(32),
      dateFin: null,
      commentaire: 'Sécurisation urgente accès école',
    },
    {
      id: 4,
      idSignalement: 6,
      idService: 3,
      serviceNom: 'Police Municipale & Régulation',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(24),
      dateFin: null,
      commentaire: 'Vérifier autorisation domaine public',
    },
    {
      id: 5,
      idSignalement: 7,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(18),
      dateFin: null,
      commentaire: 'Inspection et réfection urgente Corniche',
    },
    {
      id: 6,
      idSignalement: 8,
      idService: 3,
      serviceNom: 'Police Municipale & Régulation',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(120),
      dateFin: hoursAgo(24),
      commentaire: 'Dégagement accès secours',
    },
    {
      id: 7,
      idSignalement: 11,
      idService: 1,
      serviceNom: 'Direction de la Voirie et Chaussées',
      idAdministrateur: 1,
      dateAffectation: hoursAgo(90),
      dateFin: hoursAgo(10),
      commentaire: 'Clôturée suite contestation acceptée — réaffectation requise',
    },
  ];

  const interventions: Intervention[] = [
    {
      id: 1,
      idAffectation: 1,
      idSignalement: 1,
      idAgentResponsable: 2,
      agentNom: 'Karim Gharbi',
      dateProgrammation: hoursAgo(24),
      dateDebut: hoursAgo(8),
      dateFin: null,
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 180,
      nomEquipe: 'Équipe Voirie Alpha-1',
      statut: 'EN_COURS',
      descriptionTravaux:
        'Découpe de la zone dégradée et préparation du lit de pose en cours.',
      observation: 'Circulation maintenue sur une voie.',
    },
    {
      id: 2,
      idAffectation: 2,
      idSignalement: 4,
      idAgentResponsable: 2,
      agentNom: 'Karim Gharbi',
      dateProgrammation: hoursAgo(90),
      dateDebut: hoursAgo(40),
      dateFin: hoursAgo(24),
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 120,
      nomEquipe: 'Équipe Voirie Beta-2',
      statut: 'TERMINEE',
      descriptionTravaux:
        'Nettoyage haute pression et scellement bitumineux à chaud sur 6,5 mètres.',
      observation: 'Passage piéton sécurisé et rouvert.',
    },
    {
      id: 3,
      idAffectation: 3,
      idSignalement: 5,
      idAgentResponsable: 4,
      agentNom: 'Nabil Jaziri',
      dateProgrammation: hoursFromNow(24),
      dateDebut: null,
      dateFin: null,
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 240,
      nomEquipe: 'Équipe Maçonnerie Urbaine',
      statut: 'PLANIFIEE',
      descriptionTravaux: null,
      observation: 'Dalles et mortier commandés.',
    },
    {
      id: 4,
      idAffectation: 3,
      idSignalement: 5,
      idAgentResponsable: 4,
      agentNom: 'Nabil Jaziri',
      dateProgrammation: hoursFromNow(48),
      dateDebut: null,
      dateFin: null,
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 90,
      nomEquipe: 'Équipe Trottoirs Pré-Visite',
      statut: 'REPORTEE',
      descriptionTravaux: null,
      observation: 'Reportée pour livraison complète des bordures.',
    },
    {
      id: 5,
      idAffectation: 4,
      idSignalement: 6,
      idAgentResponsable: 3,
      agentNom: 'Salma Mansouri',
      dateProgrammation: hoursAgo(18),
      dateDebut: null,
      dateFin: null,
      dateAnnulation: hoursAgo(12),
      motifAnnulation: 'Patrouille redéployée sur urgence circulation avenue Bourguiba',
      dureeEstimee: 60,
      nomEquipe: 'Patrouille Régulation Centre',
      statut: 'ANNULEE',
      descriptionTravaux: null,
      observation: 'À reprogrammer sur créneau du soir.',
    },
    {
      id: 6,
      idAffectation: 5,
      idSignalement: 7,
      idAgentResponsable: 2,
      agentNom: 'Karim Gharbi',
      dateProgrammation: hoursAgo(10),
      dateDebut: hoursAgo(6),
      dateFin: hoursAgo(2),
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 150,
      nomEquipe: 'Équipe Voirie Nord',
      statut: 'TERMINEE',
      descriptionTravaux:
        'Reprise en enrobé à chaud et réfection de la bande de roulement sur 8 m².',
      observation: "Prêt pour examen de résolution par l'administrateur.",
    },
    {
      id: 7,
      idAffectation: 6,
      idSignalement: 8,
      idAgentResponsable: 3,
      agentNom: 'Salma Mansouri',
      dateProgrammation: hoursAgo(40),
      dateDebut: hoursAgo(36),
      dateFin: hoursAgo(30),
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: 60,
      nomEquipe: 'Brigade Stationnement Nord',
      statut: 'TERMINEE',
      descriptionTravaux:
        'Verbalisation, mise en fourrière de deux véhicules et pose de potelets préventifs.',
      observation: 'Accès secours dégagé.',
    },
  ];

  let histId = 1;
  const hEntry = (
    idSignalement: number,
    idUtilisateur: number | null,
    ancienStatut: StatutSignalement | null,
    nouveauStatut: StatutSignalement,
    dateModification: string,
    commentaire: string
  ): HistoriqueStatut => {
    const u = idUtilisateur ? users.find((x) => x.id === idUtilisateur) : null;
    return {
      id: histId++,
      idSignalement,
      idUtilisateur,
      acteurNom: u ? `${u.prenom} ${u.nom}` : undefined,
      ancienStatut,
      nouveauStatut,
      dateModification,
      commentaire,
    };
  };

  const historiques: HistoriqueStatut[] = [
    hEntry(1, 5, null, 'EN_ATTENTE_VALIDATION', hoursAgo(96), 'Création citoyen'),
    hEntry(1, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(72), 'Validé avec priorité Élevée'),
    hEntry(1, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(68), 'Affecté à la Direction de la Voirie et Chaussées'),
    hEntry(1, 2, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', hoursAgo(24), 'Intervention programmée pour Équipe Voirie Alpha-1'),
    hEntry(1, 2, 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', hoursAgo(8), 'Démarrage des travaux sur site'),

    hEntry(2, 5, null, 'EN_ATTENTE_VALIDATION', hoursAgo(64), 'Création citoyen'),
    hEntry(2, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(48), 'Priorité relevée à Critique (zone piétonne dense)'),

    hEntry(3, null, null, 'EN_ATTENTE_VALIDATION', hoursAgo(12), 'Création anonyme'),

    hEntry(4, 5, null, 'EN_ATTENTE_VALIDATION', hoursAgo(180), 'Création citoyen'),
    hEntry(4, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(140), 'Validé priorité Moyenne'),
    hEntry(4, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(130), 'Affecté à la Direction de la Voirie et Chaussées'),
    hEntry(4, 2, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', hoursAgo(90), 'Intervention programmée'),
    hEntry(4, 2, 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', hoursAgo(40), 'Intervention démarrée'),
    hEntry(4, 2, 'EN_COURS_INTERVENTION', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(24), 'Intervention terminée — en attente de décision de résolution'),
    hEntry(4, 1, 'AFFECTE_AU_SERVICE_COMPETENT', 'RESOLU', hoursAgo(12), "Résolution confirmée par l'administrateur"),

    hEntry(5, 6, null, 'EN_ATTENTE_VALIDATION', hoursAgo(54), 'Création citoyen'),
    hEntry(5, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(36), 'Validé priorité Critique'),
    hEntry(5, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(32), 'Affecté au Service Aménagement des Trottoirs'),
    hEntry(5, 4, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', hoursAgo(20), 'Intervention programmée'),

    hEntry(6, null, null, 'EN_ATTENTE_VALIDATION', hoursAgo(48), 'Création anonyme'),
    hEntry(6, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(30), 'Validé priorité Élevée'),
    hEntry(6, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(24), 'Affecté à Police Municipale & Régulation'),

    hEntry(7, 5, null, 'EN_ATTENTE_VALIDATION', hoursAgo(36), 'Création citoyen'),
    hEntry(7, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(20), 'Validé priorité Critique'),
    hEntry(7, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(18), 'Affecté à la Voirie'),
    hEntry(7, 2, 'AFFECTE_AU_SERVICE_COMPETENT', 'EN_COURS_INTERVENTION', hoursAgo(6), 'Intervention démarrée'),
    hEntry(7, 2, 'EN_COURS_INTERVENTION', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(2), 'Intervention terminée — en attente de décision de résolution'),

    hEntry(8, 6, null, 'EN_ATTENTE_VALIDATION', hoursAgo(150), 'Création citoyen'),
    hEntry(8, 1, 'EN_ATTENTE_VALIDATION', 'VALIDE', hoursAgo(130), 'Validé'),
    hEntry(8, 1, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', hoursAgo(120), 'Affecté à Police Municipale'),
    hEntry(8, 1, 'AFFECTE_AU_SERVICE_COMPETENT', 'RESOLU', hoursAgo(24), 'Résolution confirmée'),

    hEntry(9, 7, null, 'EN_ATTENTE_VALIDATION', hoursAgo(80), 'Création citoyen'),
    hEntry(9, 1, 'EN_ATTENTE_VALIDATION', 'REJETE', hoursAgo(70), "Chantier muni d'une autorisation temporaire déjà clôturée."),

    hEntry(10, 7, null, 'EN_ATTENTE_VALIDATION', hoursAgo(70), 'Création citoyen'),
    hEntry(10, 1, 'EN_ATTENTE_VALIDATION', 'DOUBLON', hoursAgo(65), 'Doublon du signalement CT-2026-0001'),

    hEntry(11, 6, null, 'EN_ATTENTE_VALIDATION', hoursAgo(120), 'Création citoyen'),
    hEntry(11, 1, 'EN_ATTENTE_VALIDATION', 'RESOLU', hoursAgo(50), 'Première résolution'),
    hEntry(11, 1, 'RESOLU', 'VALIDE', hoursAgo(10), 'Réouvert suite à contestation citoyenne acceptée'),
  ];

  const contestations: Contestation[] = [
    {
      id: 1,
      idSignalement: 4,
      idCitoyen: 5,
      citoyenNom: 'Amira Ben Ali',
      signalementReference: 'CT-2026-0004',
      signalementTitre: 'Fissure longitudinale devant le lycée El Menzah',
      motif: "Le colmatage a déjà cédé sur 2 mètres côté nord après la pluie d'hier matin.",
      dateCreation: hoursAgo(6),
      statutContestation: 'EN_ATTENTE',
      decisionAdmin: null,
      idAdministrateurDecision: null,
      dateDecision: null,
    },
    {
      id: 2,
      idSignalement: 8,
      idCitoyen: 6,
      citoyenNom: 'Karim Tounsi',
      signalementReference: 'CT-2026-0008',
      signalementTitre: 'Stationnement obstructif récurrent devant accès pompiers',
      motif: 'Un véhicule était arrêté devant la borne pendant 3 minutes ce matin.',
      dateCreation: hoursAgo(20),
      statutContestation: 'REJETEE',
      decisionAdmin:
        'Potelets conformes et accès secours dégagé lors du contrôle terrain. Signalement maintenu résolu.',
      idAdministrateurDecision: 1,
      dateDecision: hoursAgo(14),
    },
    {
      id: 3,
      idSignalement: 11,
      idCitoyen: 6,
      citoyenNom: 'Karim Tounsi',
      signalementReference: 'CT-2026-0011',
      signalementTitre: 'Affaissement chaussée devant clinique Lafayette',
      motif: "Affaissement toujours présent devant l'entrée des ambulances.",
      dateCreation: hoursAgo(36),
      statutContestation: 'ACCEPTEE',
      decisionAdmin:
        'Contestation justifiée : reprise structurelle requise. Dossier réouvert au statut VALIDE.',
      idAdministrateurDecision: 1,
      dateDecision: hoursAgo(10),
    },
  ];

  const confirmations: Confirmation[] = [
    {
      id: 1,
      idSignalement: 1,
      idCitoyen: 6,
      dateConfirmation: hoursAgo(42),
      commentaire: 'Danger réel pour les deux-roues le soir.',
      active: true,
    },
    {
      id: 2,
      idSignalement: 1,
      idCitoyen: 7,
      dateConfirmation: hoursAgo(18),
      commentaire: 'Toujours visible ce matin.',
      active: true,
    },
    {
      id: 3,
      idSignalement: 2,
      idCitoyen: 6,
      dateConfirmation: hoursAgo(30),
      commentaire: 'Passage très difficile pour les personnes âgées.',
      active: true,
    },
  ];

  const commentaires: Commentaire[] = [
    {
      id: 1,
      idSignalement: 1,
      idUtilisateur: 6,
      auteurNom: 'Karim Tounsi',
      roleAuteur: 'CITOYEN',
      auteurRole: 'CITOYEN',
      contenu: 'Une voiture a endommagé sa jante hier soir à cet endroit.',
      dateCreation: hoursAgo(40),
    },
    {
      id: 2,
      idSignalement: 1,
      idUtilisateur: 2,
      auteurNom: 'Karim Gharbi',
      roleAuteur: 'AGENT',
      auteurRole: 'AGENT',
      contenu: 'Équipe sur place ce matin, balisage posé.',
      dateCreation: hoursAgo(7),
    },
    {
      id: 3,
      idSignalement: 7,
      idUtilisateur: 2,
      auteurNom: 'Karim Gharbi',
      roleAuteur: 'AGENT',
      auteurRole: 'AGENT',
      contenu:
        "Travaux achevés et compactés. En attente de validation finale par l'administration.",
      dateCreation: hoursAgo(2),
    },
  ];

  const notifications: Notification[] = [
    {
      id: 1,
      idUtilisateur: 5,
      idSignalement: 1,
      idIntervention: 1,
      titre: 'Intervention démarrée sur CT-2026-0001',
      contenu: "L'Équipe Voirie Alpha-1 a démarré les travaux Avenue de la Liberté.",
      dateCreation: hoursAgo(8),
      dateEnvoi: hoursAgo(8),
      dateLecture: null,
      type: 'CHANGEMENT_STATUT',
      typeNotification: 'CHANGEMENT_STATUT',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
    {
      id: 2,
      idUtilisateur: 5,
      idSignalement: 4,
      idIntervention: 2,
      titre: 'Signalement CT-2026-0004 résolu',
      contenu: "L'administrateur central a confirmé la résolution du signalement à Mutuelleville.",
      dateCreation: hoursAgo(12),
      dateEnvoi: hoursAgo(12),
      dateLecture: hoursAgo(10),
      type: 'RESOLUTION',
      typeNotification: 'RESOLUTION',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
    {
      id: 3,
      idUtilisateur: 2,
      idSignalement: 7,
      idIntervention: null,
      titre: 'Nouvelle affectation — CT-2026-0007',
      contenu: 'Le signalement critique de La Marsa Corniche a été affecté à votre service.',
      dateCreation: hoursAgo(18),
      dateEnvoi: hoursAgo(18),
      dateLecture: null,
      type: 'AFFECTATION',
      typeNotification: 'AFFECTATION',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
    {
      id: 4,
      idUtilisateur: 3,
      idSignalement: 6,
      idIntervention: null,
      titre: 'Nouvelle affectation — CT-2026-0006',
      contenu: 'Occupation illicite de trottoir Rue du Maroc affectée à la Police Municipale.',
      dateCreation: hoursAgo(24),
      dateEnvoi: hoursAgo(24),
      dateLecture: null,
      type: 'AFFECTATION',
      typeNotification: 'AFFECTATION',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
    {
      id: 5,
      idUtilisateur: 1,
      idSignalement: 4,
      idIntervention: null,
      titre: 'Nouvelle contestation sur CT-2026-0004',
      contenu: 'Amira Ben Ali conteste la résolution : colmatage dégradé après la pluie.',
      dateCreation: hoursAgo(6),
      dateEnvoi: hoursAgo(6),
      dateLecture: null,
      type: 'CONTESTATION',
      typeNotification: 'CONTESTATION',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
    {
      id: 6,
      idUtilisateur: 1,
      idSignalement: 7,
      idIntervention: 6,
      titre: 'Intervention terminée sur CT-2026-0007',
      contenu:
        "La Voirie a terminé l'intervention à La Marsa Corniche. Examen de résolution requis.",
      dateCreation: hoursAgo(2),
      dateEnvoi: hoursAgo(2),
      dateLecture: null,
      type: 'CHANGEMENT_STATUT',
      typeNotification: 'CHANGEMENT_STATUT',
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    },
  ];

  const piecesJointes: StoredPieceJointe[] = [];
  const sessions = new Map<string, SessionInfo>();

  return {
    zones,
    services,
    users,
    signalements,
    reponsesBySignalement,
    affectations,
    interventions,
    historiques,
    contestations,
    confirmations,
    commentaires,
    notifications,
    piecesJointes,
    sessions,
    nextIds: {
      zone: 8,
      service: 5,
      user: 8,
      signalement: 12,
      affectation: 8,
      intervention: 8,
      historique: histId,
      contestation: 4,
      confirmation: 4,
      commentaire: 4,
      notification: 7,
      pieceJointe: 1,
    },
  };
}

export function createCiviTrackApiRouter(): Router {
  const store = createInitialStore();
  const router = express.Router();
  router.use(express.json({ limit: '20mb' }));

  const zoneRank = (type: TypeZone) => {
    switch (type) {
      case 'QUARTIER':
        return 4;
      case 'MUNICIPALITE':
        return 3;
      case 'DELEGATION':
        return 2;
      case 'GOUVERNORAT':
        return 1;
    }
  };

  const findZoneForCoords = (lat: number, lng: number): ZoneGeographique | null => {
    const matches = store.zones.filter(
      (z) =>
        z.bounds &&
        lat >= z.bounds.minLat &&
        lat <= z.bounds.maxLat &&
        lng >= z.bounds.minLng &&
        lng <= z.bounds.maxLng
    );
    if (matches.length === 0) return null;
    matches.sort((a, b) => zoneRank(b.typeZone) - zoneRank(a.typeZone));
    return matches[0];
  };

  const parseCookies = (req: Request): Record<string, string> => {
    const raw = req.headers.cookie;
    if (!raw) return {};
    const out: Record<string, string> = {};
    for (const part of raw.split(';')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      if (k) out[k] = decodeURIComponent(v);
    }
    return out;
  };

  const setSessionCookie = (req: Request, res: Response, token: string) => {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const attrs = [
      `civitrack_sid=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'Max-Age=28800',
      isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if (isHttps) {
      attrs.push('Secure', 'Partitioned');
    }
    res.setHeader('Set-Cookie', attrs.join('; '));
  };

  const clearSessionCookie = (req: Request, res: Response) => {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const attrs = [
      'civitrack_sid=',
      'Path=/',
      'HttpOnly',
      'Max-Age=0',
      isHttps ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if (isHttps) {
      attrs.push('Secure', 'Partitioned');
    }
    res.setHeader('Set-Cookie', attrs.join('; '));
  };

  const verifyCookieMutationOrigin = (req: Request) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return;
    if (req.headers['x-requested-with'] === 'XMLHttpRequest') return;
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
    if (origin && host) {
      try {
        const parsed = new URL(origin);
        if (parsed.host === host) return;
      } catch {
        // invalid origin falls through
      }
    }
    throw new ApiError(403, 'Requête cross-site non autorisée');
  };

  const resolveUser = (req: Request): StoredUser | null => {
    const auth = req.headers.authorization;
    let token: string | null = null;
    let viaCookie = false;
    if (auth && auth.startsWith('Bearer ')) {
      token = auth.slice(7).trim();
    } else {
      const cookies = parseCookies(req);
      if (cookies.civitrack_sid) {
        token = cookies.civitrack_sid;
        viaCookie = true;
      }
    }
    if (!token) return null;
    const info = store.sessions.get(token);
    if (!info || info.expiresAt < Date.now()) {
      store.sessions.delete(token);
      return null;
    }
    const user = store.users.find((u) => u.id === info.userId) ?? null;
    if (!user || !user.actif) {
      store.sessions.delete(token);
      return null;
    }
    if (viaCookie) {
      verifyCookieMutationOrigin(req);
    }
    return user;
  };

  const requireAuth = (req: Request): StoredUser => {
    const u = resolveUser(req);
    if (!u) throw new ApiError(403, 'Authentification requise');
    return u;
  };

  const requireRole = (req: Request, role: UserRole): StoredUser => {
    const u = requireAuth(req);
    if (u.role !== role) {
      throw new ApiError(403, `Rôle insuffisant : ${role} requis`);
    }
    return u;
  };

  const activeAffectationFor = (idSignalement: number): Affectation | null =>
    store.affectations.find((a) => a.idSignalement === idSignalement && a.dateFin == null) ??
    null;

  const enrichSummary = (s: StoredSignalement): SignalementSummary => {
    const zone = store.zones.find((z) => z.id === s.idZone);
    const activeAff = activeAffectationFor(s.id);
    const srv = activeAff
      ? store.services.find((sv) => sv.id === activeAff.idService)
      : s.idService
      ? store.services.find((sv) => sv.id === s.idService)
      : undefined;
    const confCount = store.confirmations.filter(
      (c) => c.idSignalement === s.id && c.active
    ).length;
    const commCount = store.commentaires.filter((c) => c.idSignalement === s.id).length;
    const hasTerminee = store.interventions.some(
      (i) => i.idSignalement === s.id && i.statut === 'TERMINEE'
    );
    return {
      ...stripSignalement(s),
      zoneNom: zone?.nom ?? `Zone #${s.idZone}`,
      idService: srv?.id ?? s.idService ?? null,
      serviceNom: srv?.nom ?? s.serviceNom ?? null,
      serviceAffecteId: srv?.id ?? s.idService ?? null,
      serviceAffecteNom: srv?.nom ?? s.serviceNom ?? null,
      confirmationsCount: confCount,
      commentairesCount: commCount,
      hasTermineeIntervention: hasTerminee,
    };
  };

  const verifyReadAccess = (idSignalement: number, caller: StoredUser | null): StoredSignalement => {
    const s = store.signalements.find((x) => x.id === idSignalement);
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    const isPublic = VISIBLE_PUBLIC_STATUTS.has(s.statut);
    const isAdmin = caller?.role === 'ADMINISTRATEUR';
    const isOwner = caller != null && s.idCitoyenLie === caller.id;
    const activeAff = activeAffectationFor(idSignalement);
    const isAssignedAgent =
      caller?.role === 'AGENT' &&
      caller.idService != null &&
      activeAff?.idService === caller.idService;
    if (!isPublic && !isAdmin && !isOwner && !isAssignedAgent) {
      throw new ApiError(403, 'Accès refusé à ce signalement');
    }
    return s;
  };

  const addHistory = (
    idSignalement: number,
    idUtilisateur: number | null,
    ancienStatut: StatutSignalement | null,
    nouveauStatut: StatutSignalement,
    commentaire?: string | null
  ) => {
    const actor = idUtilisateur ? store.users.find((u) => u.id === idUtilisateur) : null;
    store.historiques.push({
      id: store.nextIds.historique++,
      idSignalement,
      idUtilisateur,
      acteurNom: actor ? `${actor.prenom} ${actor.nom}` : undefined,
      ancienStatut,
      nouveauStatut,
      dateModification: new Date().toISOString(),
      commentaire: commentaire ?? null,
    });
  };

  const addNotification = (
    idUtilisateur: number,
    idSignalement: number | null,
    idIntervention: number | null,
    titre: string,
    contenu: string,
    type: TypeNotification
  ) => {
    const now = new Date().toISOString();
    store.notifications.unshift({
      id: store.nextIds.notification++,
      idUtilisateur,
      idSignalement,
      idIntervention,
      titre,
      contenu,
      dateCreation: now,
      dateEnvoi: now,
      dateLecture: null,
      type,
      typeNotification: type,
      canal: 'APPLICATION',
      statutEnvoi: 'ENVOYEE',
    });
  };

  const syncSignalementStatusFromInterventions = (
    sig: StoredSignalement,
    actorId: number,
    commentaire: string
  ) => {
    const list = store.interventions.filter((i) => i.idSignalement === sig.id);
    let cible: StatutSignalement = 'AFFECTE_AU_SERVICE_COMPETENT';
    if (list.some((i) => i.statut === 'EN_COURS')) {
      cible = 'EN_COURS_INTERVENTION';
    } else if (list.some((i) => i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE')) {
      cible = 'INTERVENTION_PROGRAMMEE';
    }
    if (sig.statut !== cible) {
      const ancien = sig.statut;
      sig.statut = cible;
      sig.dateModification = new Date().toISOString();
      addHistory(sig.id, actorId, ancien, cible, commentaire);
    }
  };

  // --- SYSTEM ---
  router.get('/system/db-mode', (_req, res) => {
    res.json({
      mode: 'IN_MEMORY',
      evaluationMode: true,
      label: 'Mode démonstration (stockage mémoire)',
    });
  });

  // --- AUTH ---
  const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      throw new ApiError(400, 'Email et mot de passe requis');
    }
    const normEmail = String(email).trim().toLowerCase();
    const u = store.users.find((x) => x.email.toLowerCase() === normEmail);
    if (!u || !verifyPassword(String(password), u.passwordHash)) {
      throw new ApiError(403, 'Identifiants invalides');
    }
    if (!u.actif) {
      throw new ApiError(403, 'Compte inactif — veuillez contacter un administrateur');
    }
    const token = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
    store.sessions.set(token, {
      userId: u.id,
      role: u.role,
      expiresAt: Date.now() + 8 * 3600 * 1000,
    });
    setSessionCookie(req, res, token);
    res.json({ token, role: u.role, user: stripPassword(u) });
  });

  router.post('/auth/register', (req, res) => {
    const { nom, prenom, email, telephone, adresse, password, notificationsEmail } =
      req.body ?? {};
    if (!nom || !prenom || !email || !password) {
      throw new ApiError(400, 'Nom, prénom, email et mot de passe requis');
    }
    const normEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normEmail) || normEmail.length > 254) {
      throw new ApiError(400, 'Adresse e-mail invalide');
    }
    if (store.users.some((u) => u.email.toLowerCase() === normEmail)) {
      throw new ApiError(409, 'Un compte existe déjà avec cet email');
    }
    const newUser: StoredUser = {
      id: store.nextIds.user++,
      nom: String(nom).trim(),
      prenom: String(prenom).trim(),
      email: normEmail,
      telephone: telephone ? String(telephone).trim() : undefined,
      adresse: adresse ? String(adresse).trim() : undefined,
      dateCreation: new Date().toISOString(),
      actif: true,
      role: 'CITOYEN',
      points: 0,
      rayonNotification: 2.0,
      notificationsInApp: true,
      notificationsEmail: typeof notificationsEmail === 'boolean' ? notificationsEmail : true,
      notificationsSMS: false,
      passwordHash: hashPassword(String(password)),
    };
    store.users.push(newUser);
    const token = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
    store.sessions.set(token, {
      userId: newUser.id,
      role: newUser.role,
      expiresAt: Date.now() + 8 * 3600 * 1000,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ token, role: newUser.role, user: stripPassword(newUser) });
  });

  router.get('/auth/me', (req, res) => {
    const u = requireAuth(req);
    res.json(stripPassword(u));
  });

  router.post('/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      store.sessions.delete(auth.slice(7).trim());
    }
    const cookies = parseCookies(req);
    if (cookies.civitrack_sid) {
      store.sessions.delete(cookies.civitrack_sid);
    }
    clearSessionCookie(req, res);
    res.json({ status: 'logged_out' });
  });

  router.post('/auth/profile', (req, res) => {
    const u = requireAuth(req);
    const body = req.body ?? {};
    if (body.nom != null) u.nom = String(body.nom).trim();
    if (body.prenom != null) u.prenom = String(body.prenom).trim();
    if (body.telephone != null) u.telephone = String(body.telephone).trim();
    if (u.role === 'CITOYEN') {
      if (body.adresse != null) u.adresse = String(body.adresse).trim();
      if (typeof body.notificationsInApp === 'boolean')
        u.notificationsInApp = body.notificationsInApp;
      if (typeof body.notificationsEmail === 'boolean')
        u.notificationsEmail = body.notificationsEmail;
      if (typeof body.notificationsSMS === 'boolean')
        u.notificationsSMS = body.notificationsSMS;
      if (body.rayonNotification != null) {
        const rayon = Number(body.rayonNotification);
        if (!Number.isFinite(rayon) || rayon < 0) {
          throw new ApiError(400, 'Rayon de notification invalide');
        }
        u.rayonNotification = rayon;
      }
    }
    res.json(stripPassword(u));
  });

  router.post('/auth/password', (req, res) => {
    const u = requireAuth(req);
    const { currentPassword, newPassword } = req.body ?? {};
    if (!currentPassword || !newPassword) {
      throw new ApiError(400, 'Mot de passe actuel et nouveau mot de passe requis');
    }
    if (!verifyPassword(String(currentPassword), u.passwordHash)) {
      throw new ApiError(403, 'Mot de passe actuel incorrect');
    }
    u.passwordHash = hashPassword(String(newPassword));
    res.json({ status: 'password_updated' });
  });

  // --- QUESTIONNAIRE ---
  router.get('/questionnaire/active', (_req, res) => {
    res.json(QUESTIONNAIRE_DEF);
  });

  // --- REFERENTIALS ---
  router.get('/zones', (_req, res) => {
    res.json(store.zones);
  });

  router.post('/admin/zones', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { nom, typeZone, idZoneParent, codePostal, description } = req.body ?? {};
    if (!nom || !String(nom).trim()) {
      throw new ApiError(400, 'Nom de zone obligatoire');
    }
    const validZoneTypes: TypeZone[] = ['GOUVERNORAT', 'DELEGATION', 'MUNICIPALITE', 'QUARTIER'];
    const resolvedType = (typeZone || 'QUARTIER') as TypeZone;
    if (!validZoneTypes.includes(resolvedType)) {
      throw new ApiError(400, 'Type de zone invalide');
    }
    const parentId = idZoneParent != null && idZoneParent !== '' ? Number(idZoneParent) : null;
    const parentZone = parentId != null ? store.zones.find((pz) => pz.id === parentId) : null;
    if (parentId != null && !parentZone) {
      throw new ApiError(400, 'Zone parente introuvable');
    }
    const z: ZoneGeographique = {
      id: store.nextIds.zone++,
      nom: String(nom).trim(),
      typeZone: resolvedType,
      idZoneParent: parentId,
      codePostal: codePostal ? String(codePostal).trim() : null,
      description: description ? String(description).trim() : null,
      center: parentZone?.center ?? { lat: 36.8065, lng: 10.1815 },
    };
    store.zones.push(z);
    res.status(201).json(z);
  });

  router.get('/services', (_req, res) => {
    res.json(store.services);
  });

  router.post('/admin/services', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { nom, description, email, telephone, actif } = req.body ?? {};
    if (!nom || !String(nom).trim()) {
      throw new ApiError(400, 'Nom du service obligatoire');
    }
    const srv: Service = {
      id: store.nextIds.service++,
      nom: String(nom).trim(),
      description: description ? String(description).trim() : null,
      email: email ? String(email).trim() : null,
      telephone: telephone ? String(telephone).trim() : null,
      actif: typeof actif === 'boolean' ? actif : true,
      competences: [],
      zoneIds: [],
    };
    store.services.push(srv);
    res.status(201).json(srv);
  });

  router.post('/admin/services/update', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { idService, nom, description, email, telephone, actif } = req.body ?? {};
    const srv = store.services.find((s) => s.id === Number(idService));
    if (!srv) throw new ApiError(400, 'Service introuvable');
    if (nom && String(nom).trim()) srv.nom = String(nom).trim();
    if (description !== undefined) srv.description = description ? String(description).trim() : null;
    if (email !== undefined) srv.email = email ? String(email).trim() : null;
    if (telephone !== undefined) srv.telephone = telephone ? String(telephone).trim() : null;
    if (typeof actif === 'boolean') srv.actif = actif;
    res.json(srv);
  });

  router.post('/admin/services/toggle', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { idService, actif } = req.body ?? {};
    const srv = store.services.find((s) => s.id === Number(idService));
    if (!srv) throw new ApiError(400, 'Service introuvable');
    srv.actif = Boolean(actif);
    res.json(srv);
  });

  router.post('/admin/services/competences', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { idService, competences } = req.body ?? {};
    const srv = store.services.find((s) => s.id === Number(idService));
    if (!srv) throw new ApiError(400, 'Service introuvable');
    srv.competences = Array.isArray(competences) ? competences : [];
    res.json(srv);
  });

  router.post('/admin/services/zones', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { idService, zoneIds } = req.body ?? {};
    const srv = store.services.find((s) => s.id === Number(idService));
    if (!srv) throw new ApiError(400, 'Service introuvable');
    srv.zoneIds = Array.isArray(zoneIds) ? zoneIds.map(Number) : [];
    res.json(srv);
  });

  router.get('/admin/agents', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    res.json(store.users.filter((u) => u.role === 'AGENT').map(stripPassword));
  });

  router.post('/admin/agents/create', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const { nom, prenom, email, telephone, matricule, fonction, idService, password } =
      req.body ?? {};
    if (!nom || !String(nom).trim() || !prenom || !String(prenom).trim() || !email || !String(email).trim()) {
      throw new ApiError(400, 'Nom, prénom et email obligatoires');
    }
    const normEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normEmail) || normEmail.length > 254) {
      throw new ApiError(400, 'Adresse e-mail invalide');
    }
    if (store.users.some((u) => u.email.toLowerCase() === normEmail)) {
      throw new ApiError(409, 'Un compte existe déjà avec cet email');
    }
    const srvId = Number(idService);
    if (!Number.isFinite(srvId) || !store.services.some((s) => s.id === srvId)) {
      throw new ApiError(400, 'Service rattaché invalide ou introuvable');
    }
    const rawPw = password && String(password).trim() ? String(password).trim() : 'agent123';
    const agent: StoredUser = {
      id: store.nextIds.user++,
      nom: String(nom).trim(),
      prenom: String(prenom).trim(),
      email: normEmail,
      telephone: telephone ? String(telephone).trim() : undefined,
      matricule:
        matricule && String(matricule).trim()
          ? String(matricule).trim()
          : `AGT-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      fonction:
        fonction && String(fonction).trim() ? String(fonction).trim() : 'Agent de terrain',
      dateCreation: new Date().toISOString(),
      dateRecrutement: new Date().toISOString().slice(0, 10),
      actif: true,
      role: 'AGENT',
      idService: srvId,
      passwordHash: hashPassword(rawPw),
    };
    store.users.push(agent);
    res.status(201).json(stripPassword(agent));
  });

  router.post('/admin/agents/toggle', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idAgent, actif } = req.body ?? {};
    const targetId = Number(idAgent);
    if (admin.id === targetId && !actif) {
      throw new ApiError(409, 'Impossible de désactiver votre propre compte administrateur');
    }
    const target = store.users.find((u) => u.id === targetId);
    if (!target) throw new ApiError(400, 'Utilisateur introuvable');
    if (target.role !== 'AGENT') {
      throw new ApiError(400, 'Seul un compte agent peut être activé ou désactivé ici');
    }
    target.actif = Boolean(actif);
    res.json({ idAgent: targetId, actif: target.actif });
  });

  // --- SIGNALEMENTS ---
  router.get('/signalements/public', (_req, res) => {
    const items = store.signalements
      .filter((s) => VISIBLE_PUBLIC_STATUTS.has(s.statut))
      .map(enrichSummary)
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation));
    res.json(items);
  });

  router.get('/signalements/mine', (req, res) => {
    const u = requireRole(req, 'CITOYEN');
    const items = store.signalements
      .filter((s) => s.idCitoyenLie === u.id)
      .map(enrichSummary)
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation));
    res.json(items);
  });

  router.get('/signalements/service', (req, res) => {
    const agt = requireRole(req, 'AGENT');
    const items = store.signalements
      .filter((s) => {
        const aff = activeAffectationFor(s.id);
        return aff?.idService === agt.idService;
      })
      .map(enrichSummary)
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation));
    res.json(items);
  });

  router.get('/admin/signalements', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const items = store.signalements
      .map(enrichSummary)
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation));
    res.json(items);
  });

  router.get('/signalements/detail', (req, res) => {
    const idSig = Number(req.query.idSignalement);
    if (!Number.isFinite(idSig) || idSig <= 0) {
      throw new ApiError(400, 'Paramètre requis : idSignalement');
    }
    const caller = resolveUser(req);
    const s = verifyReadAccess(idSig, caller);
    const activeAff = activeAffectationFor(idSig);
    const isAdmin = caller?.role === 'ADMINISTRATEUR';
    const isOwner = caller != null && s.idCitoyenLie === caller.id;

    const historique = store.historiques
      .filter((h) => h.idSignalement === idSig)
      .sort((a, b) => a.dateModification.localeCompare(b.dateModification));
    const interventions = store.interventions.filter((i) => i.idSignalement === idSig);
    const commentaires = store.commentaires.filter((c) => c.idSignalement === idSig);
    const confirmationsCount = store.confirmations.filter(
      (c) => c.idSignalement === idSig && c.active
    ).length;
    const hasConfirmed =
      caller?.role === 'CITOYEN' &&
      store.confirmations.some(
        (c) => c.idSignalement === idSig && c.idCitoyen === caller.id && c.active
      );
    const reponses = store.reponsesBySignalement.get(idSig) ?? [];
    const zone = store.zones.find((z) => z.id === s.idZone) ?? null;
    const service = activeAff
      ? store.services.find((sv) => sv.id === activeAff.idService) ?? null
      : null;
    const contestations =
      isOwner || isAdmin
        ? store.contestations.filter((c) => c.idSignalement === idSig)
        : [];
    const piecesJointes = store.piecesJointes
      .filter((pj) => pj.idSignalement === idSig)
      .map(({ dataUrl: _d, ...meta }) => meta);

    res.json({
      signalement: enrichSummary(s),
      historique,
      interventions,
      commentaires,
      confirmationsCount,
      hasConfirmed,
      reponses,
      zone,
      affectation: activeAff,
      service,
      contestations,
      piecesJointes,
    });
  });

  router.get('/signalements/historique', (req, res) => {
    const idSig = Number(req.query.idSignalement);
    if (!Number.isFinite(idSig) || idSig <= 0) {
      throw new ApiError(400, 'Paramètre requis : idSignalement');
    }
    const caller = resolveUser(req);
    verifyReadAccess(idSig, caller);
    res.json(store.historiques.filter((h) => h.idSignalement === idSig));
  });

  router.post('/signalements', (req, res) => {
    const caller = resolveUser(req);
    const body = req.body ?? {};
    const idOperation = body.idOperation ? String(body.idOperation) : '';
    if (!idOperation) {
      throw new ApiError(400, 'idOperation obligatoire');
    }

    // Idempotence check
    const existing = store.signalements.find((x) => x.idOperation === idOperation);
    if (existing) {
      if (existing.creeAnonymement) {
        if (!verifyTrackingCodeConstantTime(body.codeSuivi, existing.codeSuiviHash)) {
          throw new ApiError(403, 'Accès non confirmé pour ce signalement anonyme');
        }
      } else if (!caller || existing.idCitoyenLie !== caller.id) {
        throw new ApiError(403, 'Accès non autorisé à ce signalement');
      }
      res.status(201).json(enrichSummary(existing));
      return;
    }

    const reponses = (body.reponsesQuestionnaire ?? []) as ReponseQuestionnaire[];
    const prioriteSuggeree = calculateSuggestedPriority(reponses);

    const titre = String(body.titre ?? '').trim();
    const description = String(body.description ?? '').trim();
    if (!titre) throw new ApiError(400, 'Le titre est obligatoire');
    if (!description) throw new ApiError(400, 'La description est obligatoire');

    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new ApiError(400, 'Latitude hors bornes');
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new ApiError(400, 'Longitude hors bornes');
    }
    const zoneId = Number(body.idZone);
    if (!Number.isFinite(zoneId) || !store.zones.some((z) => z.id === zoneId)) {
      throw new ApiError(400, 'Zone géographique invalide ou introuvable');
    }
    const typeProbleme = body.typeProbleme as TypeProbleme;
    if (!ALL_TYPES.includes(typeProbleme)) {
      throw new ApiError(400, 'Type de problème invalide');
    }

    const anon = Boolean(body.creeAnonymement) || !caller || caller.role !== 'CITOYEN';
    const rawSuppliedCode = body.codeSuivi ? normalizeTrackingCode(String(body.codeSuivi)) : '';
    let plainTrackingCode: string | null = null;
    if (anon) {
      if (rawSuppliedCode.length >= 8) {
        plainTrackingCode = rawSuppliedCode;
      } else {
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const bytes = crypto.randomBytes(16);
        plainTrackingCode = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
      }
    }
    const now = new Date().toISOString();
    const id = store.nextIds.signalement++;
    const reference = `CT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const sig: StoredSignalement = {
      id,
      idOperation,
      reference,
      idCitoyenLie: anon ? null : caller!.id,
      idZone: zoneId,
      idSignalementOriginal: null,
      titre,
      description,
      dateCreation: now,
      dateModification: now,
      dateDecision: null,
      typeProbleme,
      prioriteSuggeree,
      priorite: null,
      statut: 'EN_ATTENTE_VALIDATION',
      latitude,
      longitude,
      adresse: body.adresse ? String(body.adresse).trim() : null,
      creeAnonymement: anon,
      idService: null,
      serviceNom: null,
      codeSuiviHash: anon && plainTrackingCode ? sha256TrackingCode(plainTrackingCode) : null,
    };

    store.signalements.push(sig);
    store.reponsesBySignalement.set(
      id,
      reponses.map((r) => ({
        codeQuestion: r.codeQuestion,
        valeurReponse: r.valeurReponse,
        dateReponse: now,
      }))
    );

    addHistory(
      id,
      anon ? null : caller!.id,
      null,
      'EN_ATTENTE_VALIDATION',
      anon ? 'Création anonyme' : 'Création citoyen'
    );

    const admin = store.users.find((u) => u.role === 'ADMINISTRATEUR' && u.actif);
    if (admin) {
      addNotification(
        admin.id,
        id,
        null,
        `Nouveau signalement : ${reference}`,
        `${titre} (${sig.typeProbleme}) — en attente de validation.`,
        'CHANGEMENT_STATUT'
      );
    }

    res.status(201).json({
      ...enrichSummary(sig),
      ...(plainTrackingCode ? { codeSuivi: plainTrackingCode } : {}),
    });
  });

  router.post('/signalements/suivi-anonyme', (req, res) => {
    const { reference, codeSuivi } = req.body ?? {};
    const refNorm = String(reference ?? '').trim().toUpperCase();
    const s = store.signalements.find((x) => x.reference.toUpperCase() === refNorm);
    if (!s || !s.creeAnonymement || !verifyTrackingCodeConstantTime(codeSuivi, s.codeSuiviHash)) {
      throw new ApiError(403, 'Référence ou code secret invalide');
    }
    res.json(enrichSummary(s));
  });

  router.post('/signalements/lier-anonyme', (req, res) => {
    const citoyen = requireRole(req, 'CITOYEN');
    const { reference, codeSuivi } = req.body ?? {};
    const refNorm = String(reference ?? '').trim().toUpperCase();
    const s = store.signalements.find((x) => x.reference.toUpperCase() === refNorm);
    if (!s || !s.creeAnonymement || !verifyTrackingCodeConstantTime(codeSuivi, s.codeSuiviHash)) {
      throw new ApiError(403, 'Référence ou code secret invalide');
    }
    if (s.idCitoyenLie != null && s.idCitoyenLie !== citoyen.id) {
      throw new ApiError(409, 'Signalement déjà rattaché à un autre citoyen');
    }
    s.idCitoyenLie = citoyen.id;
    s.dateModification = new Date().toISOString();
    res.json(enrichSummary(s));
  });

  router.post('/signalements/confirmer', (req, res) => {
    const citoyen = requireRole(req, 'CITOYEN');
    const { idSignalement, commentaire } = req.body ?? {};
    const idSig = Number(idSignalement);
    const s = store.signalements.find((x) => x.id === idSig);
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    if (!VISIBLE_PUBLIC_STATUTS.has(s.statut) || s.statut === 'RESOLU') {
      throw new ApiError(409, 'Ce signalement ne peut plus être confirmé dans son statut actuel');
    }
    if (
      store.confirmations.some(
        (c) => c.idSignalement === idSig && c.idCitoyen === citoyen.id && c.active
      )
    ) {
      throw new ApiError(409, 'Vous avez déjà confirmé ce signalement');
    }
    store.confirmations.push({
      id: store.nextIds.confirmation++,
      idSignalement: idSig,
      idCitoyen: citoyen.id,
      dateConfirmation: new Date().toISOString(),
      commentaire: commentaire ? String(commentaire).trim() : undefined,
      active: true,
    });
    res.status(201).json({ status: 'confirmed' });
  });

  router.post('/signalements/commenter', (req, res) => {
    const u = requireAuth(req);
    const { idSignalement, contenu } = req.body ?? {};
    const idSig = Number(idSignalement);
    const text = String(contenu ?? '').trim();
    if (!text) throw new ApiError(400, 'Contenu obligatoire');
    verifyReadAccess(idSig, u);
    store.commentaires.push({
      id: store.nextIds.commentaire++,
      idSignalement: idSig,
      idUtilisateur: u.id,
      auteurNom: `${u.prenom} ${u.nom}`,
      roleAuteur: u.role,
      auteurRole: u.role,
      contenu: text,
      dateCreation: new Date().toISOString(),
    });
    res.status(201).json({ status: 'commented' });
  });

  // --- CONTESTATIONS ---
  router.post('/contestations', (req, res) => {
    const citoyen = requireRole(req, 'CITOYEN');
    const { idSignalement, motif } = req.body ?? {};
    const idSig = Number(idSignalement);
    const text = String(motif ?? '').trim();
    if (!text) throw new ApiError(400, 'Motif obligatoire');
    const s = store.signalements.find((x) => x.id === idSig);
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    if (s.idCitoyenLie !== citoyen.id) {
      throw new ApiError(403, 'Seul le citoyen auteur peut contester ce signalement');
    }
    if (s.statut !== 'RESOLU') {
      throw new ApiError(409, "Une contestation n'est possible que sur un signalement RESOLU");
    }
    const c: Contestation = {
      id: store.nextIds.contestation++,
      idSignalement: idSig,
      idCitoyen: citoyen.id,
      citoyenNom: `${citoyen.prenom} ${citoyen.nom}`,
      signalementReference: s.reference,
      signalementTitre: s.titre,
      motif: text,
      dateCreation: new Date().toISOString(),
      statutContestation: 'EN_ATTENTE',
      decisionAdmin: null,
      idAdministrateurDecision: null,
      dateDecision: null,
    };
    store.contestations.push(c);
    const admin = store.users.find((u) => u.role === 'ADMINISTRATEUR' && u.actif);
    if (admin) {
      addNotification(
        admin.id,
        s.id,
        null,
        `Nouvelle contestation : ${s.reference}`,
        `Le citoyen conteste la résolution de ${s.reference} : ${c.motif}`,
        'CONTESTATION'
      );
    }
    res.status(201).json(c);
  });

  // --- ADMIN ACTIONS ---
  router.post('/admin/valider', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idSignalement, priorite, commentaire } = req.body ?? {};
    const s = store.signalements.find((x) => x.id === Number(idSignalement));
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    if (s.statut !== 'EN_ATTENTE_VALIDATION') {
      throw new ApiError(409, 'Seul un signalement EN_ATTENTE_VALIDATION peut être validé');
    }
    if (!priorite || !ALL_PRIORITES.includes(priorite)) {
      throw new ApiError(400, 'Priorité finale requise');
    }
    const ancien = s.statut;
    s.statut = 'VALIDE';
    s.priorite = priorite;
    s.dateDecision = new Date().toISOString();
    s.dateModification = s.dateDecision;
    addHistory(s.id, admin.id, ancien, 'VALIDE', commentaire ?? null);
    if (s.idCitoyenLie != null) {
      addNotification(
        s.idCitoyenLie,
        s.id,
        null,
        'Signalement validé',
        `Votre signalement ${s.reference} a été validé (priorité ${priorite}).`,
        'VALIDATION'
      );
    }
    res.json(enrichSummary(s));
  });

  router.post('/admin/rejeter', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idSignalement, motif } = req.body ?? {};
    if (!motif || !String(motif).trim()) {
      throw new ApiError(400, 'Un motif de rejet est obligatoire');
    }
    const s = store.signalements.find((x) => x.id === Number(idSignalement));
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    if (s.statut !== 'EN_ATTENTE_VALIDATION') {
      throw new ApiError(409, 'Seul un signalement EN_ATTENTE_VALIDATION peut être rejeté');
    }
    const ancien = s.statut;
    s.statut = 'REJETE';
    s.dateDecision = new Date().toISOString();
    s.dateModification = s.dateDecision;
    addHistory(s.id, admin.id, ancien, 'REJETE', String(motif).trim());
    if (s.idCitoyenLie != null) {
      addNotification(
        s.idCitoyenLie,
        s.id,
        null,
        'Signalement rejeté',
        `Votre signalement ${s.reference} a été rejeté : ${String(motif).trim()}`,
        'REJET'
      );
    }
    res.json(enrichSummary(s));
  });

  router.post('/admin/doublon', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idSignalement, idOriginal, commentaire } = req.body ?? {};
    const idSig = Number(idSignalement);
    const idOrig = Number(idOriginal);
    if (idSig === idOrig) {
      throw new ApiError(400, 'Un signalement ne peut pas être son propre doublon');
    }
    const s = store.signalements.find((x) => x.id === idSig);
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    if (s.statut !== 'EN_ATTENTE_VALIDATION') {
      throw new ApiError(409, 'Seul un signalement EN_ATTENTE_VALIDATION peut être marqué DOUBLON');
    }
    const orig = store.signalements.find((x) => x.id === idOrig);
    if (!orig) throw new ApiError(400, 'Signalement original introuvable');

    const ancien = s.statut;
    s.statut = 'DOUBLON';
    s.idSignalementOriginal = idOrig;
    s.dateDecision = new Date().toISOString();
    s.dateModification = s.dateDecision;
    addHistory(
      s.id,
      admin.id,
      ancien,
      'DOUBLON',
      commentaire && String(commentaire).trim()
        ? String(commentaire).trim()
        : `Doublon du signalement #${idOrig}`
    );
    if (s.idCitoyenLie != null) {
      addNotification(
        s.idCitoyenLie,
        s.id,
        null,
        'Signalement classé doublon',
        `Votre signalement ${s.reference} a été rattaché comme doublon du dossier #${idOrig}.`,
        'CHANGEMENT_STATUT'
      );
    }
    res.json(enrichSummary(s));
  });

  router.post('/admin/affecter', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idSignalement, idService, commentaire } = req.body ?? {};
    const sig = store.signalements.find((x) => x.id === Number(idSignalement));
    if (!sig) throw new ApiError(400, 'Signalement introuvable');
    const srv = store.services.find((x) => x.id === Number(idService));
    if (!srv) throw new ApiError(400, 'Service introuvable');
    if (!srv.actif) throw new ApiError(409, 'Service inactif');
    if (!(srv.competences ?? []).includes(sig.typeProbleme)) {
      throw new ApiError(409, `Compétence manquante pour ${sig.typeProbleme}`);
    }
    if (!(srv.zoneIds ?? []).includes(sig.idZone)) {
      throw new ApiError(409, 'Zone non couverte par ce service');
    }
    if (sig.statut !== 'VALIDE' && sig.statut !== 'AFFECTE_AU_SERVICE_COMPETENT') {
      throw new ApiError(409, `Statut incompatible avec l'affectation : ${sig.statut}`);
    }

    const now = new Date().toISOString();
    const active = activeAffectationFor(sig.id);
    if (active) {
      active.dateFin = now;
    }

    const aff: Affectation = {
      id: store.nextIds.affectation++,
      idSignalement: sig.id,
      idService: srv.id,
      serviceNom: srv.nom,
      idAdministrateur: admin.id,
      dateAffectation: now,
      dateFin: null,
      commentaire: commentaire ? String(commentaire) : null,
    };
    store.affectations.push(aff);

    const ancien = sig.statut;
    sig.statut = 'AFFECTE_AU_SERVICE_COMPETENT';
    sig.idService = srv.id;
    sig.serviceNom = srv.nom;
    sig.dateModification = now;
    addHistory(
      sig.id,
      admin.id,
      ancien,
      'AFFECTE_AU_SERVICE_COMPETENT',
      commentaire ? String(commentaire) : `Affecté à ${srv.nom}`
    );

    if (sig.idCitoyenLie != null) {
      addNotification(
        sig.idCitoyenLie,
        sig.id,
        null,
        'Signalement affecté',
        `Votre signalement ${sig.reference} a été affecté au service ${srv.nom}.`,
        'AFFECTATION'
      );
    }
    for (const agt of store.users.filter((u) => u.role === 'AGENT' && u.idService === srv.id)) {
      addNotification(
        agt.id,
        sig.id,
        null,
        `Nouveau dossier affecté : ${sig.reference}`,
        `${sig.titre} — ${sig.adresse ?? ''}`,
        'AFFECTATION'
      );
    }

    res.json(aff);
  });

  router.post('/admin/resoudre', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idSignalement, commentaire } = req.body ?? {};
    const s = store.signalements.find((x) => x.id === Number(idSignalement));
    if (!s) throw new ApiError(400, 'Signalement introuvable');
    const ints = store.interventions.filter((i) => i.idSignalement === s.id);
    const hasTerminee = ints.some((i) => i.statut === 'TERMINEE');
    const hasActive = ints.some((i) => ACTIVE_INTERVENTION_STATUTS.has(i.statut));
    if (!hasTerminee || hasActive) {
      throw new ApiError(
        409,
        'Une intervention terminée sans intervention active est requise avant résolution'
      );
    }
    const ancien = s.statut;
    const now = new Date().toISOString();
    s.statut = 'RESOLU';
    s.dateDecision = now;
    s.dateModification = now;
    addHistory(
      s.id,
      admin.id,
      ancien,
      'RESOLU',
      commentaire ? String(commentaire) : "Résolution confirmée par l'administrateur"
    );
    if (s.idCitoyenLie != null) {
      addNotification(
        s.idCitoyenLie,
        s.id,
        null,
        'Signalement résolu',
        `Votre signalement ${s.reference} a été déclaré résolu par l'administration.`,
        'RESOLUTION'
      );
    }
    res.json(enrichSummary(s));
  });

  router.get('/admin/contestations', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    res.json([...store.contestations].sort((a, b) => b.dateCreation.localeCompare(a.dateCreation)));
  });

  router.post('/admin/contestations/decision', (req, res) => {
    const admin = requireRole(req, 'ADMINISTRATEUR');
    const { idContestation, accepter, decision } = req.body ?? {};
    const c = store.contestations.find((x) => x.id === Number(idContestation));
    if (!c) throw new ApiError(400, 'Contestation introuvable');
    if (c.statutContestation !== 'EN_ATTENTE') {
      throw new ApiError(409, 'Contestation déjà traitée');
    }
    const now = new Date().toISOString();
    c.statutContestation = accepter ? 'ACCEPTEE' : 'REJETEE';
    c.decisionAdmin = decision ? String(decision).trim() : '';
    c.idAdministrateurDecision = admin.id;
    c.dateDecision = now;

    const s = store.signalements.find((x) => x.id === c.idSignalement);
    if (!s) throw new ApiError(400, 'Signalement introuvable');

    if (accepter && s.statut === 'RESOLU') {
      const aff = activeAffectationFor(s.id);
      if (aff) aff.dateFin = now;
      const ancien = s.statut;
      s.statut = 'VALIDE';
      s.dateDecision = null;
      s.dateModification = now;
      s.idService = null;
      s.serviceNom = null;
      addHistory(
        s.id,
        admin.id,
        ancien,
        'VALIDE',
        `Réouverture suite à contestation acceptée : ${c.decisionAdmin}`
      );
    }

    addNotification(
      c.idCitoyen,
      s.id,
      null,
      accepter ? 'Contestation acceptée' : 'Contestation rejetée',
      (accepter
        ? `Votre contestation sur ${s.reference} a été acceptée et le dossier est réouvert : `
        : `Votre contestation sur ${s.reference} n'a pas été retenue : `) + c.decisionAdmin,
      'CONTESTATION'
    );

    res.json(c);
  });

  router.get('/admin/stats', (req, res) => {
    requireRole(req, 'ADMINISTRATEUR');
    const all = store.signalements;

    const parType = Object.fromEntries(ALL_TYPES.map((t) => [t, 0])) as Record<
      TypeProbleme,
      number
    >;
    const parStatut = Object.fromEntries(ALL_STATUTS.map((s) => [s, 0])) as Record<
      StatutSignalement,
      number
    >;
    const parPriorite = Object.fromEntries(ALL_PRIORITES.map((p) => [p, 0])) as Record<
      Priorite,
      number
    >;

    for (const s of all) {
      parType[s.typeProbleme] = (parType[s.typeProbleme] ?? 0) + 1;
      parStatut[s.statut] = (parStatut[s.statut] ?? 0) + 1;
      const p = s.priorite ?? s.prioriteSuggeree;
      if (p) parPriorite[p] = (parPriorite[p] ?? 0) + 1;
    }

    const parService: ServiceStatsItem[] = store.services.map((srv) => {
      const srvSigs = all.filter((s) => {
        const aff = activeAffectationFor(s.id);
        return (aff?.idService ?? s.idService) === srv.id;
      });
      const affIds = new Set(
        store.affectations.filter((a) => a.idService === srv.id).map((a) => a.id)
      );
      const srvInts = store.interventions.filter((i) => affIds.has(i.idAffectation));
      return {
        idService: srv.id,
        nom: srv.nom,
        actif: srv.actif,
        totalSignalements: srvSigs.length,
        resolus: srvSigs.filter((s) => s.statut === 'RESOLU').length,
        totalInterventions: srvInts.length,
        interventionsTerminees: srvInts.filter((i) => i.statut === 'TERMINEE').length,
        interventionsEnCours: srvInts.filter((i) => i.statut === 'EN_COURS').length,
      };
    });

    const stats: GlobalStats = {
      total: all.length,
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
      parType,
      parStatut,
      parPriorite,
      parService,
    };

    res.json(stats);
  });

  // --- INTERVENTIONS & AGENT ---
  const verifyAgentAccess = (idSignalement: number, agent: StoredUser): Affectation => {
    if (agent.idService == null) {
      throw new ApiError(403, 'Agent ou service invalide');
    }
    const aff = activeAffectationFor(idSignalement);
    if (!aff) {
      throw new ApiError(409, 'Aucune affectation active sur ce signalement');
    }
    if (aff.idService !== agent.idService) {
      throw new ApiError(403, 'Un agent ne peut intervenir que sur les dossiers de son Service');
    }
    return aff;
  };

  router.get('/interventions/service', (req, res) => {
    const agt = requireRole(req, 'AGENT');
    const affIds = new Set(
      store.affectations.filter((a) => a.idService === agt.idService).map((a) => a.id)
    );
    res.json(store.interventions.filter((i) => affIds.has(i.idAffectation)));
  });

  router.get('/interventions/signalement', (req, res) => {
    const caller = requireAuth(req);
    const idSig = Number(req.query.idSignalement);
    verifyReadAccess(idSig, caller);
    res.json(store.interventions.filter((i) => i.idSignalement === idSig));
  });

  router.post('/interventions', (req, res) => {
    const agt = requireRole(req, 'AGENT');
    const { idSignalement, dateProgrammation, dureeEstimee, nomEquipe, observation } =
      req.body ?? {};
    const idSig = Number(idSignalement);
    const aff = verifyAgentAccess(idSig, agt);
    const duree = Number(dureeEstimee);
    if (!Number.isFinite(duree) || duree <= 0) {
      throw new ApiError(400, 'Durée estimée doit être > 0');
    }
    const created: Intervention = {
      id: store.nextIds.intervention++,
      idAffectation: aff.id,
      idSignalement: idSig,
      idAgentResponsable: agt.id,
      agentNom: `${agt.prenom} ${agt.nom}`,
      dateProgrammation: dateProgrammation
        ? new Date(String(dateProgrammation)).toISOString()
        : hoursFromNow(24),
      dateDebut: null,
      dateFin: null,
      dateAnnulation: null,
      motifAnnulation: null,
      dureeEstimee: duree,
      nomEquipe: nomEquipe ? String(nomEquipe).trim() : 'Équipe terrain',
      statut: 'PLANIFIEE',
      descriptionTravaux: null,
      observation: observation ? String(observation).trim() : null,
    };
    store.interventions.push(created);

    const sig = store.signalements.find((s) => s.id === idSig)!;
    syncSignalementStatusFromInterventions(sig, agt.id, 'Intervention programmée');
    if (sig.idCitoyenLie != null) {
      addNotification(
        sig.idCitoyenLie,
        sig.id,
        created.id,
        'Intervention programmée',
        `Une intervention (${created.nomEquipe}) est planifiée sur ${sig.reference}.`,
        'PROGRAMMATION'
      );
    }
    res.status(201).json(created);
  });

  router.post('/interventions/action', (req, res) => {
    const agt = requireRole(req, 'AGENT');
    const {
      idSignalement,
      idIntervention,
      action,
      nouvelleDate,
      motif,
      travauxPartiels,
      descriptionTravaux,
      observation,
    } = req.body ?? {};
    const idSig = Number(idSignalement);
    const idInt = Number(idIntervention);
    verifyAgentAccess(idSig, agt);

    const interv = store.interventions.find(
      (i) => i.id === idInt && i.idSignalement === idSig
    );
    if (!interv) throw new ApiError(400, 'Intervention introuvable');
    const sig = store.signalements.find((s) => s.id === idSig)!;
    const now = new Date().toISOString();

    switch (action) {
      case 'DEMARRER': {
        if (interv.statut !== 'PLANIFIEE' && interv.statut !== 'REPORTEE') {
          throw new ApiError(
            409,
            'Seule une intervention PLANIFIEE ou REPORTEE peut être démarrée'
          );
        }
        interv.statut = 'EN_COURS';
        interv.dateDebut = now;
        syncSignalementStatusFromInterventions(sig, agt.id, 'Intervention démarrée');
        if (sig.idCitoyenLie != null) {
          addNotification(
            sig.idCitoyenLie,
            sig.id,
            interv.id,
            'Intervention en cours',
            `Les travaux ont démarré sur votre signalement ${sig.reference}.`,
            'CHANGEMENT_STATUT'
          );
        }
        break;
      }
      case 'REPORTER': {
        if (interv.statut !== 'PLANIFIEE' && interv.statut !== 'REPORTEE') {
          throw new ApiError(
            409,
            'Seule une intervention PLANIFIEE ou REPORTEE peut être reportée'
          );
        }
        if (motif && String(motif).trim()) {
          interv.observation = String(motif).trim();
        }
        if (nouvelleDate) {
          interv.dateProgrammation = new Date(String(nouvelleDate)).toISOString();
        }
        interv.statut = 'REPORTEE';
        syncSignalementStatusFromInterventions(sig, agt.id, 'Intervention reportée');
        if (sig.idCitoyenLie != null) {
          addNotification(
            sig.idCitoyenLie,
            sig.id,
            interv.id,
            'Intervention reportée',
            `L'intervention sur ${sig.reference} a été reportée${motif ? ` : ${motif}` : '.'}`,
            'CHANGEMENT_STATUT'
          );
        }
        break;
      }
      case 'ANNULER': {
        if (interv.statut === 'TERMINEE' || interv.statut === 'ANNULEE') {
          throw new ApiError(409, 'Intervention déjà terminée ou annulée');
        }
        if (!motif || !String(motif).trim()) {
          throw new ApiError(400, "Motif d'annulation obligatoire");
        }
        if (travauxPartiels != null) {
          interv.descriptionTravaux = String(travauxPartiels).trim();
        }
        if (interv.dateDebut != null && (!interv.descriptionTravaux || !interv.descriptionTravaux.trim())) {
          throw new ApiError(
            409,
            "Consigner les travaux partiels avant annulation d'une intervention démarrée"
          );
        }
        interv.statut = 'ANNULEE';
        interv.dateAnnulation = now;
        interv.motifAnnulation = String(motif).trim();
        syncSignalementStatusFromInterventions(sig, agt.id, 'Intervention annulée');
        if (sig.idCitoyenLie != null) {
          addNotification(
            sig.idCitoyenLie,
            sig.id,
            interv.id,
            'Intervention annulée',
            `L'intervention sur ${sig.reference} a été annulée : ${interv.motifAnnulation}`,
            'CHANGEMENT_STATUT'
          );
        }
        break;
      }
      case 'TERMINER': {
        if (interv.statut !== 'EN_COURS') {
          throw new ApiError(409, 'Seule une intervention EN_COURS peut être terminée');
        }
        if (!descriptionTravaux || !String(descriptionTravaux).trim()) {
          throw new ApiError(
            409,
            'La description des travaux est obligatoire avant de terminer'
          );
        }
        interv.descriptionTravaux = String(descriptionTravaux).trim();
        if (observation != null) interv.observation = String(observation).trim();
        interv.statut = 'TERMINEE';
        interv.dateFin = now;
        // Terminer une intervention ne passe JAMAIS automatiquement le Signalement à RESOLU
        syncSignalementStatusFromInterventions(
          sig,
          agt.id,
          'Intervention terminée — en attente de décision de résolution'
        );
        if (sig.idCitoyenLie != null) {
          addNotification(
            sig.idCitoyenLie,
            sig.id,
            interv.id,
            'Intervention terminée',
            `Les travaux sur ${sig.reference} sont terminés. En attente de validation finale par l'administrateur.`,
            'CHANGEMENT_STATUT'
          );
        }
        const admin = store.users.find((u) => u.role === 'ADMINISTRATEUR' && u.actif);
        if (admin) {
          addNotification(
            admin.id,
            sig.id,
            interv.id,
            `Intervention terminée : ${sig.reference}`,
            `Une intervention est terminée sur ${sig.reference} et attend la décision de résolution.`,
            'CHANGEMENT_STATUT'
          );
        }
        break;
      }
      default:
        throw new ApiError(400, 'Action intervention inconnue');
    }

    res.json({ status: 'ok' });
  });

  router.get('/agent/stats', (req, res) => {
    const agt = requireRole(req, 'AGENT');
    const srv = store.services.find((s) => s.id === agt.idService) ?? null;
    const reports = store.signalements.filter(
      (s) => activeAffectationFor(s.id)?.idService === agt.idService
    );
    const affIds = new Set(
      store.affectations.filter((a) => a.idService === agt.idService).map((a) => a.id)
    );
    const ints = store.interventions.filter((i) => affIds.has(i.idAffectation));
    const stats: AgentStats = {
      service: srv,
      totalSignalements: reports.length,
      totalInterventions: ints.length,
      interventionsEnCours: ints.filter((i) => i.statut === 'EN_COURS').length,
      interventionsPlanifiees: ints.filter(
        (i) => i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE'
      ).length,
      interventionsTerminees: ints.filter((i) => i.statut === 'TERMINEE').length,
      interventionsAnnulees: ints.filter((i) => i.statut === 'ANNULEE').length,
    };
    res.json(stats);
  });

  // --- NOTIFICATIONS ---
  router.get('/notifications', (req, res) => {
    const u = requireAuth(req);
    res.json(store.notifications.filter((n) => n.idUtilisateur === u.id));
  });

  router.post('/notifications/lire', (req, res) => {
    const u = requireAuth(req);
    const idNotif = Number(req.body?.idNotification);
    const n = store.notifications.find((x) => x.id === idNotif && x.idUtilisateur === u.id);
    if (n && !n.dateLecture) {
      n.dateLecture = new Date().toISOString();
    }
    res.json({ status: 'read' });
  });

  router.post('/notifications/lire-tous', (req, res) => {
    const u = requireAuth(req);
    const now = new Date().toISOString();
    let updated = 0;
    for (const n of store.notifications) {
      if (n.idUtilisateur === u.id && !n.dateLecture) {
        n.dateLecture = now;
        updated++;
      }
    }
    res.json({ status: 'all_read', updated });
  });

  // --- PIECES JOINTES ---
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

  const detectImageMimeFromBytes = (buf: Buffer): string | null => {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return 'image/jpeg';
    }
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return 'image/png';
    }
    if (buf.length >= 6 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return 'image/gif';
    }
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    ) {
      return 'image/webp';
    }
    return null;
  };

  const sanitizeAttachmentName = (rawName: unknown, ext: string): string => {
    const base = String(rawName ?? '')
      .split(/[/\\]/)
      .pop() || `photo${ext}`;
    const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    return cleaned || `photo${ext}`;
  };

  router.post('/pieces-jointes/upload', (req, res) => {
    const caller = resolveUser(req);
    const {
      idSignalement,
      idIntervention,
      categoriePieceJointe,
      nomFichier,
      contentType,
      base64Data,
      description,
      codeSuivi,
    } = req.body ?? {};
    const idSig = Number(idSignalement);
    const idInt =
      idIntervention != null && String(idIntervention).trim() !== ''
        ? Number(idIntervention)
        : null;
    const cat: CategoriePieceJointe =
      categoriePieceJointe || (idInt != null ? 'APRES_INTERVENTION' : 'AVANT_INTERVENTION');

    const s = store.signalements.find((x) => x.id === idSig);
    if (!s) throw new ApiError(400, 'Signalement introuvable');

    if (idInt != null || cat === 'APRES_INTERVENTION') {
      if (!caller || caller.role !== 'AGENT') {
        throw new ApiError(403, "Seul un agent assigné peut joindre une photo d'intervention");
      }
      const aff = activeAffectationFor(idSig);
      if (!aff || aff.idService !== caller.idService) {
        throw new ApiError(403, "Ce signalement n'est pas affecté à votre service");
      }
      if (
        idInt == null ||
        !store.interventions.some((i) => i.id === idInt && i.idSignalement === idSig)
      ) {
        throw new ApiError(400, 'Intervention invalide pour ce signalement');
      }
    } else {
      const isAdmin = caller?.role === 'ADMINISTRATEUR';
      const isOwner = caller != null && s.idCitoyenLie === caller.id;
      const isAnonCreator =
        s.creeAnonymement && verifyTrackingCodeConstantTime(codeSuivi, s.codeSuiviHash);
      if (!isAdmin && !isOwner && !isAnonCreator) {
        throw new ApiError(403, 'Ajout de pièce jointe non autorisé sur ce signalement');
      }
    }

    let rawB64 = String(base64Data ?? '').trim();
    if (!rawB64) {
      throw new ApiError(400, 'Contenu fichier manquant');
    }
    let declaredMime = contentType ? String(contentType).trim().toLowerCase() : '';
    if (rawB64.startsWith('data:')) {
      const comma = rawB64.indexOf(',');
      if (comma < 0) throw new ApiError(400, 'Format data URL invalide');
      const header = rawB64.slice(5, comma);
      const semi = header.indexOf(';');
      if (semi >= 0) declaredMime = header.slice(0, semi).trim().toLowerCase();
      rawB64 = rawB64.slice(comma + 1);
    }

    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0) {
      throw new ApiError(400, 'Fichier image vide ou encodage invalide');
    }
    if (buf.length > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Image trop volumineuse (max 5 Mo)');
    }
    const detectedMime = detectImageMimeFromBytes(buf);
    if (!detectedMime) {
      throw new ApiError(400, 'Format image non supporté (JPEG, PNG, WebP, GIF uniquement)');
    }
    if (declaredMime && declaredMime !== 'image/jpg' && !ALLOWED_IMAGE_MIME.has(declaredMime)) {
      throw new ApiError(400, 'Type MIME non autorisé');
    }

    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const safeName = sanitizeAttachmentName(nomFichier, extMap[detectedMime] || '.jpg');
    const dataUrl = `data:${detectedMime};base64,${buf.toString('base64')}`;

    const pj: StoredPieceJointe = {
      id: store.nextIds.pieceJointe++,
      idSignalement: idSig,
      idIntervention: idInt,
      idAuteur: caller?.id ?? null,
      nomFichier: safeName,
      typeFichier: 'IMAGE',
      dateAjout: new Date().toISOString(),
      description: description ? String(description).trim() : null,
      categoriePieceJointe: cat,
      dataUrl,
    };
    store.piecesJointes.push(pj);

    const { dataUrl: _omit, ...meta } = pj;
    res.status(201).json(meta);
  });

  router.get('/pieces-jointes/list', (req, res) => {
    const idSig = Number(req.query.idSignalement);
    const caller = resolveUser(req);
    verifyReadAccess(idSig, caller);
    res.json(
      store.piecesJointes
        .filter((pj) => pj.idSignalement === idSig)
        .map(({ dataUrl: _d, ...meta }) => meta)
    );
  });

  router.get('/pieces-jointes/content', (req, res) => {
    const idPj = Number(req.query.idPieceJointe);
    const caller = resolveUser(req);
    const pj = store.piecesJointes.find((p) => p.id === idPj);
    if (!pj) throw new ApiError(400, 'Pièce jointe introuvable');
    verifyReadAccess(pj.idSignalement, caller);
    res.json({ id: pj.id, nomFichier: pj.nomFichier, dataUrl: pj.dataUrl });
  });

  // --- GEOAPIFY / GEOLOCATION ---
  function resolveGeoapifyApiKey(): string {
    const direct = process.env.GEOAPIFY_API_KEY?.trim();
    if (direct) return direct;
    for (const filename of ['.env.local', '.env']) {
      try {
        const envPath = path.resolve(process.cwd(), filename);
        if (!fs.existsSync(envPath)) continue;
        const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || line.startsWith('#')) continue;
          const idx = line.indexOf('=');
          if (idx <= 0) continue;
          if (line.slice(0, idx).trim() === 'GEOAPIFY_API_KEY') {
            const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
            if (val) {
              process.env.GEOAPIFY_API_KEY = val;
              return val;
            }
          }
        }
      } catch {
        // Ignore unreadable env files
      }
    }
    return '';
  }

  async function handleGeoapifyLookup(url: string) {
    const apiKey = resolveGeoapifyApiKey();
    if (!apiKey) {
      return {
        available: false,
        fallbackUsed: true,
        status: 'NOT_CONFIGURED',
        message: 'Service de géocodage non configuré — saisie manuelle active.',
        suggestions: [],
      };
    }
    try {
      const upstream = await fetch(`${url}&apiKey=${encodeURIComponent(apiKey)}`, {
        headers: { Accept: 'application/json' },
      });
      if (!upstream.ok) {
        return {
          available: false,
          fallbackUsed: true,
          status: upstream.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR',
          message: 'Service de géocodage temporairement indisponible — saisie manuelle active.',
          suggestions: [],
        };
      }
      const data = (await upstream.json()) as { results?: Array<Record<string, unknown>> };
      const results = Array.isArray(data.results) ? data.results : [];
      const suggestions = results
        .map((r) => {
          const lat = Number(r.lat);
          const lon = Number(r.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
          const matchedZone = findZoneForCoords(lat, lon);
          const formatted =
            (typeof r.formatted === 'string' && r.formatted) ||
            (typeof r.address_line1 === 'string' && r.address_line1) ||
            `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
          return {
            formatted,
            addressLine1: typeof r.address_line1 === 'string' ? r.address_line1 : null,
            street: typeof r.street === 'string' ? r.street : null,
            city: typeof r.city === 'string' ? r.city : null,
            postcode: typeof r.postcode === 'string' ? r.postcode : null,
            country: typeof r.country === 'string' ? r.country : null,
            latitude: lat,
            longitude: lon,
            confidence: null,
            suggestedZoneId: matchedZone?.id ?? null,
            suggestedZoneName: matchedZone?.nom ?? null,
          };
        })
        .filter(Boolean);
      return {
        available: true,
        fallbackUsed: false,
        status: 'OK',
        message: '',
        suggestions,
      };
    } catch {
      return {
        available: false,
        fallbackUsed: true,
        status: 'NETWORK_ERROR',
        message: 'Géocodage indisponible — saisie manuelle active.',
        suggestions: [],
      };
    }
  }

  router.get('/geo/autocomplete', async (req, res, next) => {
    try {
      const text = String(req.query.text ?? '').trim();
      if (text.length < 2) {
        res.json({ available: true, fallbackUsed: false, status: 'OK', message: '', suggestions: [] });
        return;
      }
      const limit = Math.max(1, Math.min(10, Number(req.query.limit) || 5));
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      let url = `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(text)}&lang=fr&limit=${limit}&format=json`;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        url += `&bias=proximity:${lng},${lat}`;
      }
      res.json(await handleGeoapifyLookup(url));
    } catch (err) {
      next(err);
    }
  });

  router.get('/geo/geocode', async (req, res, next) => {
    try {
      const text = String(req.query.text ?? '').trim();
      if (text.length < 2) {
        res.json({ available: true, fallbackUsed: false, status: 'OK', message: '', suggestions: [] });
        return;
      }
      const limit = Math.max(1, Math.min(10, Number(req.query.limit) || 5));
      const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(text)}&lang=fr&limit=${limit}&format=json`;
      res.json(await handleGeoapifyLookup(url));
    } catch (err) {
      next(err);
    }
  });

  router.get('/geo/reverse', async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new ApiError(400, 'Paramètres lat et lng requis');
      }
      if (!resolveGeoapifyApiKey()) {
        const matchedZone = findZoneForCoords(lat, lng);
        res.json({
          available: false,
          fallbackUsed: true,
          status: 'NOT_CONFIGURED',
          message: 'Service de géocodage non configuré — saisie manuelle active.',
          suggestions: matchedZone
            ? [
                {
                  formatted: `${matchedZone.nom} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                  latitude: lat,
                  longitude: lng,
                  suggestedZoneId: matchedZone.id,
                  suggestedZoneName: matchedZone.nom,
                },
              ]
            : [],
        });
        return;
      }
      const url = `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&lang=fr&format=json`;
      res.json(await handleGeoapifyLookup(url));
    } catch (err) {
      next(err);
    }
  });

  // Error handler
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Erreur interne serveur';
    res.status(500).json({ error: msg });
  });

  return router;
}
