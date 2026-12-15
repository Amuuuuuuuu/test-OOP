package tn.civitrack.service;

import java.sql.SQLException;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeProbleme;

public class StatistiquesService {
    public record GlobalStats(
        long total,
        long enAttenteValidation,
        long enCoursTraitement,
        long resolus,
        Map<TypeProbleme, Long> parType
    ) {}

    private final SignalementDAO signalementDAO;
    private final TransactionManager tx;

    public StatistiquesService(SignalementDAO signalementDAO, TransactionManager tx) {
        this.signalementDAO = signalementDAO;
        this.tx = tx;
    }

    public GlobalStats calculerGlobales() throws SQLException {
        return tx.inTransaction(conn -> {
            List<Signalement> all = signalementDAO.listerTous(conn);
            Map<TypeProbleme, Long> parType = new EnumMap<>(TypeProbleme.class);
            for (TypeProbleme tp : TypeProbleme.values()) parType.put(tp, 0L);
            for (Signalement s : all) {
                parType.merge(s.getTypeProbleme(), 1L, Long::sum);
            }
            long pending = all.stream().filter(s -> s.getStatut() == StatutSignalement.EN_ATTENTE_VALIDATION).count();
            long resolved = all.stream().filter(s -> s.getStatut() == StatutSignalement.RESOLU).count();
            long inProgress = all.stream().filter(s ->
                s.getStatut() == StatutSignalement.VALIDE ||
                s.getStatut() == StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT ||
                s.getStatut() == StatutSignalement.INTERVENTION_PROGRAMMEE ||
                s.getStatut() == StatutSignalement.EN_COURS_INTERVENTION
            ).count();
            return new GlobalStats(all.size(), pending, inProgress, resolved, parType);
        });
    }
}
