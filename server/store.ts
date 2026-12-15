import crypto from 'node:crypto';
import type {
  Affectation,
  Commentaire,
  Confirmation,
  Contestation,
  HistoriqueStatut,
  Intervention,
  Notification,
  PieceJointe,
  ReponseQuestionnaire,
  Service,
  SignalementSummary,
  UserRole,
  Utilisateur,
  ZoneGeographique,
} from '../src/types.ts';

export interface StoredUser extends Utilisateur {
  passwordHash: string;
}

export interface StoredSignalement {
  id: number;
  idOperation: string;
  reference: string;
  idCitoyenLie: number | null;
  idZone: number;
  idSignalementOriginal: number | null;
  codeSuiviHash: string | null;
  titre: string;
  description: string;
  dateCreation: string;
  dateModification: string;
  dateDecision: string | null;
  typeProbleme: SignalementSummary['typeProbleme'];
  prioriteSuggeree: SignalementSummary['prioriteSuggeree'];
  priorite: SignalementSummary['priorite'];
  statut: SignalementSummary['statut'];
  latitude: number;
  longitude: number;
  adresse?: string;
  creeAnonymement: boolean;
}

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`civitrack_pw:${password}`).digest('hex');
}

export function normalizeTrackingCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z2-7]/g, '');
}

export function hashTrackingCode(code: string): string {
  const normalized = normalizeTrackingCode(code);
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function verifyTrackingCode(code: string, expectedHash: string | null): boolean {
  if (!expectedHash) return false;
  const computed = hashTrackingCode(code);
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class CiviTrackStore {
  nextIds = {
    utilisateur: 10,
    service: 10,
    zone: 20,
    signalement: 10,
    historique: 30,
    commentaire: 10,
    confirmation: 10,
    contestation: 10,
    affectation: 10,
    intervention: 10,
    pieceJointe: 10,
    notification: 10,
  };

  users = new Map<number, StoredUser>();
  sessions = new Map<string, number>(); // token -> userId
  services = new Map<number, Service>();
  zones = new Map<number, ZoneGeographique>();
  signalements = new Map<number, StoredSignalement>();
  signalementByOperation = new Map<string, number>();
  signalementByReference = new Map<string, number>();
  reponses = new Map<number, ReponseQuestionnaire[]>(); // signalementId -> list
  historiques: HistoriqueStatut[] = [];
  commentaires: Commentaire[] = [];
  confirmations: Confirmation[] = [];
  contestations: Contestation[] = [];
  affectations: Affectation[] = [];
  interventions: Intervention[] = [];
  piecesJointes: PieceJointe[] = [];
  notifications: Notification[] = [];

  constructor() {
    this.seed();
  }

  private seed() {
    const now = new Date('2026-12-10T09:00:00Z');
    const iso = (hoursAgo: number) =>
      new Date(now.getTime() - hoursAgo * 3600 * 1000).toISOString();

    // 1. Zones géographiques (hiérarchie Tunis)
    const zones: ZoneGeographique[] = [
      {
        id: 1,
        idZoneParent: null,
        nom: 'Gouvernorat de Tunis',
        typeZone: 'GOUVERNORAT',
        codePostal: '1000',
        description: 'Gouvernorat principal de la capitale',
        bounds: { minLat: 36.73, maxLat: 36.90, minLng: 10.05, maxLng: 10.35 },
        center: { lat: 36.8065, lng: 10.1815 },
      },
      {
        id: 2,
        idZoneParent: 1,
        nom: 'Municipalité de Tunis',
        typeZone: 'MUNICIPALITE',
        codePostal: '1001',
        description: 'Arrondissement municipal central',
        bounds: { minLat: 36.77, maxLat: 36.84, minLng: 10.13, maxLng: 10.23 },
        center: { lat: 36.8002, lng: 10.1862 },
      },
      {
        id: 3,
        idZoneParent: 2,
        nom: 'Centre-Ville / Lafayette',
        typeZone: 'QUARTIER',
        codePostal: '1002',
        description: 'Avenue Habib Bourguiba, Lafayette et Belvédère',
        bounds: { minLat: 36.795, maxLat: 36.825, minLng: 10.165, maxLng: 10.195 },
        center: { lat: 36.809, lng: 10.1805 },
      },
      {
        id: 4,
        idZoneParent: 2,
        nom: 'Médina & Bab Bhar',
        typeZone: 'QUARTIER',
        codePostal: '1006',
        description: 'Secteur historique de la Médina et Bab Bhar',
        bounds: { minLat: 36.790, maxLat: 36.805, minLng: 10.155, maxLng: 10.178 },
        center: { lat: 36.7985, lng: 10.1705 },
      },
      {
        id: 5,
        idZoneParent: 1,
        nom: 'Municipalité de La Marsa',
        typeZone: 'MUNICIPALITE',
        codePostal: '2070',
        description: 'Zone côtière nord-est',
        bounds: { minLat: 36.84, maxLat: 36.90, minLng: 10.28, maxLng: 10.35 },
        center: { lat: 36.878, lng: 10.324 },
      },
      {
        id: 6,
        idZoneParent: 2,
        nom: 'El Menzah & Mutuelleville',
        typeZone: 'QUARTIER',
        codePostal: '1082',
        description: 'Quartier universitaire et résidentiel nord',
        bounds: { minLat: 36.820, maxLat: 36.855, minLng: 10.155, maxLng: 10.200 },
        center: { lat: 36.835, lng: 10.176 },
      },
    ];
    for (const z of zones) this.zones.set(z.id, z);

    // 2. Services municipaux
    const services: Service[] = [
      {
        id: 1,
        nom: 'Direction de la Voirie et Chaussées',
        description: 'Réparation des chaussées, nids de poule, fissures et revêtement routier.',
        email: 'voirie@tunis.civitrack.tn',
        telephone: '+216 71 100 201',
        actif: true,
        competences: ['NID_DE_POULE', 'FISSURE_CHAUSSEE', 'DEGRADATION_CHAUSSEE'],
        zoneIds: [1, 2, 3, 4, 5, 6],
      },
      {
        id: 2,
        nom: 'Service Aménagement des Trottoirs',
        description: 'Réfection des trottoirs, bordures et accessibilité piétonne.',
        email: 'trottoirs@tunis.civitrack.tn',
        telephone: '+216 71 100 202',
        actif: true,
        competences: ['TROTTOIR_ENDOMMAGE', 'DEGRADATION_CHAUSSEE'],
        zoneIds: [2, 3, 4, 6],
      },
      {
        id: 3,
        nom: 'Police Municipale & Régulation',
        description: 'Libération des trottoirs occupés et contrôle du stationnement obstructif.',
        email: 'police.municipale@tunis.civitrack.tn',
        telephone: '+216 71 100 203',
        actif: true,
        competences: ['OCCUPATION_ILLICITE_TROTTOIR', 'STATIONNEMENT_OBSTRUCTIF'],
        zoneIds: [1, 2, 3, 4, 5, 6],
      },
    ];
    for (const s of services) this.services.set(s.id, s);

    // 3. Utilisateurs (Citoyens, Agents, 1 Administrateur central)
    const users: StoredUser[] = [
      {
        id: 1,
        nom: 'Ben Ali',
        prenom: 'Amira',
        email: 'citoyen@civitrack.tn',
        telephone: '+216 55 210 100',
        dateCreation: iso(720),
        actif: true,
        role: 'CITOYEN',
        adresse: '14 Rue de Palestine, Lafayette',
        points: 145,
        rayonNotification: 2.5,
        notificationsInApp: true,
        notificationsEmail: true,
        notificationsSMS: false,
        passwordHash: hashPassword('citoyen123'),
      },
      {
        id: 2,
        nom: 'Trabelsi',
        prenom: 'Youssef',
        email: 'youssef.trabelsi@civitrack.tn',
        telephone: '+216 52 840 220',
        dateCreation: iso(600),
        actif: true,
        role: 'CITOYEN',
        adresse: '8 Avenue Jugurtha, Mutuelleville',
        points: 60,
        rayonNotification: 1.5,
        notificationsInApp: true,
        notificationsEmail: false,
        notificationsSMS: false,
        passwordHash: hashPassword('citoyen123'),
      },
      {
        id: 3,
        nom: 'Gharbi',
        prenom: 'Karim',
        email: 'agent.voirie@civitrack.tn',
        telephone: '+216 71 100 301',
        dateCreation: iso(1200),
        actif: true,
        role: 'AGENT',
        matricule: 'AGT-VOI-042',
        fonction: 'Chef d’équipe Voirie',
        dateRecrutement: '2022-03-15',
        idService: 1,
        passwordHash: hashPassword('agent123'),
      },
      {
        id: 4,
        nom: 'Mansouri',
        prenom: 'Salma',
        email: 'agent.police@civitrack.tn',
        telephone: '+216 71 100 305',
        dateCreation: iso(1000),
        actif: true,
        role: 'AGENT',
        matricule: 'AGT-POL-018',
        fonction: 'Inspectrice Régulation Urbaine',
        dateRecrutement: '2023-01-10',
        idService: 3,
        passwordHash: hashPassword('agent123'),
      },
      {
        id: 5,
        nom: 'Khelifi',
        prenom: 'Mehdi',
        email: 'admin@civitrack.tn',
        telephone: '+216 71 100 001',
        dateCreation: iso(1500),
        actif: true,
        role: 'ADMINISTRATEUR',
        matricule: 'ADM-CENTRAL-001',
        fonction: 'Administrateur Central CiviTrack',
        dateRecrutement: '2021-09-01',
        idService: null,
        passwordHash: hashPassword('admin123'),
      },
    ];
    for (const u of users) this.users.set(u.id, u);

    // 4. Signalements initiaux (couvrant tout le cycle de vie)
    const seededSignalements: StoredSignalement[] = [
      {
        id: 1,
        idOperation: '11111111-1111-4111-8111-111111111101',
        reference: 'CT-2026-0001',
        idCitoyenLie: 1,
        idZone: 3,
        idSignalementOriginal: null,
        codeSuiviHash: null,
        titre: 'Nid de poule profond Avenue de la Liberté',
        description:
          'Affaissement important de la chaussée face au numéro 42, dangereux pour les deux-roues et provocant des freinages brusques.',
        dateCreation: iso(96),
        dateModification: iso(8),
        dateDecision: iso(72),
        typeProbleme: 'NID_DE_POULE',
        prioriteSuggeree: 'ELEVEE',
        priorite: 'ELEVEE',
        statut: 'EN_COURS_INTERVENTION',
        latitude: 36.8112,
        longitude: 10.1792,
        adresse: '42 Avenue de la Liberté, Lafayette',
        creeAnonymement: false,
      },
      {
        id: 2,
        idOperation: '11111111-1111-4111-8111-111111111102',
        reference: 'CT-2026-0002',
        idCitoyenLie: 2,
        idZone: 4,
        idSignalementOriginal: null,
        codeSuiviHash: null,
        titre: 'Trottoir effondré près de Bab Bhar',
        description:
          'Dalles descellées sur 4 mètres devant l’arrêt de bus, obligeant les piétons et poussettes à descendre sur la route.',
        dateCreation: iso(64),
        dateModification: iso(18),
        dateDecision: iso(48),
        typeProbleme: 'TROTTOIR_ENDOMMAGE',
        prioriteSuggeree: 'ELEVEE',
        priorite: 'CRITIQUE',
        statut: 'INTERVENTION_PROGRAMMEE',
        latitude: 36.7991,
        longitude: 10.1752,
        adresse: 'Place de la Victoire, Bab Bhar',
        creeAnonymement: false,
      },
      {
        id: 3,
        idOperation: '11111111-1111-4111-8111-111111111103',
        reference: 'CT-2026-0003',
        idCitoyenLie: null,
        idZone: 3,
        idSignalementOriginal: null,
        codeSuiviHash: hashTrackingCode('CIVI7TRACK9ANON3XYZ2'),
        titre: 'Occupation illicite du trottoir par terrasse non autorisée',
        description:
          'Installation de tables et barrières métalliques bloquant entièrement le passage piéton sur Rue du Maroc.',
        dateCreation: iso(48),
        dateModification: iso(24),
        dateDecision: iso(30),
        typeProbleme: 'OCCUPATION_ILLICITE_TROTTOIR',
        prioriteSuggeree: 'MOYENNE',
        priorite: 'ELEVEE',
        statut: 'AFFECTE_AU_SERVICE_COMPETENT',
        latitude: 36.8054,
        longitude: 10.1835,
        adresse: '18 Rue du Maroc, Centre-Ville',
        creeAnonymement: true,
      },
      {
        id: 4,
        idOperation: '11111111-1111-4111-8111-111111111104',
        reference: 'CT-2026-0004',
        idCitoyenLie: 1,
        idZone: 6,
        idSignalementOriginal: null,
        codeSuiviHash: null,
        titre: 'Fissure longitudinale devant le lycée El Menzah',
        description:
          'Fissure de plus de 6 mètres le long du passage piéton, risque d’infiltration d’eau.',
        dateCreation: iso(180),
        dateModification: iso(12),
        dateDecision: iso(140),
        typeProbleme: 'FISSURE_CHAUSSEE',
        prioriteSuggeree: 'MOYENNE',
        priorite: 'MOYENNE',
        statut: 'RESOLU',
        latitude: 36.8355,
        longitude: 10.1765,
        adresse: 'Avenue Jugurtha, Mutuelleville',
        creeAnonymement: false,
      },
      {
        id: 5,
        idOperation: '11111111-1111-4111-8111-111111111105',
        reference: 'CT-2026-0005',
        idCitoyenLie: 1,
        idZone: 5,
        idSignalementOriginal: null,
        codeSuiviHash: null,
        titre: 'Dégradation sévère de chaussée à La Marsa Corniche',
        description:
          'Bitume arraché sur toute la largeur de la voie droite suite aux intempéries.',
        dateCreation: iso(36),
        dateModification: iso(5),
        dateDecision: iso(20),
        typeProbleme: 'DEGRADATION_CHAUSSEE',
        prioriteSuggeree: 'CRITIQUE',
        priorite: 'CRITIQUE',
        statut: 'AFFECTE_AU_SERVICE_COMPETENT',
        latitude: 36.8785,
        longitude: 10.326,
        adresse: 'Boulevard de la Corniche, La Marsa',
        creeAnonymement: false,
      },
      {
        id: 6,
        idOperation: '11111111-1111-4111-8111-111111111106',
        reference: 'CT-2026-0006',
        idCitoyenLie: 2,
        idZone: 3,
        idSignalementOriginal: null,
        codeSuiviHash: null,
        titre: 'Stationnement obstructif récurrent devant accès pompiers',
        description:
          'Véhicules utilitaires garés en double file bloquant la sortie de secours et le trottoir.',
        dateCreation: iso(10),
        dateModification: iso(10),
        dateDecision: null,
        typeProbleme: 'STATIONNEMENT_OBSTRUCTIF',
        prioriteSuggeree: 'ELEVEE',
        priorite: null,
        statut: 'EN_ATTENTE_VALIDATION',
        latitude: 36.8031,
        longitude: 10.1782,
        adresse: 'Rue de Marseille, Tunis',
        creeAnonymement: false,
      },
      {
        id: 7,
        idOperation: '11111111-1111-4111-8111-111111111107',
        reference: 'CT-2026-0007',
        idCitoyenLie: null,
        idZone: 6,
        idSignalementOriginal: null,
        codeSuiviHash: hashTrackingCode('ANON5TEST8CODE2VALID'),
        titre: 'Nid de poule au carrefour El Menzah 1',
        description: 'Trou profond sur la voie de droite à l’entrée du rond-point.',
        dateCreation: iso(4),
        dateModification: iso(4),
        dateDecision: null,
        typeProbleme: 'NID_DE_POULE',
        prioriteSuggeree: 'MOYENNE',
        priorite: null,
        statut: 'EN_ATTENTE_VALIDATION',
        latitude: 36.842,
        longitude: 10.171,
        adresse: 'Rond-point El Menzah 1',
        creeAnonymement: true,
      },
    ];

    for (const s of seededSignalements) {
      this.signalements.set(s.id, s);
      this.signalementByOperation.set(s.idOperation, s.id);
      this.signalementByReference.set(s.reference, s.id);
      this.reponses.set(s.id, [
        { codeQuestion: 'Q_CIRCULATION', valeurReponse: 'RALENTISSEMENT', dateReponse: s.dateCreation },
        { codeQuestion: 'Q_DANGER_IMMEDIAT', valeurReponse: 'MODERE', dateReponse: s.dateCreation },
        { codeQuestion: 'Q_PROXIMITE_ETABLISSEMENT', valeurReponse: 'AXE_PASSANT', dateReponse: s.dateCreation },
        { codeQuestion: 'Q_ETENDUE', valeurReponse: 'MOYENNE', dateReponse: s.dateCreation },
      ]);
    }

    // 5. Historiques initiaux
    this.historiques.push(
      {
        id: 1,
        idSignalement: 1,
        idUtilisateur: 1,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(96),
        commentaire: 'Création du signalement par le citoyen',
      },
      {
        id: 2,
        idSignalement: 1,
        idUtilisateur: 5,
        ancienStatut: 'EN_ATTENTE_VALIDATION',
        nouveauStatut: 'VALIDE',
        dateModification: iso(72),
        commentaire: 'Validé avec priorité Élevée',
      },
      {
        id: 3,
        idSignalement: 1,
        idUtilisateur: 5,
        ancienStatut: 'VALIDE',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(68),
        commentaire: 'Affecté à la Direction de la Voirie et Chaussées',
      },
      {
        id: 4,
        idSignalement: 1,
        idUtilisateur: 3,
        ancienStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        nouveauStatut: 'INTERVENTION_PROGRAMMEE',
        dateModification: iso(24),
        commentaire: 'Intervention programmée pour l’équipe Alpha-Voirie',
      },
      {
        id: 5,
        idSignalement: 1,
        idUtilisateur: 3,
        ancienStatut: 'INTERVENTION_PROGRAMMEE',
        nouveauStatut: 'EN_COURS_INTERVENTION',
        dateModification: iso(8),
        commentaire: 'Démarrage des travaux sur site',
      },
      {
        id: 6,
        idSignalement: 2,
        idUtilisateur: 2,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(64),
      },
      {
        id: 7,
        idSignalement: 2,
        idUtilisateur: 5,
        ancienStatut: 'EN_ATTENTE_VALIDATION',
        nouveauStatut: 'VALIDE',
        dateModification: iso(48),
        commentaire: 'Priorité relevée à Critique (zone piétonne dense)',
      },
      {
        id: 8,
        idSignalement: 2,
        idUtilisateur: 5,
        ancienStatut: 'VALIDE',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(46),
      },
      {
        id: 9,
        idSignalement: 2,
        idUtilisateur: 3,
        ancienStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        nouveauStatut: 'INTERVENTION_PROGRAMMEE',
        dateModification: iso(18),
      },
      {
        id: 10,
        idSignalement: 3,
        idUtilisateur: null,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(48),
        commentaire: 'Signalement anonyme',
      },
      {
        id: 11,
        idSignalement: 3,
        idUtilisateur: 5,
        ancienStatut: 'EN_ATTENTE_VALIDATION',
        nouveauStatut: 'VALIDE',
        dateModification: iso(30),
      },
      {
        id: 12,
        idSignalement: 3,
        idUtilisateur: 5,
        ancienStatut: 'VALIDE',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(24),
      },
      {
        id: 13,
        idSignalement: 4,
        idUtilisateur: 1,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(180),
      },
      {
        id: 14,
        idSignalement: 4,
        idUtilisateur: 5,
        ancienStatut: 'EN_ATTENTE_VALIDATION',
        nouveauStatut: 'VALIDE',
        dateModification: iso(140),
      },
      {
        id: 15,
        idSignalement: 4,
        idUtilisateur: 5,
        ancienStatut: 'VALIDE',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(130),
      },
      {
        id: 16,
        idSignalement: 4,
        idUtilisateur: 3,
        ancienStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        nouveauStatut: 'INTERVENTION_PROGRAMMEE',
        dateModification: iso(90),
      },
      {
        id: 17,
        idSignalement: 4,
        idUtilisateur: 3,
        ancienStatut: 'INTERVENTION_PROGRAMMEE',
        nouveauStatut: 'EN_COURS_INTERVENTION',
        dateModification: iso(40),
      },
      {
        id: 18,
        idSignalement: 4,
        idUtilisateur: 3,
        ancienStatut: 'EN_COURS_INTERVENTION',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(24),
        commentaire: 'Intervention terminée, en attente de décision de résolution par l’administrateur',
      },
      {
        id: 19,
        idSignalement: 4,
        idUtilisateur: 5,
        ancienStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        nouveauStatut: 'RESOLU',
        dateModification: iso(12),
        commentaire: 'Travaux vérifiés conformes — signalement marqué résolu',
      },
      {
        id: 20,
        idSignalement: 5,
        idUtilisateur: 1,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(36),
      },
      {
        id: 21,
        idSignalement: 5,
        idUtilisateur: 5,
        ancienStatut: 'EN_ATTENTE_VALIDATION',
        nouveauStatut: 'VALIDE',
        dateModification: iso(20),
      },
      {
        id: 22,
        idSignalement: 5,
        idUtilisateur: 5,
        ancienStatut: 'VALIDE',
        nouveauStatut: 'AFFECTE_AU_SERVICE_COMPETENT',
        dateModification: iso(5),
      },
      {
        id: 23,
        idSignalement: 6,
        idUtilisateur: 2,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(10),
      },
      {
        id: 24,
        idSignalement: 7,
        idUtilisateur: null,
        ancienStatut: null,
        nouveauStatut: 'EN_ATTENTE_VALIDATION',
        dateModification: iso(4),
      }
    );

    // 6. Affectations & Interventions
    this.affectations.push(
      {
        id: 1,
        idSignalement: 1,
        idService: 1,
        idAdministrateur: 5,
        dateAffectation: iso(68),
        dateFin: null,
        commentaire: 'Priorité haute — rebouchage à chaud nécessaire',
      },
      {
        id: 2,
        idSignalement: 2,
        idService: 2,
        idAdministrateur: 5,
        dateAffectation: iso(46),
        dateFin: null,
        commentaire: 'Zone très fréquentée par les piétons',
      },
      {
        id: 3,
        idSignalement: 3,
        idService: 3,
        idAdministrateur: 5,
        dateAffectation: iso(24),
        dateFin: null,
        commentaire: 'Vérifier l’autorisation d’occupation du domaine public',
      },
      {
        id: 4,
        idSignalement: 4,
        idService: 1,
        idAdministrateur: 5,
        dateAffectation: iso(130),
        dateFin: iso(12),
        commentaire: 'Colmatage de fissure devant lycée',
      },
      {
        id: 5,
        idSignalement: 5,
        idService: 1,
        idAdministrateur: 5,
        dateAffectation: iso(5),
        dateFin: null,
        commentaire: 'Inspection urgente demandée',
      }
    );

    this.interventions.push(
      {
        id: 1,
        idAffectation: 1,
        idSignalement: 1,
        idAgentResponsable: 3,
        dateProgrammation: iso(24),
        dateDebut: iso(8),
        dateFin: null,
        dateAnnulation: null,
        motifAnnulation: null,
        dureeEstimee: 180,
        nomEquipe: 'Équipe Voirie Alpha-1',
        statut: 'EN_COURS',
        descriptionTravaux: 'Découpe de la zone dégradée et préparation du lit de pose en cours.',
        observation: 'Circulation maintenue sur une voie.',
      },
      {
        id: 2,
        idAffectation: 2,
        idSignalement: 2,
        idAgentResponsable: 3,
        dateProgrammation: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
        dateDebut: null,
        dateFin: null,
        dateAnnulation: null,
        motifAnnulation: null,
        dureeEstimee: 240,
        nomEquipe: 'Équipe Maçonnerie Urbaine',
        statut: 'PLANIFIEE',
        descriptionTravaux: null,
        observation: 'Matériel de pavage commandé.',
      },
      {
        id: 3,
        idAffectation: 4,
        idSignalement: 4,
        idAgentResponsable: 3,
        dateProgrammation: iso(90),
        dateDebut: iso(40),
        dateFin: iso(24),
        dateAnnulation: null,
        motifAnnulation: null,
        dureeEstimee: 120,
        nomEquipe: 'Équipe Voirie Beta-2',
        statut: 'TERMINEE',
        descriptionTravaux: 'Nettoyage haute pression et scellement bitumineux à chaud sur 6,5 mètres.',
        observation: 'Passage piéton sécurisé et rouvert.',
      },
      {
        id: 4,
        idAffectation: 5,
        idSignalement: 5,
        idAgentResponsable: 3,
        dateProgrammation: iso(4),
        dateDebut: iso(2),
        dateFin: iso(1),
        dateAnnulation: null,
        motifAnnulation: null,
        dureeEstimee: 150,
        nomEquipe: 'Équipe Voirie Nord',
        statut: 'TERMINEE',
        descriptionTravaux: 'Reprise provisoire en enrobé à froid et balisage complet de la voie droite.',
        observation: 'Prêt pour examen de résolution par l’administrateur central.',
      }
    );

    // 7. Commentaires & Confirmations
    this.commentaires.push(
      {
        id: 1,
        idSignalement: 1,
        idUtilisateur: 2,
        auteurNom: 'Youssef Trabelsi',
        auteurRole: 'CITOYEN',
        contenu: 'Je confirme, une voiture a crevé un pneu hier soir à cet endroit.',
        dateCreation: iso(40),
      },
      {
        id: 2,
        idSignalement: 1,
        idUtilisateur: 3,
        auteurNom: 'Karim Gharbi',
        auteurRole: 'AGENT',
        contenu: 'Équipe sur place ce matin, balisage installé.',
        dateCreation: iso(7),
      }
    );

    this.confirmations.push(
      {
        id: 1,
        idSignalement: 1,
        idCitoyen: 2,
        dateConfirmation: iso(40),
        commentaire: 'Problème toujours présent et dangereux.',
        active: true,
      },
      {
        id: 2,
        idSignalement: 2,
        idCitoyen: 1,
        dateConfirmation: iso(30),
        commentaire: 'Difficile pour les personnes âgées.',
        active: true,
      }
    );

    // 8. Notifications
    this.notifications.push(
      {
        id: 1,
        idUtilisateur: 1,
        idSignalement: 1,
        idIntervention: 1,
        titre: 'Intervention démarrée sur CT-2026-0001',
        contenu: 'L’équipe Voirie Alpha-1 a démarré les travaux Avenue de la Liberté.',
        dateCreation: iso(8),
        dateEnvoi: iso(8),
        dateLecture: null,
        typeNotification: 'CHANGEMENT_STATUT',
        canal: 'APPLICATION',
        statutEnvoi: 'ENVOYEE',
      },
      {
        id: 2,
        idUtilisateur: 1,
        idSignalement: 4,
        idIntervention: 3,
        titre: 'Signalement CT-2026-0004 résolu',
        contenu: 'L’administrateur central a validé la résolution de votre signalement à Mutuelleville.',
        dateCreation: iso(12),
        dateEnvoi: iso(12),
        dateLecture: null,
        typeNotification: 'RESOLUTION',
        canal: 'APPLICATION',
        statutEnvoi: 'ENVOYEE',
      },
      {
        id: 3,
        idUtilisateur: 3,
        idSignalement: 5,
        idIntervention: null,
        titre: 'Nouvelle affectation — CT-2026-0005',
        contenu: 'Un signalement critique (La Marsa Corniche) a été affecté à votre service.',
        dateCreation: iso(5),
        dateEnvoi: iso(5),
        dateLecture: null,
        typeNotification: 'AFFECTATION',
        canal: 'APPLICATION',
        statutEnvoi: 'ENVOYEE',
      }
    );
  }
}

export const store = new CiviTrackStore();
