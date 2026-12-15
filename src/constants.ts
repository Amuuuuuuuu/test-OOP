import type {
  Priorite,
  QuestionDefinition,
  StatutIntervention,
  StatutSignalement,
  TypeProbleme,
} from './types';

export const TYPE_PROBLEME_LABELS: Record<TypeProbleme, string> = {
  NID_DE_POULE: 'Nid de poule',
  FISSURE_CHAUSSEE: 'Fissure de chaussée',
  DEGRADATION_CHAUSSEE: 'Dégradation de chaussée',
  TROTTOIR_ENDOMMAGE: 'Trottoir endommagé',
  OCCUPATION_ILLICITE_TROTTOIR: 'Occupation illicite du trottoir',
  STATIONNEMENT_OBSTRUCTIF: 'Stationnement obstructif',
};

export const STATUT_SIGNALEMENT_LABELS: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: 'En attente de validation',
  VALIDE: 'Validé',
  AFFECTE_AU_SERVICE_COMPETENT: 'Affecté au service',
  INTERVENTION_PROGRAMMEE: 'Intervention programmée',
  EN_COURS_INTERVENTION: 'Intervention en cours',
  RESOLU: 'Résolu',
  REJETE: 'Rejeté',
  DOUBLON: 'Doublon',
};

export const STATUT_SIGNALEMENT_COLORS: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: 'bg-amber-100 text-amber-800 border-amber-200',
  VALIDE: 'bg-sky-100 text-sky-800 border-sky-200',
  AFFECTE_AU_SERVICE_COMPETENT: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  INTERVENTION_PROGRAMMEE: 'bg-violet-100 text-violet-800 border-violet-200',
  EN_COURS_INTERVENTION: 'bg-orange-100 text-orange-800 border-orange-200',
  RESOLU: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJETE: 'bg-rose-100 text-rose-800 border-rose-200',
  DOUBLON: 'bg-slate-200 text-slate-700 border-slate-300',
};

export const STATUT_MARKER_HEX: Record<StatutSignalement, string> = {
  EN_ATTENTE_VALIDATION: '#d97706',
  VALIDE: '#0284c7',
  AFFECTE_AU_SERVICE_COMPETENT: '#4f46e5',
  INTERVENTION_PROGRAMMEE: '#7c3aed',
  EN_COURS_INTERVENTION: '#ea580c',
  RESOLU: '#059669',
  REJETE: '#e11d48',
  DOUBLON: '#64748b',
};

export const PRIORITE_LABELS: Record<Priorite, string> = {
  FAIBLE: 'Faible',
  MOYENNE: 'Moyenne',
  ELEVEE: 'Élevée',
  CRITIQUE: 'Critique',
};

export const PRIORITE_COLORS: Record<Priorite, string> = {
  FAIBLE: 'bg-slate-100 text-slate-700 border-slate-200',
  MOYENNE: 'bg-blue-100 text-blue-800 border-blue-200',
  ELEVEE: 'bg-amber-100 text-amber-800 border-amber-200',
  CRITIQUE: 'bg-red-100 text-red-800 border-red-200',
};

export const STATUT_INTERVENTION_LABELS: Record<StatutIntervention, string> = {
  PLANIFIEE: 'Planifiée',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
  REPORTEE: 'Reportée',
};

export const STATUT_INTERVENTION_COLORS: Record<StatutIntervention, string> = {
  PLANIFIEE: 'bg-violet-100 text-violet-800 border-violet-200',
  EN_COURS: 'bg-orange-100 text-orange-800 border-orange-200',
  TERMINEE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  ANNULEE: 'bg-rose-100 text-rose-800 border-rose-200',
  REPORTEE: 'bg-amber-100 text-amber-800 border-amber-200',
};

export const QUESTIONNAIRE_DEFINITION: QuestionDefinition[] = [
  {
    code: 'Q_CIRCULATION',
    label: 'Quel est l’impact sur la circulation ou les piétons ?',
    options: [
      { value: 'AUCUN_IMPACT_MAJEUR', label: 'Gêne mineure, passage possible', score: 1 },
      { value: 'RALENTISSEMENT', label: 'Ralentissement ou déviation partielle', score: 2 },
      { value: 'VOIE_BLOQUEE', label: 'Voie ou trottoir bloqué', score: 3 },
    ],
  },
  {
    code: 'Q_DANGER_IMMEDIAT',
    label: 'Le problème présente-t-il un danger immédiat (chute, accident) ?',
    options: [
      { value: 'NON', label: 'Non, pas de danger immédiat', score: 0 },
      { value: 'MODERE', label: 'Risque modéré surtout la nuit', score: 2 },
      { value: 'ELEVE', label: 'Oui, danger grave et immédiat', score: 4 },
    ],
  },
  {
    code: 'Q_PROXIMITE_ETABLISSEMENT',
    label: 'Est-ce à proximité d’une école, hôpital ou axe principal ?',
    options: [
      { value: 'NON', label: 'Zone résidentielle secondaire', score: 0 },
      { value: 'AXE_PASSANT', label: 'Rue commerçante ou axe passant', score: 1 },
      { value: 'ZONE_SENSIBLE', label: 'École, hôpital ou carrefour majeur', score: 2 },
    ],
  },
  {
    code: 'Q_ETENDUE',
    label: 'Quelle est l’étendue de la dégradation ou de l’obstruction ?',
    options: [
      { value: 'PONCTUELLE', label: 'Ponctuelle (< 1 m²)', score: 1 },
      { value: 'MOYENNE', label: 'Moyenne (1 à 5 m²)', score: 2 },
      { value: 'IMPORTANTE', label: 'Étendue (> 5 m²)', score: 3 },
    ],
  },
];
