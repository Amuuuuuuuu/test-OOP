import type {
  Priorite,
  QuestionDefinition,
  StatutContestation,
  StatutIntervention,
  StatutSignalement,
  TypeNotification,
  TypeProbleme,
  TypeZone,
} from './types';

export const TYPE_PROBLEME_LABELS: Record<TypeProbleme, string> = {
  NID_DE_POULE: 'Nid-de-poule',
  FISSURE_CHAUSSEE: 'Fissure de chaussée',
  DEGRADATION_CHAUSSEE: 'Dégradation de chaussée',
  TROTTOIR_ENDOMMAGE: 'Trottoir endommagé',
  OCCUPATION_ILLICITE_TROTTOIR: 'Occupation illicite du trottoir',
  STATIONNEMENT_OBSTRUCTIF: 'Stationnement obstructif',
};

export const TYPE_PROBLEME_ICONS: Record<TypeProbleme, string> = {
  NID_DE_POULE: 'warning',
  FISSURE_CHAUSSEE: 'texture',
  DEGRADATION_CHAUSSEE: 'edit_road',
  TROTTOIR_ENDOMMAGE: 'directions_walk',
  OCCUPATION_ILLICITE_TROTTOIR: 'storefront',
  STATIONNEMENT_OBSTRUCTIF: 'local_parking',
};

export const ZONE_TYPE_LABELS: Record<TypeZone, string> = {
  GOUVERNORAT: 'Gouvernorat',
  DELEGATION: 'Délégation',
  MUNICIPALITE: 'Municipalité',
  QUARTIER: 'Quartier',
};

export const STATUT_SIGNALEMENT_LABELS: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: 'En attente de validation',
  VALIDE: 'Validé',
  AFFECTE_AU_SERVICE_COMPETENT: 'Affecté au service',
  INTERVENTION_PROGRAMMEE: 'Intervention programmée',
  EN_COURS_INTERVENTION: "En cours d'intervention",
  RESOLU: 'Résolu',
  REJETE: 'Rejeté',
  DOUBLON: 'Doublon',
};

export const STATUT_SIGNALEMENT_META: Record<
  StatutSignalement,
  { label: string; shortLabel: string; icon: string; badgeClass: string; markerHex: string }
> = {
  EN_ATTENTE_VALIDATION: {
    label: 'En attente de validation',
    shortLabel: 'En attente',
    icon: 'hourglass_empty',
    badgeClass: 'bg-status-new-bg border border-status-new-border text-status-new',
    markerHex: '#4338CA',
  },
  VALIDE: {
    label: 'Validé',
    shortLabel: 'Validé',
    icon: 'verified',
    badgeClass: 'bg-status-validated-bg border border-status-validated-border text-status-validated',
    markerHex: '#0369A1',
  },
  AFFECTE_AU_SERVICE_COMPETENT: {
    label: 'Affecté au service',
    shortLabel: 'Affecté',
    icon: 'assignment_ind',
    badgeClass: 'bg-status-assigned-bg border border-status-assigned-border text-status-assigned',
    markerHex: '#4338CA',
  },
  INTERVENTION_PROGRAMMEE: {
    label: 'Intervention programmée',
    shortLabel: 'Programmée',
    icon: 'event',
    badgeClass: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress',
    markerHex: '#B45309',
  },
  EN_COURS_INTERVENTION: {
    label: "En cours d'intervention",
    shortLabel: 'En cours',
    icon: 'construction',
    badgeClass: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress',
    markerHex: '#B45309',
  },
  RESOLU: {
    label: 'Résolu',
    shortLabel: 'Résolu',
    icon: 'check_circle',
    badgeClass: 'bg-status-resolved-bg border border-status-resolved-border text-status-resolved',
    markerHex: '#15803D',
  },
  REJETE: {
    label: 'Rejeté',
    shortLabel: 'Rejeté',
    icon: 'cancel',
    badgeClass: 'bg-status-rejected-bg border border-status-rejected-border text-status-rejected',
    markerHex: '#B91C1C',
  },
  DOUBLON: {
    label: 'Doublon',
    shortLabel: 'Doublon',
    icon: 'content_copy',
    badgeClass: 'bg-light-surface-variant border border-border-default text-light-on-surface-variant',
    markerHex: '#64748B',
  },
};

export const STATUT_SIGNALEMENT_COLORS: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: STATUT_SIGNALEMENT_META.EN_ATTENTE_VALIDATION.badgeClass,
  VALIDE: STATUT_SIGNALEMENT_META.VALIDE.badgeClass,
  AFFECTE_AU_SERVICE_COMPETENT: STATUT_SIGNALEMENT_META.AFFECTE_AU_SERVICE_COMPETENT.badgeClass,
  INTERVENTION_PROGRAMMEE: STATUT_SIGNALEMENT_META.INTERVENTION_PROGRAMMEE.badgeClass,
  EN_COURS_INTERVENTION: STATUT_SIGNALEMENT_META.EN_COURS_INTERVENTION.badgeClass,
  RESOLU: STATUT_SIGNALEMENT_META.RESOLU.badgeClass,
  REJETE: STATUT_SIGNALEMENT_META.REJETE.badgeClass,
  DOUBLON: STATUT_SIGNALEMENT_META.DOUBLON.badgeClass,
};

export const STATUT_MARKER_HEX: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: STATUT_SIGNALEMENT_META.EN_ATTENTE_VALIDATION.markerHex,
  VALIDE: STATUT_SIGNALEMENT_META.VALIDE.markerHex,
  AFFECTE_AU_SERVICE_COMPETENT: STATUT_SIGNALEMENT_META.AFFECTE_AU_SERVICE_COMPETENT.markerHex,
  INTERVENTION_PROGRAMMEE: STATUT_SIGNALEMENT_META.INTERVENTION_PROGRAMMEE.markerHex,
  EN_COURS_INTERVENTION: STATUT_SIGNALEMENT_META.EN_COURS_INTERVENTION.markerHex,
  RESOLU: STATUT_SIGNALEMENT_META.RESOLU.markerHex,
  REJETE: STATUT_SIGNALEMENT_META.REJETE.markerHex,
  DOUBLON: STATUT_SIGNALEMENT_META.DOUBLON.markerHex,
};

export const PRIORITE_LABELS: Record<Priorite, string> = {
  FAIBLE: 'Faible',
  MOYENNE: 'Moyenne',
  ELEVEE: 'Élevée',
  CRITIQUE: 'Urgente',
};

export const PRIORITE_COLORS: Record<Priorite, string> = {
  FAIBLE: 'bg-light-surface-variant text-light-on-surface-variant border border-border-default',
  MOYENNE: 'bg-status-validated-bg text-status-validated border border-status-validated-border',
  ELEVEE: 'bg-status-in-progress-bg text-status-in-progress border border-status-in-progress-border',
  CRITIQUE: 'bg-status-rejected-bg text-status-rejected border border-status-rejected-border',
};

export const STATUT_INTERVENTION_LABELS: Record<StatutIntervention, string> = {
  PLANIFIEE: 'Planifiée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
  REPORTEE: 'Reportée',
};

export const STATUT_INTERVENTION_META: Record<
  StatutIntervention,
  { label: string; icon: string; badgeClass: string }
> = {
  PLANIFIEE: {
    label: 'Planifiée',
    icon: 'event',
    badgeClass: 'bg-status-new-bg border border-status-new-border text-status-new',
  },
  REPORTEE: {
    label: 'Reportée',
    icon: 'event_repeat',
    badgeClass: 'bg-status-validated-bg border border-status-validated-border text-status-validated',
  },
  EN_COURS: {
    label: 'En cours',
    icon: 'construction',
    badgeClass: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress',
  },
  TERMINEE: {
    label: 'Terminée',
    icon: 'task_alt',
    badgeClass: 'bg-status-resolved-bg border border-status-resolved-border text-status-resolved',
  },
  ANNULEE: {
    label: 'Annulée',
    icon: 'cancel',
    badgeClass: 'bg-status-rejected-bg border border-status-rejected-border text-status-rejected',
  },
};

export const STATUT_INTERVENTION_COLORS: Record<StatutIntervention, string> = {
  PLANIFIEE: STATUT_INTERVENTION_META.PLANIFIEE.badgeClass,
  EN_COURS: STATUT_INTERVENTION_META.EN_COURS.badgeClass,
  TERMINEE: STATUT_INTERVENTION_META.TERMINEE.badgeClass,
  ANNULEE: STATUT_INTERVENTION_META.ANNULEE.badgeClass,
  REPORTEE: STATUT_INTERVENTION_META.REPORTEE.badgeClass,
};

export const STATUT_CONTESTATION_META: Record<
  StatutContestation,
  { label: string; icon: string; badgeClass: string }
> = {
  EN_ATTENTE: {
    label: 'En attente',
    icon: 'hourglass_empty',
    badgeClass: 'bg-status-in-progress-bg border border-status-in-progress-border text-status-in-progress',
  },
  ACCEPTEE: {
    label: 'Acceptée',
    icon: 'check_circle',
    badgeClass: 'bg-status-resolved-bg border border-status-resolved-border text-status-resolved',
  },
  REJETEE: {
    label: 'Rejetée',
    icon: 'cancel',
    badgeClass: 'bg-status-rejected-bg border border-status-rejected-border text-status-rejected',
  },
};

export const TYPE_NOTIFICATION_META: Record<
  TypeNotification,
  { label: string; icon: string }
> = {
  VALIDATION: { label: 'Validation', icon: 'verified' },
  REJET: { label: 'Rejet', icon: 'cancel' },
  AFFECTATION: { label: 'Affectation', icon: 'assignment_ind' },
  PROGRAMMATION: { label: 'Programmation', icon: 'event' },
  CHANGEMENT_STATUT: { label: 'Statut', icon: 'sync_alt' },
  RESOLUTION: { label: 'Résolution', icon: 'check_circle' },
  RAPPEL: { label: 'Rappel', icon: 'alarm' },
  PROXIMITE: { label: 'Proximité', icon: 'location_on' },
  CONTESTATION: { label: 'Contestation', icon: 'gavel' },
};

export const QUESTIONNAIRE_DEFINITION: QuestionDefinition[] = [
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
];
