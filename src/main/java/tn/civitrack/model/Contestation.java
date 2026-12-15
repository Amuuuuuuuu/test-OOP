package tn.civitrack.model;

import java.time.LocalDateTime;
import tn.civitrack.model.enums.StatutContestation;

public class Contestation {
    private long id;
    private long idSignalement;
    private long idCitoyen;
    private String motif;
    private LocalDateTime dateCreation = LocalDateTime.now();
    private StatutContestation statutContestation = StatutContestation.EN_ATTENTE;
    private String decisionAdmin;
    private Long idAdministrateurDecision;
    private LocalDateTime dateDecision;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public long getIdCitoyen() { return idCitoyen; }
    public void setIdCitoyen(long idCitoyen) { this.idCitoyen = idCitoyen; }

    public String getMotif() { return motif; }
    public void setMotif(String motif) { this.motif = motif; }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public StatutContestation getStatutContestation() { return statutContestation; }
    public void setStatutContestation(StatutContestation statutContestation) { this.statutContestation = statutContestation; }

    public String getDecisionAdmin() { return decisionAdmin; }
    public void setDecisionAdmin(String decisionAdmin) { this.decisionAdmin = decisionAdmin; }
    public Long getIdAdministrateurDecision() { return idAdministrateurDecision; }
    public void setIdAdministrateurDecision(Long idAdministrateurDecision) { this.idAdministrateurDecision = idAdministrateurDecision; }

    public LocalDateTime getDateDecision() { return dateDecision; }
    public void setDateDecision(LocalDateTime dateDecision) { this.dateDecision = dateDecision; }

    public boolean estEnAttente() {
        return statutContestation == StatutContestation.EN_ATTENTE;
    }

    public boolean estTraitee() {
        return statutContestation != StatutContestation.EN_ATTENTE;
    }

    public void accepter(String decision, long adminId) {
        if (!estEnAttente()) throw new IllegalStateException("Contestation déjà traitée");
        if (decision == null || decision.isBlank()) throw new IllegalArgumentException("Justification obligatoire");
        this.statutContestation = StatutContestation.ACCEPTEE;
        this.decisionAdmin = decision.trim();
        this.idAdministrateurDecision = adminId;
        this.dateDecision = LocalDateTime.now();
    }

    public void rejeter(String decision, long adminId) {
        if (!estEnAttente()) throw new IllegalStateException("Contestation déjà traitée");
        if (decision == null || decision.isBlank()) throw new IllegalArgumentException("Justification obligatoire");
        this.statutContestation = StatutContestation.REJETEE;
        this.decisionAdmin = decision.trim();
        this.idAdministrateurDecision = adminId;
        this.dateDecision = LocalDateTime.now();
    }

    public void hydraterDecision(String decisionAdmin, Long idAdministrateurDecision, LocalDateTime dateDecision) {
        this.decisionAdmin = decisionAdmin;
        this.idAdministrateurDecision = idAdministrateurDecision;
        this.dateDecision = dateDecision;
    }
}
