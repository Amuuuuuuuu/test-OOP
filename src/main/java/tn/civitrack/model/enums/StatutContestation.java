package tn.civitrack.model.enums;

public enum StatutContestation {
    EN_ATTENTE("En attente"),
    ACCEPTEE("Acceptée"),
    REJETEE("Rejetée");

    private final String libelle;

    StatutContestation(String libelle) {
        this.libelle = libelle;
    }

    public String getLibelle() {
        return libelle;
    }
}
