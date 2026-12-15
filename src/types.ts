export type StatutSignalement =
  | 'EN_ATTENTE_VALIDATION'
  | 'VALIDE'
  | 'AFFECTE_AU_SERVICE_COMPETENT'
  | 'INTERVENTION_PROGRAMMEE'
  | 'EN_COURS_INTERVENTION'
  | 'RESOLU'
  | 'REJETE'
  | 'DOUBLON';

export type TypeProbleme =
  | 'NID_DE_POULE'
  | 'FISSURE_CHAUSSEE'
  | 'DEGRADATION_CHAUSSEE'
  | 'TROTTOIR_ENDOMMAGE'
  | 'OCCUPATION_ILLICITE_TROTTOIR'
  | 'STATIONNEMENT_OBSTRUCTIF';

export type Priorite = 'FAIBLE' | 'MOYENNE' | 'ELEVEE' | 'CRITIQUE';

export type StatutIntervention =
  | 'PLANIFIEE'
  | 'EN_COURS'
  | 'TERMINEE'
  | 'ANNULEE'
  | 'REPORTEE';

export type TypeZone = 'GOUVERNORAT' | 'DELEGATION' | 'MUNICIPALITE' | 'QUARTIER';

export type StatutContestation = 'EN_ATTENTE' | 'ACCEPTEE' | 'REJETEE';

export type TypeNotification =
  | 'VALIDATION'
  | 'REJET'
  | 'AFFECTATION'
  | 'PROGRAMMATION'
  | 'CHANGEMENT_STATUT'
  | 'RESOLUTION'
  | 'RAPPEL'
  | 'PROXIMITE'
  | 'CONTESTATION';

export type CanalNotification = 'APPLICATION' | 'EMAIL' | 'SMS';

export type CategoriePieceJointe =
  | 'AVANT_INTERVENTION'
  | 'APRES_INTERVENTION'
  | 'AUTRE';

export type UserRole = 'CITOYEN' | 'AGENT' | 'ADMINISTRATEUR';

export interface Utilisateur {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  dateCreation: string;
  actif: boolean;
  role: UserRole;
  // Citoyen fields
  adresse?: string;
  points?: number;
  rayonNotification?: number;
  notificationsInApp?: boolean;
  notificationsEmail?: boolean;
  notificationsSMS?: boolean;
  // Employe fields
  matricule?: string;
  fonction?: string;
  dateRecrutement?: string;
  idService?: number | null;
}

export interface Service {
  id: number;
  nom: string;
  description?: string | null;
  email?: string | null;
  telephone?: string | null;
  actif: boolean;
  competences?: TypeProbleme[];
  zoneIds?: number[];
}

export interface ZoneGeographique {
  id: number;
  idZoneParent?: number | null;
  zoneParent?: ZoneGeographique | null;
  nom: string;
  typeZone: TypeZone;
  codePostal?: string | null;
  description?: string | null;
  bounds?: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  center?: { lat: number; lng: number };
}

export interface ReponseQuestionnaire {
  codeQuestion: string;
  valeurReponse: string;
  dateReponse?: string;
}

export interface QuestionDefinition {
  code: string;
  label: string;
  options: { value: string; label: string; score: number }[];
}

export interface HistoriqueStatut {
  id: number;
  idSignalement: number;
  idUtilisateur: number | null;
  acteurNom?: string;
  ancienStatut: StatutSignalement | null;
  nouveauStatut: StatutSignalement;
  dateModification: string;
  commentaire?: string | null;
}

export interface Commentaire {
  id: number;
  idSignalement: number;
  idUtilisateur: number;
  auteurNom: string;
  roleAuteur?: string;
  auteurRole?: UserRole;
  contenu: string;
  dateCreation: string;
}

export interface Confirmation {
  id: number;
  idSignalement: number;
  idCitoyen: number;
  dateConfirmation: string;
  commentaire?: string;
  active: boolean;
}

export interface Contestation {
  id: number;
  idSignalement: number;
  idCitoyen: number;
  citoyenNom?: string;
  signalementReference?: string;
  signalementTitre?: string;
  motif: string;
  dateCreation: string;
  statutContestation: StatutContestation;
  decisionAdmin?: string | null;
  idAdministrateurDecision?: number | null;
  dateDecision?: string | null;
}

export interface Affectation {
  id: number;
  idSignalement: number;
  idService: number;
  serviceNom?: string;
  idAdministrateur: number;
  dateAffectation: string;
  dateFin: string | null;
  commentaire?: string | null;
}

export interface Intervention {
  id: number;
  idAffectation: number;
  idSignalement: number;
  idAgentResponsable: number | null;
  agentNom?: string;
  dateProgrammation: string;
  dateDebut: string | null;
  dateFin: string | null;
  dateAnnulation: string | null;
  motifAnnulation: string | null;
  dureeEstimee: number;
  nomEquipe: string;
  statut: StatutIntervention;
  descriptionTravaux: string | null;
  observation: string | null;
}

export interface PieceJointe {
  id: number;
  idSignalement: number;
  idIntervention: number | null;
  idAuteur: number | null;
  nomFichier: string;
  cheminFichier?: string;
  dataUrl?: string;
  typeFichier: 'IMAGE' | 'DOCUMENT';
  dateAjout: string;
  description?: string | null;
  categoriePieceJointe: CategoriePieceJointe;
}

export interface Notification {
  id: number;
  idUtilisateur: number;
  idSignalement: number | null;
  idIntervention: number | null;
  titre: string;
  contenu: string;
  dateCreation: string;
  dateEnvoi: string | null;
  dateLecture: string | null;
  type?: TypeNotification;
  typeNotification?: TypeNotification;
  canal: CanalNotification;
  statutEnvoi: 'EN_ATTENTE' | 'ENVOYEE' | 'ECHEC';
}

export interface SignalementSummary {
  id: number;
  idOperation?: string;
  reference: string;
  idCitoyenLie: number | null;
  idZone: number;
  zoneNom?: string;
  idSignalementOriginal: number | null;
  titre: string;
  description: string;
  dateCreation: string;
  dateModification: string;
  dateDecision: string | null;
  typeProbleme: TypeProbleme;
  prioriteSuggeree: Priorite;
  priorite: Priorite | null;
  statut: StatutSignalement;
  latitude: number;
  longitude: number;
  adresse?: string | null;
  creeAnonymement: boolean;
  idService?: number | null;
  serviceNom?: string | null;
  confirmationsCount?: number;
  commentairesCount?: number;
  serviceAffecteId?: number | null;
  serviceAffecteNom?: string | null;
  hasTermineeIntervention?: boolean;
}

export interface RawJavaSignalementDetail {
  signalement: SignalementSummary;
  historique?: HistoriqueStatut[];
  interventions?: Intervention[];
  commentaires?: Commentaire[];
  confirmationsCount?: number;
  hasConfirmed?: boolean;
  reponses?: ReponseQuestionnaire[];
  zone?: ZoneGeographique | null;
  affectation?: Affectation | null;
  service?: Service | null;
  contestations?: Contestation[];
  piecesJointes?: PieceJointe[];
}

export interface SignalementDetail extends SignalementSummary {
  reponsesQuestionnaire: ReponseQuestionnaire[];
  historiqueStatuts: HistoriqueStatut[];
  commentaires: Commentaire[];
  confirmations: Confirmation[];
  contestations: Contestation[];
  affectations: Affectation[];
  interventions: Intervention[];
  piecesJointes: PieceJointe[];
  doublonsCount: number;
  userHasConfirmed?: boolean;
  userHasPendingContestation?: boolean;
}

export interface ServiceStatsItem {
  idService: number;
  nom: string;
  actif: boolean;
  totalSignalements: number;
  resolus: number;
  totalInterventions: number;
  interventionsTerminees: number;
  interventionsEnCours: number;
}

export interface GlobalStats {
  total: number;
  enAttenteValidation: number;
  enCoursTraitement: number;
  resolus: number;
  parType: Record<TypeProbleme, number>;
  parStatut: Record<StatutSignalement, number>;
  parPriorite: Record<Priorite, number>;
  parService: ServiceStatsItem[];
}

export interface AgentStats {
  service: Service | null;
  totalSignalements: number;
  totalInterventions: number;
  interventionsEnCours: number;
  interventionsPlanifiees: number;
  interventionsTerminees: number;
  interventionsAnnulees: number;
}
