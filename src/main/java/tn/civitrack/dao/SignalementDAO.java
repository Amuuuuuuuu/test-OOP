package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutSignalement;

public interface SignalementDAO {
    Optional<Signalement> trouverParId(long id, Connection conn) throws SQLException;
    Optional<Signalement> trouverParIdOperation(UUID idOperation, Connection conn) throws SQLException;
    Optional<Signalement> trouverParReference(String reference, Connection conn) throws SQLException;
    List<Signalement> listerPublics(Connection conn) throws SQLException;
    List<Signalement> listerParCitoyen(long idCitoyen, Connection conn) throws SQLException;
    List<Signalement> listerParService(long idService, Connection conn) throws SQLException;
    List<Signalement> listerTous(Connection conn) throws SQLException;
    long enregistrer(Signalement signalement, Connection conn) throws SQLException;
    void mettreAJourStatutEtPriorite(Signalement signalement, Connection conn) throws SQLException;
    void lierCitoyen(long idSignalement, long idCitoyen, Connection conn) throws SQLException;
    void enregistrerReponses(long idSignalement, List<ReponseQuestionnaire> reponses, Connection conn) throws SQLException;
    void enregistrerHistorique(HistoriqueStatut historique, Connection conn) throws SQLException;
    List<HistoriqueStatut> listerHistorique(long idSignalement, Connection conn) throws SQLException;
    void ajouterConfirmation(long idSignalement, long idCitoyen, String commentaire, Connection conn) throws SQLException;
    void ajouterCommentaire(long idSignalement, long idUtilisateur, String contenu, Connection conn) throws SQLException;
    void marquerDoublon(long idSignalement, long idOriginal, Connection conn) throws SQLException;
    boolean acquerirVerrouTentative(String nomVerrou, Connection conn) throws SQLException;
    void libererVerrouTentative(String nomVerrou, Connection conn) throws SQLException;
    default List<Signalement> listerParStatut(StatutSignalement statut, Connection conn) throws SQLException {
        return listerTous(conn).stream().filter(s -> s.getStatut() == statut).toList();
    }
    default List<java.util.Map<String, Object>> listerCommentairesDetail(long idSignalement, Connection conn) throws SQLException {
        return List.of();
    }
    default int compterConfirmationsActives(long idSignalement, Connection conn) throws SQLException {
        return 0;
    }
    default boolean citoyenAConfirme(long idSignalement, long idCitoyen, Connection conn) throws SQLException {
        return false;
    }
    default List<ReponseQuestionnaire> listerReponses(long idSignalement, Connection conn) throws SQLException {
        return List.of();
    }
}
