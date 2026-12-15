package tn.civitrack.model;

import java.time.Duration;
import java.time.LocalDateTime;
import tn.civitrack.model.enums.StatutIntervention;

public class Intervention {
    private long id;
    private long idAffectation;
    private long idSignalement;
    private Long idAgentResponsable;
    private LocalDateTime dateProgrammation;
    private LocalDateTime dateDebut;
    private LocalDateTime dateFin;
    private LocalDateTime dateAnnulation;
    private String motifAnnulation;
    private int dureeEstimee;
    private String nomEquipe;
    private StatutIntervention statut = StatutIntervention.PLANIFIEE;
    private String descriptionTravaux;
    private String observation;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdAffectation() { return idAffectation; }
    public void setIdAffectation(long idAffectation) { this.idAffectation = idAffectation; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public Long getIdAgentResponsable() { return idAgentResponsable; }
    public void setIdAgentResponsable(Long idAgentResponsable) { this.idAgentResponsable = idAgentResponsable; }

    public LocalDateTime getDateProgrammation() { return dateProgrammation; }
    public void setDateProgrammation(LocalDateTime dateProgrammation) { this.dateProgrammation = dateProgrammation; }

    public LocalDateTime getDateDebut() { return dateDebut; }
    public void setDateDebut(LocalDateTime dateDebut) { this.dateDebut = dateDebut; }
    public LocalDateTime getDateFin() { return dateFin; }
    public void setDateFin(LocalDateTime dateFin) { this.dateFin = dateFin; }
    public LocalDateTime getDateAnnulation() { return dateAnnulation; }
    public void setDateAnnulation(LocalDateTime dateAnnulation) { this.dateAnnulation = dateAnnulation; }
    public String getMotifAnnulation() { return motifAnnulation; }
    public void setMotifAnnulation(String motifAnnulation) { this.motifAnnulation = motifAnnulation; }

    public int getDureeEstimee() { return dureeEstimee; }
    public void setDureeEstimee(int dureeEstimee) {
        if (dureeEstimee <= 0) throw new IllegalArgumentException("Durée estimée doit être > 0");
        this.dureeEstimee = dureeEstimee;
    }

    public String getNomEquipe() { return nomEquipe; }
    public void setNomEquipe(String nomEquipe) { this.nomEquipe = nomEquipe; }

    public StatutIntervention getStatut() { return statut; }
    public void setStatut(StatutIntervention statut) {
        if (statut != null) this.statut = statut;
    }
    public String getDescriptionTravaux() { return descriptionTravaux; }
    public void setDescriptionTravaux(String descriptionTravaux) { this.descriptionTravaux = descriptionTravaux; }
    public String getObservation() { return observation; }
    public void setObservation(String observation) { this.observation = observation; }

    public void demarrerIntervention() {
        if (statut != StatutIntervention.PLANIFIEE && statut != StatutIntervention.REPORTEE) {
            throw new IllegalStateException("Seule une intervention PLANIFIEE ou REPORTEE peut être démarrée");
        }
        this.statut = StatutIntervention.EN_COURS;
        this.dateDebut = LocalDateTime.now();
    }

    public void enregistrerTravaux(String description, String observation) {
        if (description != null) this.descriptionTravaux = description.trim();
        if (observation != null) this.observation = observation.trim();
    }

    public void terminerIntervention() {
        if (statut != StatutIntervention.EN_COURS) {
            throw new IllegalStateException("Seule une intervention EN_COURS peut être terminée");
        }
        if (descriptionTravaux == null || descriptionTravaux.isBlank()) {
            throw new IllegalStateException("La description des travaux est obligatoire avant de terminer");
        }
        this.statut = StatutIntervention.TERMINEE;
        this.dateFin = LocalDateTime.now();
    }

    public void reporterIntervention(LocalDateTime nouvelleDate, String motifOuObservation) {
        if (statut != StatutIntervention.PLANIFIEE && statut != StatutIntervention.REPORTEE) {
            throw new IllegalStateException("Seule une intervention PLANIFIEE ou REPORTEE peut être reportée");
        }
        if (motifOuObservation != null && !motifOuObservation.isBlank()) {
            this.observation = motifOuObservation.trim();
        }
        if (nouvelleDate != null) {
            this.dateProgrammation = nouvelleDate;
        }
        this.statut = StatutIntervention.REPORTEE;
    }

    public void annulerIntervention(String motif) {
        if (statut == StatutIntervention.TERMINEE || statut == StatutIntervention.ANNULEE) {
            throw new IllegalStateException("Intervention déjà terminée ou annulée");
        }
        if (motif == null || motif.isBlank()) {
            throw new IllegalArgumentException("Motif d'annulation obligatoire");
        }
        if (dateDebut != null && (descriptionTravaux == null || descriptionTravaux.isBlank())) {
            throw new IllegalStateException("Consigner les travaux partiels avant annulation d'une intervention démarrée");
        }
        this.statut = StatutIntervention.ANNULEE;
        this.dateAnnulation = LocalDateTime.now();
        this.motifAnnulation = motif.trim();
    }

    public Duration calculerDureeReelle() {
        if (dateDebut == null || dateFin == null) return Duration.ZERO;
        return Duration.between(dateDebut, dateFin);
    }

    public void hydraterEtat(
        StatutIntervention statut,
        LocalDateTime dateDebut,
        LocalDateTime dateFin,
        LocalDateTime dateAnnulation,
        String motifAnnulation
    ) {
        if (statut != null) this.statut = statut;
        this.dateDebut = dateDebut;
        this.dateFin = dateFin;
        this.dateAnnulation = dateAnnulation;
        this.motifAnnulation = motifAnnulation;
    }
}
