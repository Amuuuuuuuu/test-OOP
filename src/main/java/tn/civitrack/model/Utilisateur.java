package tn.civitrack.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDateTime;
import tn.civitrack.model.enums.CanalNotification;

public abstract class Utilisateur implements Notifiable {
    private long id;
    private String nom;
    private String prenom;
    private String email;
    private String telephone;
    private String motDePasseHash;
    private LocalDateTime dateCreation = LocalDateTime.now();
    private boolean actif = true;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }

    public String getPrenom() { return prenom; }
    public void setPrenom(String prenom) { this.prenom = prenom; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getTelephone() { return telephone; }
    public void setTelephone(String telephone) { this.telephone = telephone; }

    @JsonIgnore
    public String getMotDePasseHash() { return motDePasseHash; }
    public void setMotDePasseHash(String motDePasseHash) { this.motDePasseHash = motDePasseHash; }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public boolean isActif() { return actif; }
    public void setActif(boolean actif) { this.actif = actif; }

    public void modifierProfil(String nom, String prenom, String telephone) {
        if (nom != null && !nom.isBlank()) this.nom = nom.trim();
        if (prenom != null && !prenom.isBlank()) this.prenom = prenom.trim();
        this.telephone = telephone != null ? telephone.trim() : null;
    }

    public void changerMotDePasse(String nouveauHash) {
        if (nouveauHash == null || nouveauHash.isBlank()) {
            throw new IllegalArgumentException("Hash mot de passe invalide");
        }
        this.motDePasseHash = nouveauHash;
    }

    public void activerCompte() { this.actif = true; }
    public void desactiverCompte() { this.actif = false; }

    @Override
    public boolean accepteCanal(CanalNotification canal) {
        return canal == CanalNotification.APPLICATION;
    }

    public abstract String getRole();
}
