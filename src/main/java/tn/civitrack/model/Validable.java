package tn.civitrack.model;

public interface Validable {
    boolean peutEtreValide();
    void valider();
    void rejeter();
}
