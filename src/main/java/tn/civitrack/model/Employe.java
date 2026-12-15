package tn.civitrack.model;

import java.time.LocalDate;
import tn.civitrack.model.enums.TypeEmploye;

public abstract class Employe extends Utilisateur {
    private String matricule;
    private String fonction;
    private LocalDate dateRecrutement;
    private Long idService;

    public String getMatricule() { return matricule; }
    public void setMatricule(String matricule) { this.matricule = matricule; }

    public String getFonction() { return fonction; }
    public void setFonction(String fonction) { this.fonction = fonction; }

    public LocalDate getDateRecrutement() { return dateRecrutement; }
    public void setDateRecrutement(LocalDate dateRecrutement) { this.dateRecrutement = dateRecrutement; }

    public Long getIdService() { return idService; }
    public void setIdService(Long idService) { this.idService = idService; }

    public abstract TypeEmploye getTypeEmploye();
}
