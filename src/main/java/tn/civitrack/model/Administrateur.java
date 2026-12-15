package tn.civitrack.model;

import tn.civitrack.model.enums.TypeEmploye;

public class Administrateur extends Employe {
    @Override
    public TypeEmploye getTypeEmploye() {
        return TypeEmploye.ADMINISTRATEUR;
    }

    @Override
    public String getRole() {
        return "ADMINISTRATEUR";
    }
}
