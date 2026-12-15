package tn.civitrack.model.enums;

public enum StatutSignalement {
    EN_ATTENTE_VALIDATION("En attente de validation", false),
    VALIDE("Validé", true),
    AFFECTE_AU_SERVICE_COMPETENT("Affecté au service compétent", true),
    INTERVENTION_PROGRAMMEE("Intervention programmée", true),
    EN_COURS_INTERVENTION("Intervention en cours", true),
    RESOLU("Résolu", true),
    REJETE("Rejeté", false),
    DOUBLON("Doublon", false);

    private final String libelle;
    private final boolean visibleCartePublique;

    StatutSignalement(String libelle, boolean visibleCartePublique) {
        this.libelle = libelle;
        this.visibleCartePublique = visibleCartePublique;
    }

    public String getLibelle() {
        return libelle;
    }

    public boolean isVisibleCartePublique() {
        return visibleCartePublique;
    }
}
