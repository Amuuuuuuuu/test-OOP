package tn.civitrack.model.enums;

public enum Priorite {
    FAIBLE("Faible"),
    MOYENNE("Moyenne"),
    ELEVEE("Élevée"),
    CRITIQUE("Critique");

    private final String libelle;

    Priorite(String libelle) {
        this.libelle = libelle;
    }

    public String getLibelle() {
        return libelle;
    }
}
