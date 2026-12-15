package tn.civitrack.dao;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import tn.civitrack.service.SecurityUtil;

/**
 * Initializes the local embedded H2 fallback database on first launch without
 * ever wiping or overwriting existing user data on subsequent runs.
 */
final class H2DatabaseInitializer {
    private static final String SCHEMA_RESOURCE = "/db/h2/01_CiviTrack_Schema_H2.sql";

    private H2DatabaseInitializer() {}

    static void initializeIfNeeded(Connection conn) throws SQLException {
        boolean previousAutoCommit = conn.getAutoCommit();
        try {
            conn.setAutoCommit(true);
            applySchema(conn);

            conn.setAutoCommit(false);
            if (isDatabaseEmpty(conn)) {
                seedInitialData(conn);
            }
            conn.commit();
        } catch (SQLException | RuntimeException ex) {
            try {
                if (!conn.getAutoCommit()) {
                    conn.rollback();
                }
            } catch (SQLException rollbackEx) {
                ex.addSuppressed(rollbackEx);
            }
            throw ex;
        } finally {
            try {
                conn.setAutoCommit(previousAutoCommit);
            } catch (SQLException ignored) {
            }
        }
    }

    private static void applySchema(Connection conn) throws SQLException {
        String script = loadSchemaScript();
        StringBuilder current = new StringBuilder();
        try (Statement st = conn.createStatement()) {
            for (String line : script.split("\n")) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("--")) {
                    continue;
                }
                current.append(line).append('\n');
                if (trimmed.endsWith(";")) {
                    String sql = current.toString().trim();
                    if (sql.endsWith(";")) {
                        sql = sql.substring(0, sql.length() - 1);
                    }
                    if (!sql.isBlank()) {
                        st.execute(sql);
                    }
                    current.setLength(0);
                }
            }
            String trailing = current.toString().trim();
            if (!trailing.isBlank()) {
                st.execute(trailing);
            }
        }
    }

    private static String loadSchemaScript() throws SQLException {
        try (InputStream is = H2DatabaseInitializer.class.getResourceAsStream(SCHEMA_RESOURCE)) {
            if (is == null) {
                throw new SQLException("H2 schema resource not found: " + SCHEMA_RESOURCE);
            }
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line).append('\n');
                }
                return sb.toString();
            }
        } catch (IOException ioe) {
            throw new SQLException("Unable to read H2 schema resource: " + ioe.getMessage(), ioe);
        }
    }

    private static boolean isDatabaseEmpty(Connection conn) throws SQLException {
        return countRows(conn, "zone_geographique") == 0
            && countRows(conn, "service") == 0
            && countRows(conn, "utilisateur") == 0;
    }

    private static long countRows(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            return rs.next() ? rs.getLong(1) : 0L;
        }
    }

    private static void seedInitialData(Connection conn) throws SQLException {
        // 1. Zones géographiques
        long govTunis = insertZone(conn, null, "Gouvernorat de Tunis", "GOUVERNORAT", "1000",
            "Gouvernorat principal de la capitale");
        long munTunis = insertZone(conn, govTunis, "Municipalité de Tunis", "MUNICIPALITE", "1001",
            "Arrondissement municipal central");
        long qLafayette = insertZone(conn, munTunis, "Centre-Ville / Lafayette", "QUARTIER", "1002",
            "Avenue Habib Bourguiba, Lafayette et Belvédère");
        long qMedina = insertZone(conn, munTunis, "Médina & Bab Bhar", "QUARTIER", "1006",
            "Secteur historique de la Médina et Bab Bhar");
        long munMarsa = insertZone(conn, govTunis, "Municipalité de La Marsa", "MUNICIPALITE", "2070",
            "Zone côtière nord-est");
        long qMenzah = insertZone(conn, munTunis, "El Menzah & Mutuelleville", "QUARTIER", "1082",
            "Quartier universitaire et résidentiel nord");

        List<Long> allZones = List.of(govTunis, munTunis, qLafayette, qMedina, munMarsa, qMenzah);

        // 2. Services municipaux + compétences + couverture
        long srvVoirie = insertService(conn, "Direction de la Voirie et Chaussées",
            "Réparation des chaussées, nids de poule, fissures et revêtement routier.",
            "voirie@tunis.civitrack.tn", "+216 71 100 201");
        long srvTrottoirs = insertService(conn, "Service Aménagement des Trottoirs",
            "Réfection des trottoirs, bordures et accessibilité piétonne.",
            "trottoirs@tunis.civitrack.tn", "+216 71 100 202");
        long srvPolice = insertService(conn, "Police Municipale & Régulation",
            "Libération des trottoirs occupés et contrôle du stationnement obstructif.",
            "police.municipale@tunis.civitrack.tn", "+216 71 100 203");

        insertCompetences(conn, srvVoirie, List.of("NID_DE_POULE", "FISSURE_CHAUSSEE", "DEGRADATION_CHAUSSEE"));
        insertCompetences(conn, srvTrottoirs, List.of("TROTTOIR_ENDOMMAGE", "DEGRADATION_CHAUSSEE"));
        insertCompetences(conn, srvPolice, List.of("OCCUPATION_ILLICITE_TROTTOIR", "STATIONNEMENT_OBSTRUCTIF"));

        insertServiceZones(conn, srvVoirie, allZones);
        insertServiceZones(conn, srvTrottoirs, List.of(munTunis, qLafayette, qMedina, qMenzah));
        insertServiceZones(conn, srvPolice, allZones);

        // 3. Comptes initiaux (avec vrais hashes PBKDF2)
        long citizenId = insertCitizen(conn, "Ben Ali", "Amira", "citoyen@civitrack.tn",
            "+216 55 210 100", "14 Rue de Palestine, Lafayette", SecurityUtil.hashPassword("citoyen123"));
        long agentVoirieId = insertEmployee(conn, "Gharbi", "Karim", "agent.voirie@civitrack.tn",
            "+216 71 100 301", SecurityUtil.hashPassword("agent123"),
            "AGT-VOI-042", "Chef d'équipe Voirie", LocalDate.of(2022, 3, 15), srvVoirie, "AGENT");
        insertEmployee(conn, "Mansouri", "Salma", "agent.police@civitrack.tn",
            "+216 71 100 305", SecurityUtil.hashPassword("agent123"),
            "AGT-POL-018", "Inspectrice Régulation Urbaine", LocalDate.of(2023, 1, 10), srvPolice, "AGENT");
        long adminId = insertEmployee(conn, "Khelifi", "Mehdi", "admin@civitrack.tn",
            "+216 71 100 001", SecurityUtil.hashPassword("admin123"),
            "ADM-CENTRAL-001", "Administrateur Central CiviTrack", LocalDate.of(2021, 9, 1), null, "ADMINISTRATEUR");

        // 4. Données initiales représentatives pour l'évaluation
        long sig1 = insertSignalement(conn, "CT-2026-0001", citizenId, qLafayette, false, null,
            "Nid de poule profond Avenue de la Liberté",
            "Affaissement important de la chaussée face au numéro 42, dangereux pour les deux-roues.",
            "NID_DE_POULE", "ELEVEE", "ELEVEE", "EN_COURS_INTERVENTION",
            36.8112, 10.1792, "42 Avenue de la Liberté, Lafayette");
        insertHistorique(conn, sig1, citizenId, null, "EN_ATTENTE_VALIDATION", "Création du signalement par le citoyen");
        insertHistorique(conn, sig1, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", "Validé avec priorité Élevée");
        insertHistorique(conn, sig1, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", "Affecté à la Direction de la Voirie et Chaussées");
        long aff1 = insertAffectation(conn, sig1, srvVoirie, adminId, "Rebouchage à chaud nécessaire");
        insertIntervention(conn, aff1, sig1, agentVoirieId, 180, "Équipe Voirie Alpha-1", "EN_COURS",
            "Découpe de la zone dégradée en cours", "Circulation maintenue sur une voie");
        insertHistorique(conn, sig1, agentVoirieId, "AFFECTE_AU_SERVICE_COMPETENT", "EN_COURS_INTERVENTION", "Intervention démarrée");

        long sig2 = insertSignalement(conn, "CT-2026-0002", citizenId, qMedina, false, null,
            "Trottoir effondré près de Bab Bhar",
            "Dalles descellées sur 4 mètres devant l'arrêt de bus, obligeant les piétons à descendre sur la route.",
            "TROTTOIR_ENDOMMAGE", "ELEVEE", "CRITIQUE", "VALIDE",
            36.7991, 10.1752, "Place de la Victoire, Bab Bhar");
        insertHistorique(conn, sig2, citizenId, null, "EN_ATTENTE_VALIDATION", "Création du signalement");
        insertHistorique(conn, sig2, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", "Priorité relevée à Critique");

        long sig3 = insertSignalement(conn, "CT-2026-0003", null, qMenzah, true,
            SecurityUtil.sha256TrackingCode("ANON5TEST8CODE2VALID"),
            "Nid de poule au carrefour El Menzah 1",
            "Trou profond sur la voie de droite à l'entrée du rond-point.",
            "NID_DE_POULE", "MOYENNE", null, "EN_ATTENTE_VALIDATION",
            36.8420, 10.1710, "Rond-point El Menzah 1");
        insertHistorique(conn, sig3, null, null, "EN_ATTENTE_VALIDATION", "Signalement anonyme");
    }

    private static long insertZone(Connection conn, Long parentId, String nom, String typeZone, String cp, String desc) throws SQLException {
        String sql = "INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            if (parentId == null) ps.setNull(1, Types.BIGINT);
            else ps.setLong(1, parentId);
            ps.setString(2, nom);
            ps.setString(3, typeZone);
            ps.setString(4, cp);
            ps.setString(5, desc);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static long insertService(Connection conn, String nom, String desc, String email, String tel) throws SQLException {
        String sql = "INSERT INTO service (nom, description, email, telephone, actif) VALUES (?, ?, ?, ?, TRUE)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, nom);
            ps.setString(2, desc);
            ps.setString(3, email);
            ps.setString(4, tel);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static void insertCompetences(Connection conn, long idService, List<String> types) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("INSERT INTO competence_service (id_service, type_probleme) VALUES (?, ?)")) {
            for (String type : types) {
                ps.setLong(1, idService);
                ps.setString(2, type);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static void insertServiceZones(Connection conn, long idService, List<Long> zoneIds) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("INSERT INTO service_zone (id_service, id_zone) VALUES (?, ?)")) {
            for (Long zid : zoneIds) {
                ps.setLong(1, idService);
                ps.setLong(2, zid);
                ps.addBatch();
            }
            ps.executeBatch();
        }
    }

    private static long insertCitizen(
        Connection conn, String nom, String prenom, String email, String tel, String adresse, String pwHash
    ) throws SQLException {
        long id = insertUserRow(conn, nom, prenom, email, tel, pwHash);
        String sql = "INSERT INTO citoyen (id_utilisateur, adresse, points, rayon_notification, notifications_in_app, notifications_email, notifications_sms) VALUES (?, ?, 145, 2.50, TRUE, TRUE, FALSE)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            ps.setString(2, adresse);
            ps.executeUpdate();
        }
        return id;
    }

    private static long insertEmployee(
        Connection conn, String nom, String prenom, String email, String tel, String pwHash,
        String matricule, String fonction, LocalDate dateRecrutement, Long idService, String typeEmploye
    ) throws SQLException {
        long id = insertUserRow(conn, nom, prenom, email, tel, pwHash);
        String empSql = "INSERT INTO employe (id_utilisateur, matricule, fonction, date_recrutement, id_service, type_employe) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(empSql)) {
            ps.setLong(1, id);
            ps.setString(2, matricule);
            ps.setString(3, fonction);
            ps.setDate(4, Date.valueOf(dateRecrutement));
            if (idService == null) ps.setNull(5, Types.BIGINT);
            else ps.setLong(5, idService);
            ps.setString(6, typeEmploye);
            ps.executeUpdate();
        }
        String subSql = "AGENT".equals(typeEmploye)
            ? "INSERT INTO agent (id_employe) VALUES (?)"
            : "INSERT INTO administrateur (id_employe) VALUES (?)";
        try (PreparedStatement ps = conn.prepareStatement(subSql)) {
            ps.setLong(1, id);
            ps.executeUpdate();
        }
        return id;
    }

    private static long insertUserRow(Connection conn, String nom, String prenom, String email, String tel, String pwHash) throws SQLException {
        String sql = "INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, actif) VALUES (?, ?, ?, ?, ?, TRUE)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, nom);
            ps.setString(2, prenom);
            ps.setString(3, email);
            ps.setString(4, tel);
            ps.setString(5, pwHash);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static long insertSignalement(
        Connection conn, String ref, Long idCitoyen, long idZone, boolean anon, String codeSuiviHash,
        String titre, String desc, String type, String prioSugg, String prio, String statut,
        double lat, double lng, String adresse
    ) throws SQLException {
        String sql = """
            INSERT INTO signalement (
                id_operation, reference, id_citoyen_lie, id_zone, id_signalement_original,
                code_suivi_hash, titre, description, type_probleme, priorite_suggeree,
                priorite, statut, latitude, longitude, adresse, cree_anonymement
            ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, UUID.randomUUID().toString());
            ps.setString(2, ref);
            if (idCitoyen == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, idCitoyen);
            ps.setLong(4, idZone);
            if (codeSuiviHash == null) ps.setNull(5, Types.CHAR);
            else ps.setString(5, codeSuiviHash);
            ps.setString(6, titre);
            ps.setString(7, desc);
            ps.setString(8, type);
            ps.setString(9, prioSugg);
            if (prio == null) ps.setNull(10, Types.VARCHAR);
            else ps.setString(10, prio);
            ps.setString(11, statut);
            ps.setDouble(12, lat);
            ps.setDouble(13, lng);
            ps.setString(14, adresse);
            ps.setBoolean(15, anon);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static void insertHistorique(
        Connection conn, long idSig, Long idUser, String ancien, String nouveau, String comment
    ) throws SQLException {
        String sql = "INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, commentaire) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSig);
            if (idUser == null) ps.setNull(2, Types.BIGINT);
            else ps.setLong(2, idUser);
            if (ancien == null) ps.setNull(3, Types.VARCHAR);
            else ps.setString(3, ancien);
            ps.setString(4, nouveau);
            ps.setString(5, comment);
            ps.executeUpdate();
        }
    }

    private static long insertAffectation(Connection conn, long idSig, long idSrv, long idAdmin, String comment) throws SQLException {
        String sql = "INSERT INTO affectation (id_signalement, id_service, id_administrateur, commentaire) VALUES (?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, idSig);
            ps.setLong(2, idSrv);
            ps.setLong(3, idAdmin);
            ps.setString(4, comment);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static void insertIntervention(
        Connection conn, long idAff, long idSig, long idAgent, int duree, String equipe,
        String statut, String descTravaux, String observation
    ) throws SQLException {
        String sql = """
            INSERT INTO intervention (
                id_affectation, id_signalement, id_agent_responsable,
                date_programmation, date_debut, duree_estimee, nom_equipe,
                statut, description_travaux, observation
            ) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idAff);
            ps.setLong(2, idSig);
            ps.setLong(3, idAgent);
            ps.setInt(4, duree);
            ps.setString(5, equipe);
            ps.setString(6, statut);
            ps.setString(7, descTravaux);
            ps.setString(8, observation);
            ps.executeUpdate();
        }
    }
}
