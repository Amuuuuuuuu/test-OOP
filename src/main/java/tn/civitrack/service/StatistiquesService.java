package tn.civitrack.service;

import java.sql.SQLException;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutIntervention;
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

    public record ServiceStatsItem(
        long idService,
        String nom,
        boolean actif,
        long totalSignalements,
        long resolus,
        long totalInterventions,
        long interventionsTerminees,
        long interventionsEnCours
    ) {}

    private final SignalementDAO signalementDAO;
    private final ServiceDAO serviceDAO;
    private final InterventionDAO interventionDAO;
    private final TransactionManager tx;

    public StatistiquesService(SignalementDAO signalementDAO, TransactionManager tx) {
        this(signalementDAO, null, null, tx);
    }

    public StatistiquesService(
        SignalementDAO signalementDAO,
        ServiceDAO serviceDAO,
        InterventionDAO interventionDAO,
        TransactionManager tx
    ) {
        this.signalementDAO = signalementDAO;
        this.serviceDAO = serviceDAO;
        this.interventionDAO = interventionDAO;
        this.tx = tx;
    }

    public GlobalStats calculerGlobales() throws SQLException {
        return tx.inTransaction(conn -> buildGlobalStats(signalementDAO.listerTous(conn)));
    }

    public Map<String, Object> calculerGlobalesDetaillees() throws SQLException {
        return tx.inTransaction(conn -> {
            List<Signalement> all = signalementDAO.listerTous(conn);
            GlobalStats base = buildGlobalStats(all);

            Map<StatutSignalement, Long> parStatut = new EnumMap<>(StatutSignalement.class);
            for (StatutSignalement st : StatutSignalement.values()) parStatut.put(st, 0L);
            for (Signalement s : all) parStatut.merge(s.getStatut(), 1L, Long::sum);

            Map<Priorite, Long> parPriorite = new EnumMap<>(Priorite.class);
            for (Priorite p : Priorite.values()) parPriorite.put(p, 0L);
            for (Signalement s : all) {
                Priorite p = s.getPriorite() != null ? s.getPriorite() : s.getPrioriteSuggeree();
                if (p != null) parPriorite.merge(p, 1L, Long::sum);
            }

            List<ServiceStatsItem> parService = new ArrayList<>();
            if (serviceDAO != null) {
                for (Service srv : serviceDAO.listerTous(conn)) {
                    long totalSrv = all.stream()
                        .filter(s -> s.getIdService() != null && s.getIdService() == srv.getId())
                        .count();
                    long resolusSrv = all.stream()
                        .filter(s -> s.getIdService() != null && s.getIdService() == srv.getId()
                            && s.getStatut() == StatutSignalement.RESOLU)
                        .count();
                    long totalInt = 0;
                    long termInt = 0;
                    long runInt = 0;
                    if (interventionDAO != null) {
                        List<Intervention> ints = interventionDAO.listerParService(srv.getId(), conn);
                        totalInt = ints.size();
                        termInt = ints.stream().filter(i -> i.getStatut() == StatutIntervention.TERMINEE).count();
                        runInt = ints.stream().filter(i -> i.getStatut() == StatutIntervention.EN_COURS).count();
                    }
                    parService.add(new ServiceStatsItem(
                        srv.getId(), srv.getNom(), srv.isActif(),
                        totalSrv, resolusSrv, totalInt, termInt, runInt
                    ));
                }
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("total", base.total());
            out.put("enAttenteValidation", base.enAttenteValidation());
            out.put("enCoursTraitement", base.enCoursTraitement());
            out.put("resolus", base.resolus());
            out.put("parType", base.parType());
            out.put("parStatut", parStatut);
            out.put("parPriorite", parPriorite);
            out.put("parService", parService);
            return out;
        });
    }

    private GlobalStats buildGlobalStats(List<Signalement> all) {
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
    }
}
