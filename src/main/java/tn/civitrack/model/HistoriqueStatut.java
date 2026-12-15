package tn.civitrack.model;

import java.time.Duration;
import java.time.LocalDateTime;
import tn.civitrack.model.enums.StatutSignalement;

public class HistoriqueStatut {
    private long id;
    private long idSignalement;
    private Long idUtilisateur;
    private StatutSignalement ancienStatut;
    private StatutSignalement nouveauStatut;
    private LocalDateTime dateModification = LocalDateTime.now();
    private String commentaire;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public Long getIdUtilisateur() { return idUtilisateur; }
    public void setIdUtilisateur(Long idUtilisateur) { this.idUtilisateur = idUtilisateur; }

    public StatutSignalement getAncienStatut() { return ancienStatut; }
    public void setAncienStatut(StatutSignalement ancienStatut) { this.ancienStatut = ancienStatut; }

    public StatutSignalement getNouveauStatut() { return nouveauStatut; }
    public void setNouveauStatut(StatutSignalement nouveauStatut) { this.nouveauStatut = nouveauStatut; }

    public LocalDateTime getDateModification() { return dateModification; }
    public void setDateModification(LocalDateTime dateModification) { this.dateModification = dateModification; }

    public String getCommentaire() { return commentaire; }
    public void setCommentaire(String commentaire) { this.commentaire = commentaire; }

    public Duration calculerDureeDepuisModification() {
        return Duration.between(dateModification, LocalDateTime.now());
    }
}
