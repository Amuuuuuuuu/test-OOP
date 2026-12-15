package tn.civitrack.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.UUID;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeProbleme;

public class Signalement implements Validable {
    private long id;
    private UUID idOperation;
    private String reference;
    private Long idCitoyenLie;
    private long idZone;
    private Long idSignalementOriginal;
    private String codeSuiviHash;
    private String titre;
    private String description;
    private LocalDateTime dateCreation = LocalDateTime.now();
    private LocalDateTime dateModification = LocalDateTime.now();
    private LocalDateTime dateDecision;
    private TypeProbleme typeProbleme;
    private Priorite prioriteSuggeree;
    private Priorite priorite;
    private StatutSignalement statut = StatutSignalement.EN_ATTENTE_VALIDATION;
    private double latitude;
    private double longitude;
    private String adresse;
    private boolean creeAnonymement;
    private Long idService;
    private String serviceNom;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public UUID getIdOperation() { return idOperation; }
    public void setIdOperation(UUID idOperation) { this.idOperation = idOperation; }

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }

    public Long getIdCitoyenLie() { return idCitoyenLie; }
    public void setIdCitoyenLie(Long idCitoyenLie) { this.idCitoyenLie = idCitoyenLie; }

    public long getIdZone() { return idZone; }
    public void setIdZone(long idZone) { this.idZone = idZone; }

    public Long getIdSignalementOriginal() { return idSignalementOriginal; }
    public void setIdSignalementOriginal(Long idSignalementOriginal) {
        if (idSignalementOriginal != null && this.id > 0 && idSignalementOriginal == this.id) {
            throw new IllegalArgumentException("Un signalement ne peut pas être son propre doublon");
        }
        this.idSignalementOriginal = idSignalementOriginal;
    }

    @JsonIgnore
    public String getCodeSuiviHash() { return codeSuiviHash; }
    public void setCodeSuiviHash(String codeSuiviHash) {
        if (!this.creeAnonymement && codeSuiviHash != null) {
            throw new IllegalStateException("codeSuiviHash réservé aux signalements créés anonymement");
        }
        this.codeSuiviHash = codeSuiviHash;
    }

    public String getTitre() { return titre; }
    public void setTitre(String titre) { this.titre = titre; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public void modifierDescription(String description) {
        if (description == null || description.isBlank()) {
            throw new IllegalArgumentException("La description est obligatoire");
        }
        this.description = description.trim();
        this.dateModification = LocalDateTime.now();
    }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public LocalDateTime getDateModification() { return dateModification; }
    public void setDateModification(LocalDateTime dateModification) { this.dateModification = dateModification; }

    public LocalDateTime getDateDecision() { return dateDecision; }
    public void setDateDecision(LocalDateTime dateDecision) { this.dateDecision = dateDecision; }

    public TypeProbleme getTypeProbleme() { return typeProbleme; }
    public void setTypeProbleme(TypeProbleme typeProbleme) { this.typeProbleme = typeProbleme; }

    public Priorite getPrioriteSuggeree() { return prioriteSuggeree; }
    public void setPrioriteSuggeree(Priorite prioriteSuggeree) { this.prioriteSuggeree = prioriteSuggeree; }

    public Priorite getPriorite() { return priorite; }
    public void setPriorite(Priorite priorite) { this.priorite = priorite; }
    public void definirPrioriteFinale(Priorite priorite) {
        if (priorite == null) throw new IllegalArgumentException("Priorité finale requise");
        this.priorite = priorite;
    }

    public StatutSignalement getStatut() { return statut; }
    public void setStatut(StatutSignalement statut) {
        if (statut != null) this.statut = statut;
    }
    public void changerStatut(StatutSignalement nouveauStatut) {
        if (nouveauStatut == null) throw new IllegalArgumentException("Statut requis");
        this.statut = nouveauStatut;
        this.dateModification = LocalDateTime.now();
    }

    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) {
        if (latitude < -90 || latitude > 90) throw new IllegalArgumentException("Latitude hors bornes");
        this.latitude = latitude;
    }

    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) {
        if (longitude < -180 || longitude > 180) throw new IllegalArgumentException("Longitude hors bornes");
        this.longitude = longitude;
    }

    public String getAdresse() { return adresse; }
    public void setAdresse(String adresse) { this.adresse = adresse; }

    public boolean isCreeAnonymement() { return creeAnonymement; }
    public void setCreeAnonymement(boolean creeAnonymement) { this.creeAnonymement = creeAnonymement; }

    public Long getIdService() { return idService; }
    public void setIdService(Long idService) { this.idService = idService; }

    public String getServiceNom() { return serviceNom; }
    public void setServiceNom(String serviceNom) { this.serviceNom = serviceNom; }

    public Duration calculerDureeDepuisCreation() {
        return Duration.between(dateCreation, LocalDateTime.now());
    }

    @Override
    public boolean peutEtreValide() {
        return statut == StatutSignalement.EN_ATTENTE_VALIDATION;
    }

    @Override
    public void valider() {
        if (!peutEtreValide()) {
            throw new IllegalStateException("Seul un signalement EN_ATTENTE_VALIDATION peut être validé");
        }
        this.statut = StatutSignalement.VALIDE;
        this.dateDecision = LocalDateTime.now();
        this.dateModification = this.dateDecision;
    }

    @Override
    public void rejeter() {
        if (!peutEtreValide()) {
            throw new IllegalStateException("Seul un signalement EN_ATTENTE_VALIDATION peut être rejeté");
        }
        this.statut = StatutSignalement.REJETE;
        this.dateDecision = LocalDateTime.now();
        this.dateModification = this.dateDecision;
    }
}
