package tn.civitrack.model.enums;

public enum TypeProbleme {
    NID_DE_POULE("Nid de poule"),
    FISSURE_CHAUSSEE("Fissure de chaussée"),
    DEGRADATION_CHAUSSEE("Dégradation de chaussée"),
    TROTTOIR_ENDOMMAGE("Trottoir endommagé"),
    OCCUPATION_ILLICITE_TROTTOIR("Occupation illicite du trottoir"),
    STATIONNEMENT_OBSTRUCTIF("Stationnement obstructif");

    private final String libelle;

    TypeProbleme(String libelle) {
        this.libelle = libelle;
    }

    public String getLibelle() {
        return libelle;
    }
}
