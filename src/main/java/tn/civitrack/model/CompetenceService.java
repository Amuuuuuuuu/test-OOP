package tn.civitrack.model;

import tn.civitrack.model.enums.TypeProbleme;

public class CompetenceService {
    private long id;
    private long idService;
    private TypeProbleme typeProbleme;
    private String description;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdService() { return idService; }
    public void setIdService(long idService) { this.idService = idService; }

    public TypeProbleme getTypeProbleme() { return typeProbleme; }
    public void setTypeProbleme(TypeProbleme typeProbleme) { this.typeProbleme = typeProbleme; }

    public String getDescription() { return description; }
    public void modifierDescription(String description) { this.description = description; }

    public boolean estCompatible(TypeProbleme type) {
        return this.typeProbleme != null && this.typeProbleme == type;
    }
}
