package tn.civitrack.model;

import java.time.LocalDateTime;

public class Commentaire {
    private long id;
    private long idSignalement;
    private long idUtilisateur;
    private String contenu;
    private LocalDateTime dateCreation = LocalDateTime.now();
    private LocalDateTime dateModification;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public long getIdUtilisateur() { return idUtilisateur; }
    public void setIdUtilisateur(long idUtilisateur) { this.idUtilisateur = idUtilisateur; }

    public String getContenu() { return contenu; }
    public void setContenu(String contenu) { this.contenu = contenu; }

    public void modifierContenu(String nouveauContenu) {
        if (nouveauContenu == null || nouveauContenu.isBlank()) {
            throw new IllegalArgumentException("Le commentaire ne peut pas être vide");
        }
        this.contenu = nouveauContenu.trim();
        this.dateModification = LocalDateTime.now();
    }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public LocalDateTime getDateModification() { return dateModification; }
    public void setDateModification(LocalDateTime dateModification) { this.dateModification = dateModification; }
}
