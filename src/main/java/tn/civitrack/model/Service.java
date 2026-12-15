package tn.civitrack.model;

import java.util.HashSet;
import java.util.Set;
import tn.civitrack.model.enums.TypeProbleme;

public class Service {
    private long id;
    private String nom;
    private String description;
    private String email;
    private String telephone;
    private boolean actif = true;
    private final Set<TypeProbleme> competences = new HashSet<>();
    private final Set<Long> zoneIds = new HashSet<>();

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getTelephone() { return telephone; }
    public void setTelephone(String telephone) { this.telephone = telephone; }

    public boolean isActif() { return actif; }
    public void setActif(boolean actif) { this.actif = actif; }

    public Set<TypeProbleme> getCompetences() { return competences; }
    public Set<Long> getZoneIds() { return zoneIds; }

    public void modifierInformations(String nom, String description, String email, String telephone) {
        if (nom != null && !nom.isBlank()) this.nom = nom.trim();
        this.description = description;
        this.email = email;
        this.telephone = telephone;
    }

    public void activerService() { this.actif = true; }
    public void desactiverService() { this.actif = false; }
}
