package tn.civitrack.model.enums;

public enum StatutIntervention {
    PLANIFIEE("Planifiée", true),
    EN_COURS("En cours", true),
    TERMINEE("Terminée", false),
    ANNULEE("Annulée", false),
    REPORTEE("Reportée", true);

    private final String libelle;
    private final boolean active;

    StatutIntervention(String libelle, boolean active) {
        this.libelle = libelle;
        this.active = active;
    }

    public String getLibelle() {
        return libelle;
    }

    public boolean isActive() {
        return active;
    }
}
