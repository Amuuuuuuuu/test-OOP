package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeProbleme;

public class JdbcSignalementDAO implements SignalementDAO {
    private static final String SELECT_BASE = """
        SELECT id_signalement, id_operation, reference, id_citoyen_lie, id_zone,
               id_signalement_original, code_suivi_hash, titre, description,
               date_creation, date_modification, date_decision, type_probleme,
               priorite_suggeree, priorite, statut, latitude, longitude, adresse, cree_anonymement
        FROM signalement
        """;

    private Signalement mapRow(ResultSet rs) throws SQLException {
        Signalement s = new Signalement();
        s.setId(rs.getLong("id_signalement"));
        s.setIdOperation(UUID.fromString(rs.getString("id_operation")));
        s.setReference(rs.getString("reference"));
        long citoyen = rs.getLong("id_citoyen_lie");
        s.setIdCitoyenLie(rs.wasNull() ? null : citoyen);
        s.setIdZone(rs.getLong("id_zone"));
        long orig = rs.getLong("id_signalement_original");
        s.setIdSignalementOriginal(rs.wasNull() ? null : orig);
        s.setCreeAnonymement(rs.getBoolean("cree_anonymement"));
        s.setCodeSuiviHash(rs.getString("code_suivi_hash"));
        s.setTitre(rs.getString("titre"));
        s.modifierDescription(rs.getString("description"));
        s.setDateCreation(rs.getTimestamp("date_creation").toLocalDateTime());
        s.setDateModification(rs.getTimestamp("date_modification").toLocalDateTime());
        Timestamp dtDec = rs.getTimestamp("date_decision");
        s.setDateDecision(dtDec != null ? dtDec.toLocalDateTime() : null);
        s.setTypeProbleme(TypeProbleme.valueOf(rs.getString("type_probleme")));
        s.setPrioriteSuggeree(Priorite.valueOf(rs.getString("priorite_suggeree")));
        String prio = rs.getString("priorite");
        if (prio != null) s.definirPrioriteFinale(Priorite.valueOf(prio));
        s.changerStatut(StatutSignalement.valueOf(rs.getString("statut")));
        s.setLatitude(rs.getDouble("latitude"));
        s.setLongitude(rs.getDouble("longitude"));
        s.setAdresse(rs.getString("adresse"));
        return s;
    }

    @Override
    public Optional<Signalement> trouverParId(long id, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_BASE + " WHERE id_signalement = ?")) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        }
    }

    @Override
    public Optional<Signalement> trouverParIdOperation(UUID idOperation, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_BASE + " WHERE id_operation = ?")) {
            ps.setString(1, idOperation.toString());
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        }
    }

    @Override
    public Optional<Signalement> trouverParReference(String reference, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_BASE + " WHERE reference = ?")) {
            ps.setString(1, reference);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        }
    }

    @Override
    public List<Signalement> listerPublics(Connection conn) throws SQLException {
        String sql = SELECT_BASE + " WHERE statut NOT IN ('EN_ATTENTE_VALIDATION','REJETE','DOUBLON') ORDER BY date_creation DESC";
        try (PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            List<Signalement> list = new ArrayList<>();
            while (rs.next()) list.add(mapRow(rs));
            return list;
        }
    }

    @Override
    public List<Signalement> listerParCitoyen(long idCitoyen, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_BASE + " WHERE id_citoyen_lie = ? ORDER BY date_creation DESC")) {
            ps.setLong(1, idCitoyen);
            try (ResultSet rs = ps.executeQuery()) {
                List<Signalement> list = new ArrayList<>();
                while (rs.next()) list.add(mapRow(rs));
                return list;
            }
        }
    }

    @Override
    public List<Signalement> listerParService(long idService, Connection conn) throws SQLException {
        String sql = """
            SELECT s.id_signalement, s.id_operation, s.reference, s.id_citoyen_lie, s.id_zone,
                   s.id_signalement_original, s.code_suivi_hash, s.titre, s.description,
                   s.date_creation, s.date_modification, s.date_decision, s.type_probleme,
                   s.priorite_suggeree, s.priorite, s.statut, s.latitude, s.longitude, s.adresse, s.cree_anonymement
            FROM signalement s
            JOIN affectation a ON a.id_signalement = s.id_signalement AND a.date_fin IS NULL
            WHERE a.id_service = ?
            ORDER BY s.date_creation DESC
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idService);
            try (ResultSet rs = ps.executeQuery()) {
                List<Signalement> list = new ArrayList<>();
                while (rs.next()) list.add(mapRow(rs));
                return list;
            }
        }
    }

    @Override
    public List<Signalement> listerTous(Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_BASE + " ORDER BY date_creation DESC");
             ResultSet rs = ps.executeQuery()) {
            List<Signalement> list = new ArrayList<>();
            while (rs.next()) list.add(mapRow(rs));
            return list;
        }
    }

    @Override
    public long enregistrer(Signalement s, Connection conn) throws SQLException {
        String sql = """
            INSERT INTO signalement (
                id_operation, reference, id_citoyen_lie, id_zone, id_signalement_original,
                code_suivi_hash, titre, description, type_probleme, priorite_suggeree,
                priorite, statut, latitude, longitude, adresse, cree_anonymement
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, s.getIdOperation().toString());
            ps.setString(2, s.getReference());
            if (s.getIdCitoyenLie() == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, s.getIdCitoyenLie());
            ps.setLong(4, s.getIdZone());
            if (s.getIdSignalementOriginal() == null) ps.setNull(5, Types.BIGINT);
            else ps.setLong(5, s.getIdSignalementOriginal());
            if (s.getCodeSuiviHash() == null) ps.setNull(6, Types.CHAR);
            else ps.setString(6, s.getCodeSuiviHash());
            ps.setString(7, s.getTitre());
            ps.setString(8, s.getDescription());
            ps.setString(9, s.getTypeProbleme().name());
            ps.setString(10, s.getPrioriteSuggeree().name());
            if (s.getPriorite() == null) ps.setNull(11, Types.VARCHAR);
            else ps.setString(11, s.getPriorite().name());
            ps.setString(12, s.getStatut().name());
            ps.setDouble(13, s.getLatitude());
            ps.setDouble(14, s.getLongitude());
            ps.setString(15, s.getAdresse());
            ps.setBoolean(16, s.isCreeAnonymement());
            ps.executeUpdate();
            try (ResultSet keys = ps.getGeneratedKeys()) {
                if (keys.next()) {
                    long id = keys.getLong(1);
                    s.setId(id);
                    return id;
                }
            }
        }
        throw new SQLException("Impossible de récupérer id_signalement généré");
    }

    @Override
    public void mettreAJourStatutEtPriorite(Signalement s, Connection conn) throws SQLException {
        String sql = "UPDATE signalement SET statut = ?, priorite = ?, date_decision = ? WHERE id_signalement = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, s.getStatut().name());
            if (s.getPriorite() == null) ps.setNull(2, Types.VARCHAR);
            else ps.setString(2, s.getPriorite().name());
            if (s.getDateDecision() == null) ps.setNull(3, Types.TIMESTAMP);
            else ps.setTimestamp(3, Timestamp.valueOf(s.getDateDecision()));
            ps.setLong(4, s.getId());
            ps.executeUpdate();
        }
    }

    @Override
    public void lierCitoyen(long idSignalement, long idCitoyen, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE signalement SET id_citoyen_lie = ? WHERE id_signalement = ?")) {
            ps.setLong(1, idCitoyen);
            ps.setLong(2, idSignalement);
            ps.executeUpdate();
        }
    }

    @Override
    public void enregistrerReponses(long idSignalement, List<ReponseQuestionnaire> reponses, Connection conn) throws SQLException {
        String sql = "INSERT INTO reponse_questionnaire (id_signalement, code_question, valeur_reponse) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            for (ReponseQuestionnaire r : reponses) {
                ps.setLong(1, idSignalement);
                ps.setString(2, r.getCodeQuestion());
                ps.setString(3, r.getValeurReponse());
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    @Override
    public void enregistrerHistorique(HistoriqueStatut h, Connection conn) throws SQLException {
        String sql = "INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, commentaire) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, h.getIdSignalement());
            if (h.getIdUtilisateur() == null) ps.setNull(2, Types.BIGINT);
            else ps.setLong(2, h.getIdUtilisateur());
            if (h.getAncienStatut() == null) ps.setNull(3, Types.VARCHAR);
            else ps.setString(3, h.getAncienStatut().name());
            ps.setString(4, h.getNouveauStatut().name());
            ps.setString(5, h.getCommentaire());
            ps.executeUpdate();
        }
    }

    @Override
    public List<HistoriqueStatut> listerHistorique(long idSignalement, Connection conn) throws SQLException {
        String sql = "SELECT id_historique, id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire FROM historique_statut WHERE id_signalement = ? ORDER BY date_modification ASC";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                List<HistoriqueStatut> list = new ArrayList<>();
                while (rs.next()) {
                    HistoriqueStatut h = new HistoriqueStatut();
                    h.setId(rs.getLong("id_historique"));
                    h.setIdSignalement(rs.getLong("id_signalement"));
                    long u = rs.getLong("id_utilisateur");
                    h.setIdUtilisateur(rs.wasNull() ? null : u);
                    String anc = rs.getString("ancien_statut");
                    h.setAncienStatut(anc != null ? StatutSignalement.valueOf(anc) : null);
                    h.setNouveauStatut(StatutSignalement.valueOf(rs.getString("nouveau_statut")));
                    h.setDateModification(rs.getTimestamp("date_modification").toLocalDateTime());
                    h.setCommentaire(rs.getString("commentaire"));
                    list.add(h);
                }
                return list;
            }
        }
    }

    @Override
    public void ajouterConfirmation(long idSignalement, long idCitoyen, String commentaire, Connection conn) throws SQLException {
        String sql = "INSERT INTO confirmation (id_signalement, id_citoyen, commentaire, active) VALUES (?, ?, ?, TRUE)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            ps.setLong(2, idCitoyen);
            ps.setString(3, commentaire);
            ps.executeUpdate();
        }
    }

    @Override
    public void ajouterCommentaire(long idSignalement, long idUtilisateur, String contenu, Connection conn) throws SQLException {
        String sql = "INSERT INTO commentaire (id_signalement, id_utilisateur, contenu) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            ps.setLong(2, idUtilisateur);
            ps.setString(3, contenu);
            ps.executeUpdate();
        }
    }

    @Override
    public void marquerDoublon(long idSignalement, long idOriginal, Connection conn) throws SQLException {
        String sql = "UPDATE signalement SET statut = 'DOUBLON', id_signalement_original = ?, date_decision = CURRENT_TIMESTAMP WHERE id_signalement = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idOriginal);
            ps.setLong(2, idSignalement);
            ps.executeUpdate();
        }
    }

    @Override
    public boolean acquerirVerrouTentative(String nomVerrou, Connection conn) throws SQLException {
        if (DatabaseConnection.isH2Connection(conn)) {
            return true;
        }
        try (PreparedStatement ps = conn.prepareStatement("SELECT GET_LOCK(?, 0)")) {
            ps.setString(1, nomVerrou);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() && rs.getInt(1) == 1;
            }
        }
    }

    @Override
    public void libererVerrouTentative(String nomVerrou, Connection conn) throws SQLException {
        if (DatabaseConnection.isH2Connection(conn)) {
            return;
        }
        try (PreparedStatement ps = conn.prepareStatement("SELECT RELEASE_LOCK(?)")) {
            ps.setString(1, nomVerrou);
            ps.executeQuery();
        }
    }

    @Override
    public List<java.util.Map<String, Object>> listerCommentairesDetail(long idSignalement, Connection conn) throws SQLException {
        String sql = """
            SELECT c.id_commentaire, c.id_signalement, c.id_utilisateur, c.contenu, c.date_creation,
                   u.prenom, u.nom, COALESCE(e.type_employe, 'CITOYEN') AS role_auteur
            FROM commentaire c
            JOIN utilisateur u ON u.id_utilisateur = c.id_utilisateur
            LEFT JOIN employe e ON e.id_utilisateur = u.id_utilisateur
            WHERE c.id_signalement = ?
            ORDER BY c.date_creation ASC
            """;
        List<java.util.Map<String, Object>> list = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    java.util.Map<String, Object> m = new java.util.LinkedHashMap<>();
                    m.put("id", rs.getLong("id_commentaire"));
                    m.put("idSignalement", rs.getLong("id_signalement"));
                    m.put("idUtilisateur", rs.getLong("id_utilisateur"));
                    m.put("contenu", rs.getString("contenu"));
                    Timestamp ts = rs.getTimestamp("date_creation");
                    m.put("dateCreation", ts != null ? ts.toLocalDateTime() : null);
                    m.put("auteurNom", (rs.getString("prenom") + " " + rs.getString("nom")).trim());
                    m.put("roleAuteur", rs.getString("role_auteur"));
                    list.add(m);
                }
            }
        }
        return list;
    }

    @Override
    public int compterConfirmationsActives(long idSignalement, Connection conn) throws SQLException {
        String sql = "SELECT COUNT(*) FROM confirmation WHERE id_signalement = ? AND active = TRUE";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getInt(1) : 0;
            }
        }
    }

    @Override
    public boolean citoyenAConfirme(long idSignalement, long idCitoyen, Connection conn) throws SQLException {
        String sql = "SELECT 1 FROM confirmation WHERE id_signalement = ? AND id_citoyen = ? AND active = TRUE LIMIT 1";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            ps.setLong(2, idCitoyen);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    @Override
    public List<ReponseQuestionnaire> listerReponses(long idSignalement, Connection conn) throws SQLException {
        String sql = "SELECT code_question, valeur_reponse FROM reponse_questionnaire WHERE id_signalement = ? ORDER BY id_reponse ASC";
        List<ReponseQuestionnaire> list = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(new ReponseQuestionnaire(rs.getString("code_question"), rs.getString("valeur_reponse")));
                }
            }
        }
        return list;
    }
}
