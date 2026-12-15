package tn.civitrack.model;

import tn.civitrack.model.enums.TypeEmploye;

public class Agent extends Employe {
    @Override
    public void setIdService(Long idService) {
        if (idService == null) {
            throw new IllegalArgumentException("Un Agent doit appartenir à exactement un Service");
        }
        super.setIdService(idService);
    }

    @Override
    public TypeEmploye getTypeEmploye() {
        return TypeEmploye.AGENT;
    }

    @Override
    public String getRole() {
        return "AGENT";
    }
}
