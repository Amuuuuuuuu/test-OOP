package tn.civitrack.service;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.List;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.Agent;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutIntervention;
import tn.civitrack.model.enums.StatutSignalement;

public class InterventionService {
    private final SignalementDAO signalementDAO;
    private final AffectationDAO affectationDAO;
    private final InterventionDAO interventionDAO;
    private final TransactionManager tx;

    public InterventionService(
        SignalementDAO signalementDAO,
        AffectationDAO affectationDAO,
        InterventionDAO interventionDAO,
        TransactionManager tx
    ) {
        this.signalementDAO = signalementDAO;
        this.affectationDAO = affectationDAO;
        this.interventionDAO = interventionDAO;
        this.tx = tx;
    }

    public Intervention programmerIntervention(
        long idSignalement,
        LocalDateTime date,
        int dureeMinutes,
        String nomEquipe,
        String observation,
        Agent agent
    ) throws SQLException {
        return tx.inTransaction(conn -> {
            Affectation aff = verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = new Intervention();
            i.setIdAffectation(aff.getId());
            i.setIdSignalement(idSignalement);
            i.setIdAgentResponsable(agent.getId());
            i.setDateProgrammation(date);
            i.setDureeEstimee(dureeMinutes);
            i.setNomEquipe(nomEquipe);
            i.enregistrerTravaux(null, observation);
            interventionDAO.creer(i, conn);
            synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention programmée", conn);
            return i;
        });
    }

    public void demarrerIntervention(long idSignalement, long idIntervention, Agent agent) throws SQLException {
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.demarrerIntervention();
            interventionDAO.mettreAJourEtat(i, conn);
            synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention démarrée", conn);
            return null;
        });
    }

    public void reporterIntervention(long idSignalement, long idIntervention, LocalDateTime nouvelleDate, String motif, Agent agent) throws SQLException {
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.reporterIntervention(nouvelleDate, motif);
            interventionDAO.mettreAJourEtat(i, conn);
            synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention reportée", conn);
            return null;
        });
    }

    public void annulerIntervention(long idSignalement, long idIntervention, String motif, String travauxPartiels, Agent agent) throws SQLException {
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            if (travauxPartiels != null) i.enregistrerTravaux(travauxPartiels, i.getObservation());
            i.annulerIntervention(motif);
            interventionDAO.mettreAJourEtat(i, conn);
            synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention annulée", conn);
            return null;
        });
    }

    public void terminerIntervention(long idSignalement, long idIntervention, String descriptionTravaux, String observation, Agent agent) throws SQLException {
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.enregistrerTravaux(descriptionTravaux, observation);
            i.terminerIntervention();
            interventionDAO.mettreAJourEtat(i, conn);
            // Terminer une intervention ne passe JAMAIS automatiquement le Signalement à RESOLU
            synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention terminée — en attente de décision de résolution", conn);
            return null;
        });
    }

    public static StatutSignalement calculerStatutAgrege(List<Intervention> interventions) {
        boolean anyRunning = interventions.stream().anyMatch(i -> i.getStatut() == StatutIntervention.EN_COURS);
        if (anyRunning) return StatutSignalement.EN_COURS_INTERVENTION;
        boolean anyPlanned = interventions.stream().anyMatch(i -> i.getStatut() == StatutIntervention.PLANIFIEE || i.getStatut() == StatutIntervention.REPORTEE);
        if (anyPlanned) return StatutSignalement.INTERVENTION_PROGRAMMEE;
        return StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT;
    }

    private void synchroniserStatutSignalement(long idSignalement, long actorId, String commentaire, Connection conn) throws SQLException {
        Signalement sig = signalementDAO.trouverParId(idSignalement, conn)
            .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
        List<Intervention> list = interventionDAO.listerParSignalement(idSignalement, conn);
        StatutSignalement cible = calculerStatutAgrege(list);
        if (sig.getStatut() != cible) {
            StatutSignalement ancien = sig.getStatut();
            sig.changerStatut(cible);
            signalementDAO.mettreAJourStatutEtPriorite(sig, conn);

            HistoriqueStatut h = new HistoriqueStatut();
            h.setIdSignalement(idSignalement);
            h.setIdUtilisateur(actorId);
            h.setAncienStatut(ancien);
            h.setNouveauStatut(cible);
            h.setCommentaire(commentaire);
            signalementDAO.enregistrerHistorique(h, conn);
        }
    }

    private Affectation verifierAccesAgent(long idSignalement, Agent agent, Connection conn) throws SQLException {
        if (agent == null || agent.getIdService() == null) {
            throw new SecurityException("Agent ou service invalide");
        }
        Affectation aff = affectationDAO.trouverActiveParSignalement(idSignalement, conn)
            .orElseThrow(() -> new IllegalStateException("Aucune affectation active sur ce signalement"));
        if (aff.getIdService() != agent.getIdService()) {
            throw new SecurityException("Un agent ne peut intervenir que sur les dossiers de son Service");
        }
        return aff;
    }

    private Intervention trouver(long idSignalement, long idIntervention, Connection conn) throws SQLException {
        return interventionDAO.listerParSignalement(idSignalement, conn).stream()
            .filter(i -> i.getId() == idIntervention)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Intervention introuvable"));
    }
}
