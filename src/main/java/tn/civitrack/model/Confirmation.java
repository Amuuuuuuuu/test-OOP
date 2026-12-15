package tn.civitrack.model;

import java.time.LocalDateTime;

public class Confirmation {
    private long id;
    private long idSignalement;
    private long idCitoyen;
    private LocalDateTime dateConfirmation = LocalDateTime.now();
    private String commentaire;
    private boolean active = true;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public long getIdCitoyen() { return idCitoyen; }
    public void setIdCitoyen(long idCitoyen) { this.idCitoyen = idCitoyen; }

    public LocalDateTime getDateConfirmation() { return dateConfirmation; }
    public void setDateConfirmation(LocalDateTime dateConfirmation) { this.dateConfirmation = dateConfirmation; }

    public String getCommentaire() { return commentaire; }
    public void setCommentaire(String commentaire) { this.commentaire = commentaire; }

    public boolean isActive() { return active; }
    public void activer() { this.active = true; }
    public void desactiver() { this.active = false; }
}
