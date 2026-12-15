package tn.civitrack.model;

import java.time.LocalDateTime;

public class Affectation {
    private long id;
    private long idSignalement;
    private long idService;
    private long idAdministrateur;
    private LocalDateTime dateAffectation = LocalDateTime.now();
    private LocalDateTime dateFin;
    private String commentaire;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public long getIdService() { return idService; }
    public void setIdService(long idService) { this.idService = idService; }

    public long getIdAdministrateur() { return idAdministrateur; }
    public void setIdAdministrateur(long idAdministrateur) { this.idAdministrateur = idAdministrateur; }

    public LocalDateTime getDateAffectation() { return dateAffectation; }
    public void setDateAffectation(LocalDateTime dateAffectation) { this.dateAffectation = dateAffectation; }

    public LocalDateTime getDateFin() { return dateFin; }
    public String getCommentaire() { return commentaire; }

    public void modifierCommentaire(String commentaire) {
        this.commentaire = commentaire;
    }

    public void cloturerAffectation(LocalDateTime date) {
        if (date == null || date.isBefore(dateAffectation)) {
            throw new IllegalArgumentException("Date de clôture invalide");
        }
        this.dateFin = date;
    }

    public boolean estActive() {
        return dateFin == null;
    }
}
