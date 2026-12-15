package tn.civitrack.dao;

import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import tn.civitrack.service.SecurityUtil;

/**
 * Idempotent, non-destructive development data seeder compatible with both
 * MySQL 8.4 (via stored procedure creer_employe) and embedded H2 fallback.
 *
 * Activated explicitly via -Dcivitrack.seed=development or CIVITRACK_SEED=development,
 * and invoked automatically on first launch of an empty local H2 fallback database.
 */
public final class DevelopmentSeeder {
    private DevelopmentSeeder() {}

    public static boolean isDevelopmentSeedingEnabled() {
        String prop = System.getProperty("civitrack.seed");
        String env = System.getenv("CIVITRACK_SEED");
        String val = (prop != null && !prop.isBlank()) ? prop : env;
        if (val == null) return false;
        String norm = val.trim().toLowerCase();
        return "development".equals(norm) || "dev".equals(norm) || "true".equals(norm);
    }

    public static void main(String[] args) throws SQLException {
        DatabaseConnection.initialize();
        try (Connection conn = DatabaseConnection.getConnection()) {
            boolean prevAuto = conn.getAutoCommit();
            conn.setAutoCommit(false);
            try {
                seedIfMissing(conn);
                conn.commit();
                System.out.println("[CiviTrack Seed] Jeu de données de développement vérifié/initialisé avec succès (" + DatabaseConnection.getActiveMode() + ").");
            } catch (SQLException | RuntimeException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(prevAuto);
            }
        }
    }

    public static void seedIfMissing(Connection conn) throws SQLException {
        LocalDateTime now = LocalDateTime.now();

        // 1. Zones géographiques (4 niveaux)
        long govTunis = ensureZone(conn, null, "Gouvernorat de Tunis", "GOUVERNORAT", "1000",
            "Gouvernorat principal de la capitale");
        long delMedina = ensureZone(conn, govTunis, "Délégation Tunis Médina", "DELEGATION", "1006",
            "Délégation historique centrale");
        long munTunis = ensureZone(conn, govTunis, "Municipalité de Tunis", "MUNICIPALITE", "1001",
            "Arrondissement municipal central");
        long qLafayette = ensureZone(conn, munTunis, "Centre-Ville / Lafayette", "QUARTIER", "1002",
            "Avenue Habib Bourguiba, Lafayette et Belvédère");
        long qMedina = ensureZone(conn, delMedina, "Médina & Bab Bhar", "QUARTIER", "1006",
            "Secteur historique de la Médina et Bab Bhar");
        long munMarsa = ensureZone(conn, govTunis, "Municipalité de La Marsa", "MUNICIPALITE", "2070",
            "Zone côtière nord-est");
        long qMenzah = ensureZone(conn, munTunis, "El Menzah & Mutuelleville", "QUARTIER", "1082",
            "Quartier universitaire et résidentiel nord");

        List<Long> allZones = List.of(govTunis, delMedina, munTunis, qLafayette, qMedina, munMarsa, qMenzah);

        // 2. Services municipaux, compétences & zones
        long srvVoirie = ensureService(conn, "Direction de la Voirie et Chaussées",
            "Réparation des chaussées, nids de poule, fissures et revêtement routier.",
            "voirie@tunis.civitrack.tn", "+216 71 100 201");
        long srvTrottoirs = ensureService(conn, "Service Aménagement des Trottoirs",
            "Réfection des trottoirs, bordures et accessibilité piétonne.",
            "trottoirs@tunis.civitrack.tn", "+216 71 100 202");
        long srvPolice = ensureService(conn, "Police Municipale & Régulation",
            "Libération des trottoirs occupés et contrôle du stationnement obstructif.",
            "police.municipale@tunis.civitrack.tn", "+216 71 100 203");
        long srvSignalisation = ensureService(conn, "Service Maintenance Signalisation & Chaussée",
            "Balisage d'urgence, sécurisation des carrefours et réfections légères.",
            "signalisation@tunis.civitrack.tn", "+216 71 100 204");

        ensureCompetence(conn, srvVoirie, "NID_DE_POULE", "Rebouchage à froid et à chaud des nids de poule");
        ensureCompetence(conn, srvVoirie, "FISSURE_CHAUSSEE", "Colmatage et étanchéité des fissures routières");
        ensureCompetence(conn, srvVoirie, "DEGRADATION_CHAUSSEE", "Réfection structurelle du corps de chaussée");
        ensureCompetence(conn, srvTrottoirs, "TROTTOIR_ENDOMMAGE", "Remplacement des dalles, bordures et rampes PMR");
        ensureCompetence(conn, srvTrottoirs, "DEGRADATION_CHAUSSEE", "Réfection ponctuelle en bordure de voirie");
        ensureCompetence(conn, srvPolice, "OCCUPATION_ILLICITE_TROTTOIR", "Libération du domaine public piéton");
        ensureCompetence(conn, srvPolice, "STATIONNEMENT_OBSTRUCTIF", "Verbalisation et enlèvement des véhicules gênants");
        ensureCompetence(conn, srvSignalisation, "DEGRADATION_CHAUSSEE", "Balisage sécurisé des zones dégradées");
        ensureCompetence(conn, srvSignalisation, "TROTTOIR_ENDOMMAGE", "Pose de barrières de protection piétonne");

        for (long zid : allZones) {
            ensureServiceZone(conn, srvVoirie, zid);
            ensureServiceZone(conn, srvPolice, zid);
        }
        for (long zid : List.of(delMedina, munTunis, qLafayette, qMedina, qMenzah)) {
            ensureServiceZone(conn, srvTrottoirs, zid);
        }
        for (long zid : List.of(govTunis, munTunis, qLafayette, munMarsa)) {
            ensureServiceZone(conn, srvSignalisation, zid);
        }

        // 3. Comptes Utilisateurs
        long adminId = ensureAdmin(conn, "Khelifi", "Mehdi", "admin@civitrack.tn",
            "+216 71 100 001", SecurityUtil.hashPassword("admin123"),
            "ADM-CENTRAL-001", "Administrateur Central CiviTrack", LocalDate.of(2021, 9, 1));

        long agentVoirieId = ensureAgent(conn, "Gharbi", "Karim", "agent.voirie@civitrack.tn",
            "+216 71 100 301", SecurityUtil.hashPassword("agent123"),
            "AGT-VOI-042", "Chef d'équipe Voirie", LocalDate.of(2022, 3, 15), srvVoirie);
        long agentPoliceId = ensureAgent(conn, "Mansouri", "Salma", "agent.police@civitrack.tn",
            "+216 71 100 305", SecurityUtil.hashPassword("agent123"),
            "AGT-POL-018", "Inspectrice Régulation Urbaine", LocalDate.of(2023, 1, 10), srvPolice);
        long agentTrottoirsId = ensureAgent(conn, "Jaziri", "Nabil", "agent.trottoirs@civitrack.tn",
            "+216 71 100 312", SecurityUtil.hashPassword("agent123"),
            "AGT-TRT-011", "Conducteur Travaux Trottoirs", LocalDate.of(2023, 6, 1), srvTrottoirs);

        long cit1 = ensureCitizen(conn, "Ben Ali", "Amira", "citoyen@civitrack.tn",
            "+216 55 210 100", "14 Rue de Palestine, Lafayette", SecurityUtil.hashPassword("citoyen123"),
            145, 2.50, true, true, false);
        long cit2 = ensureCitizen(conn, "Tounsi", "Karim", "karim.tounsi@civitrack.tn",
            "+216 52 840 220", "8 Avenue Jugurtha, Mutuelleville", SecurityUtil.hashPassword("citoyen123"),
            85, 1.50, true, false, false);
        long cit3 = ensureCitizen(conn, "Bouazizi", "Ines", "ines.bouazizi@civitrack.tn",
            "+216 50 412 330", "22 Avenue Habib Bourguiba, Tunis", SecurityUtil.hashPassword("citoyen123"),
            40, 3.00, true, true, false);

        // 4. Signalements (8 statuts, 6 types, anonymes & doublon)
        long sig1 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111101", "CT-2026-0001",
            cit1, qLafayette, null, false, null,
            "Nid de poule profond Avenue de la Liberté",
            "Affaissement important de la chaussée face au numéro 42, dangereux pour les deux-roues et provocant des freinages brusques.",
            now.minusHours(96), now.minusHours(72),
            "NID_DE_POULE", "ELEVEE", "ELEVEE", "EN_COURS_INTERVENTION",
            36.8112, 10.1792, "42 Avenue de la Liberté, Lafayette");

        long sig2 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111102", "CT-2026-0002",
            cit1, qMedina, null, false, null,
            "Trottoir effondré près de Bab Bhar",
            "Dalles descellées sur 4 mètres devant l'arrêt de bus, obligeant les piétons à descendre sur la chaussée.",
            now.minusHours(64), now.minusHours(48),
            "TROTTOIR_ENDOMMAGE", "ELEVEE", "CRITIQUE", "VALIDE",
            36.7991, 10.1752, "Place de la Victoire, Bab Bhar");

        long sig3 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111103", "CT-2026-0003",
            null, qMenzah, null, true, SecurityUtil.sha256TrackingCode("ANON5TEST2CODE3VALID"),
            "Nid de poule au carrefour El Menzah 1",
            "Trou profond sur la voie de droite à l'entrée du rond-point face au centre commercial.",
            now.minusHours(12), null,
            "NID_DE_POULE", "MOYENNE", null, "EN_ATTENTE_VALIDATION",
            36.8420, 10.1710, "Rond-point El Menzah 1");

        long sig4 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111104", "CT-2026-0004",
            cit1, qMenzah, null, false, null,
            "Fissure longitudinale devant le lycée El Menzah",
            "Fissure de plus de 6 mètres le long du passage piéton, risque d'infiltration d'eau.",
            now.minusHours(180), now.minusHours(12),
            "FISSURE_CHAUSSEE", "MOYENNE", "MOYENNE", "RESOLU",
            36.8355, 10.1765, "Avenue Jugurtha, Mutuelleville");

        long sig5 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111105", "CT-2026-0005",
            cit2, qMedina, null, false, null,
            "Bordure de trottoir descellée Rue Mongi Slim",
            "Pavés instables sur le trottoir nord devant l'école primaire.",
            now.minusHours(54), now.minusHours(36),
            "TROTTOIR_ENDOMMAGE", "ELEVEE", "CRITIQUE", "INTERVENTION_PROGRAMMEE",
            36.7978, 10.1724, "19 Rue Mongi Slim, Médina");

        long sig6 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111106", "CT-2026-0006",
            null, qLafayette, null, true, SecurityUtil.sha256TrackingCode("CIVI7TRACK2ANON3XYZ4"),
            "Occupation illicite du trottoir par terrasse non autorisée",
            "Installation de tables et barrières métalliques bloquant entièrement le passage piéton sur Rue du Maroc.",
            now.minusHours(48), now.minusHours(30),
            "OCCUPATION_ILLICITE_TROTTOIR", "MOYENNE", "ELEVEE", "AFFECTE_AU_SERVICE_COMPETENT",
            36.8054, 10.1835, "18 Rue du Maroc, Centre-Ville");

        long sig7 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111107", "CT-2026-0007",
            cit1, munMarsa, null, false, null,
            "Dégradation sévère de chaussée à La Marsa Corniche",
            "Bitume arraché sur toute la largeur de la voie droite suite aux intempéries.",
            now.minusHours(36), now.minusHours(20),
            "DEGRADATION_CHAUSSEE", "CRITIQUE", "CRITIQUE", "AFFECTE_AU_SERVICE_COMPETENT",
            36.8785, 10.3260, "Boulevard de la Corniche, La Marsa");

        long sig8 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111108", "CT-2026-0008",
            cit2, qLafayette, null, false, null,
            "Stationnement obstructif récurrent devant accès pompiers",
            "Véhicules utilitaires garés en double file bloquant la sortie de secours et le trottoir.",
            now.minusHours(150), now.minusHours(24),
            "STATIONNEMENT_OBSTRUCTIF", "ELEVEE", "ELEVEE", "RESOLU",
            36.8031, 10.1782, "Rue de Marseille, Tunis");

        long sig9 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111109", "CT-2026-0009",
            cit3, qLafayette, null, false, null,
            "Livraison ponctuelle de chantier déjà terminée",
            "Camion stationné temporairement avec autorisation municipale expirée.",
            now.minusHours(80), now.minusHours(70),
            "STATIONNEMENT_OBSTRUCTIF", "FAIBLE", null, "REJETE",
            36.8012, 10.1815, "Avenue de Paris, Tunis");

        long sig10 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111110", "CT-2026-0010",
            cit3, qLafayette, sig1, false, null,
            "Trou chaussée face au 42 Avenue de la Liberté",
            "Signalement doublon du même nid de poule devant le numéro 42 Avenue de la Liberté.",
            now.minusHours(70), now.minusHours(65),
            "NID_DE_POULE", "ELEVEE", null, "DOUBLON",
            36.81125, 10.17925, "42 Avenue de la Liberté, Lafayette");

        long sig11 = ensureSignalement(conn, "11111111-1111-4111-8111-111111111111", "CT-2026-0011",
            cit2, qLafayette, null, false, null,
            "Affaissement chaussée devant clinique Lafayette",
            "Reprise de voirie signalée suite à un affaissement réapparu après premières pluies.",
            now.minusHours(120), now.minusHours(10),
            "DEGRADATION_CHAUSSEE", "ELEVEE", "ELEVEE", "VALIDE",
            36.8140, 10.1801, "Rue du Liban, Lafayette");

        // 5. Réponses Questionnaire
        ensureReponses(conn, sig1, "RALENTISSEMENT", "ELEVE", "AXE_PASSANT", "MOYENNE");
        ensureReponses(conn, sig2, "VOIE_BLOQUEE", "ELEVE", "ZONE_SENSIBLE", "IMPORTANTE");
        ensureReponses(conn, sig3, "RALENTISSEMENT", "MODERE", "AXE_PASSANT", "PONCTUELLE");
        ensureReponses(conn, sig4, "AUCUN_IMPACT_MAJEUR", "MODERE", "ZONE_SENSIBLE", "IMPORTANTE");
        ensureReponses(conn, sig5, "RALENTISSEMENT", "ELEVE", "ZONE_SENSIBLE", "MOYENNE");
        ensureReponses(conn, sig6, "VOIE_BLOQUEE", "MODERE", "AXE_PASSANT", "MOYENNE");
        ensureReponses(conn, sig7, "VOIE_BLOQUEE", "ELEVE", "ZONE_SENSIBLE", "IMPORTANTE");
        ensureReponses(conn, sig8, "VOIE_BLOQUEE", "ELEVE", "ZONE_SENSIBLE", "PONCTUELLE");
        ensureReponses(conn, sig9, "AUCUN_IMPACT_MAJEUR", "NON", "NON", "PONCTUELLE");
        ensureReponses(conn, sig10, "RALENTISSEMENT", "ELEVE", "AXE_PASSANT", "MOYENNE");
        ensureReponses(conn, sig11, "RALENTISSEMENT", "ELEVE", "ZONE_SENSIBLE", "MOYENNE");

        // 6. Affectations
        long aff1 = ensureAffectation(conn, sig1, srvVoirie, adminId, now.minusHours(68), null, "Rebouchage à chaud nécessaire");
        long aff4 = ensureAffectation(conn, sig4, srvVoirie, adminId, now.minusHours(130), now.minusHours(12), "Colmatage fissure lycée");
        long aff5 = ensureAffectation(conn, sig5, srvTrottoirs, adminId, now.minusHours(32), null, "Sécurisation urgente accès école");
        long aff6 = ensureAffectation(conn, sig6, srvPolice, adminId, now.minusHours(24), null, "Vérifier autorisation domaine public");
        long aff7 = ensureAffectation(conn, sig7, srvVoirie, adminId, now.minusHours(18), null, "Inspection et réfection urgente Corniche");
        long aff8 = ensureAffectation(conn, sig8, srvPolice, adminId, now.minusHours(120), now.minusHours(24), "Dégagement accès secours");
        ensureAffectation(conn, sig11, srvVoirie, adminId, now.minusHours(90), now.minusHours(10), "Clôturée suite contestation acceptée — réaffectation requise");

        // 7. Interventions (tous les 5 statuts)
        long int1 = ensureIntervention(conn, aff1, sig1, agentVoirieId, now.minusHours(24), now.minusHours(8),
            null, null, null, 180, "Équipe Voirie Alpha-1", "EN_COURS",
            "Découpe de la zone dégradée et préparation du lit de pose en cours.", "Circulation maintenue sur une voie.");
        long int4 = ensureIntervention(conn, aff4, sig4, agentVoirieId, now.minusHours(90), now.minusHours(40),
            now.minusHours(24), null, null, 120, "Équipe Voirie Beta-2", "TERMINEE",
            "Nettoyage haute pression et scellement bitumineux à chaud sur 6,5 mètres.", "Passage piéton sécurisé et rouvert.");
        ensureIntervention(conn, aff5, sig5, agentTrottoirsId, now.plusHours(24), null,
            null, null, null, 240, "Équipe Maçonnerie Urbaine", "PLANIFIEE",
            null, "Dalles et mortier commandés.");
        ensureIntervention(conn, aff5, sig5, agentTrottoirsId, now.plusHours(48), null,
            null, null, null, 90, "Équipe Trottoirs Pré-Visite", "REPORTEE",
            null, "Reportée pour livraison complète des bordures.");
        ensureIntervention(conn, aff6, sig6, agentPoliceId, now.minusHours(18), null,
            null, now.minusHours(12), "Patrouille redéployée sur urgence circulation avenue Bourguiba",
            60, "Patrouille Régulation Centre", "ANNULEE", null, "À reprogrammer sur créneau du soir.");
        long int7 = ensureIntervention(conn, aff7, sig7, agentVoirieId, now.minusHours(10), now.minusHours(6),
            now.minusHours(2), null, null, 150, "Équipe Voirie Nord", "TERMINEE",
            "Reprise en enrobé à chaud et réfection de la bande de roulement sur 8 m².", "Prêt pour examen de résolution par l'administrateur.");
        ensureIntervention(conn, aff8, sig8, agentPoliceId, now.minusHours(40), now.minusHours(36),
            now.minusHours(30), null, null, 60, "Brigade Stationnement Nord", "TERMINEE",
            "Verbalisation, mise en fourrière de deux véhicules et pose de potelets préventifs.", "Accès secours dégagé.");

        // 8. Historique des statuts
        if (!hasHistory(conn, sig1)) {
            insertHistory(conn, sig1, cit1, null, "EN_ATTENTE_VALIDATION", now.minusHours(96), "Création citoyen");
            insertHistory(conn, sig1, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(72), "Validé avec priorité Élevée");
            insertHistory(conn, sig1, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(68), "Affecté à la Direction de la Voirie et Chaussées");
            insertHistory(conn, sig1, agentVoirieId, "AFFECTE_AU_SERVICE_COMPETENT", "INTERVENTION_PROGRAMMEE", now.minusHours(24), "Intervention programmée pour Équipe Voirie Alpha-1");
            insertHistory(conn, sig1, agentVoirieId, "INTERVENTION_PROGRAMMEE", "EN_COURS_INTERVENTION", now.minusHours(8), "Démarrage des travaux sur site");
        }
        if (!hasHistory(conn, sig2)) {
            insertHistory(conn, sig2, cit1, null, "EN_ATTENTE_VALIDATION", now.minusHours(64), "Création citoyen");
            insertHistory(conn, sig2, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(48), "Priorité relevée à Critique (zone piétonne dense)");
        }
        if (!hasHistory(conn, sig3)) {
            insertHistory(conn, sig3, null, null, "EN_ATTENTE_VALIDATION", now.minusHours(12), "Création anonyme");
        }
        if (!hasHistory(conn, sig4)) {
            insertHistory(conn, sig4, cit1, null, "EN_ATTENTE_VALIDATION", now.minusHours(180), "Création citoyen");
            insertHistory(conn, sig4, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(140), "Validé priorité Moyenne");
            insertHistory(conn, sig4, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(130), "Affecté à la Direction de la Voirie et Chaussées");
            insertHistory(conn, sig4, agentVoirieId, "AFFECTE_AU_SERVICE_COMPETENT", "INTERVENTION_PROGRAMMEE", now.minusHours(90), "Intervention programmée");
            insertHistory(conn, sig4, agentVoirieId, "INTERVENTION_PROGRAMMEE", "EN_COURS_INTERVENTION", now.minusHours(40), "Intervention démarrée");
            insertHistory(conn, sig4, agentVoirieId, "EN_COURS_INTERVENTION", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(24), "Intervention terminée — en attente de décision de résolution");
            insertHistory(conn, sig4, adminId, "AFFECTE_AU_SERVICE_COMPETENT", "RESOLU", now.minusHours(12), "Résolution confirmée par l'administrateur");
        }
        if (!hasHistory(conn, sig5)) {
            insertHistory(conn, sig5, cit2, null, "EN_ATTENTE_VALIDATION", now.minusHours(54), "Création citoyen");
            insertHistory(conn, sig5, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(36), "Validé priorité Critique");
            insertHistory(conn, sig5, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(32), "Affecté au Service Aménagement des Trottoirs");
            insertHistory(conn, sig5, agentTrottoirsId, "AFFECTE_AU_SERVICE_COMPETENT", "INTERVENTION_PROGRAMMEE", now.minusHours(20), "Intervention programmée");
        }
        if (!hasHistory(conn, sig6)) {
            insertHistory(conn, sig6, null, null, "EN_ATTENTE_VALIDATION", now.minusHours(48), "Création anonyme");
            insertHistory(conn, sig6, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(30), "Validé priorité Élevée");
            insertHistory(conn, sig6, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(24), "Affecté à Police Municipale & Régulation");
        }
        if (!hasHistory(conn, sig7)) {
            insertHistory(conn, sig7, cit1, null, "EN_ATTENTE_VALIDATION", now.minusHours(36), "Création citoyen");
            insertHistory(conn, sig7, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(20), "Validé priorité Critique");
            insertHistory(conn, sig7, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(18), "Affecté à la Voirie");
            insertHistory(conn, sig7, agentVoirieId, "AFFECTE_AU_SERVICE_COMPETENT", "EN_COURS_INTERVENTION", now.minusHours(6), "Intervention démarrée");
            insertHistory(conn, sig7, agentVoirieId, "EN_COURS_INTERVENTION", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(2), "Intervention terminée — en attente de décision de résolution");
        }
        if (!hasHistory(conn, sig8)) {
            insertHistory(conn, sig8, cit2, null, "EN_ATTENTE_VALIDATION", now.minusHours(150), "Création citoyen");
            insertHistory(conn, sig8, adminId, "EN_ATTENTE_VALIDATION", "VALIDE", now.minusHours(130), "Validé");
            insertHistory(conn, sig8, adminId, "VALIDE", "AFFECTE_AU_SERVICE_COMPETENT", now.minusHours(120), "Affecté à Police Municipale");
            insertHistory(conn, sig8, adminId, "AFFECTE_AU_SERVICE_COMPETENT", "RESOLU", now.minusHours(24), "Résolution confirmée");
        }
        if (!hasHistory(conn, sig9)) {
            insertHistory(conn, sig9, cit3, null, "EN_ATTENTE_VALIDATION", now.minusHours(80), "Création citoyen");
            insertHistory(conn, sig9, adminId, "EN_ATTENTE_VALIDATION", "REJETE", now.minusHours(70), "Chantier muni d'une autorisation temporaire déjà clôturée.");
        }
        if (!hasHistory(conn, sig10)) {
            insertHistory(conn, sig10, cit3, null, "EN_ATTENTE_VALIDATION", now.minusHours(70), "Création citoyen");
            insertHistory(conn, sig10, adminId, "EN_ATTENTE_VALIDATION", "DOUBLON", now.minusHours(65), "Doublon du signalement CT-2026-0001");
        }
        if (!hasHistory(conn, sig11)) {
            insertHistory(conn, sig11, cit2, null, "EN_ATTENTE_VALIDATION", now.minusHours(120), "Création citoyen");
            insertHistory(conn, sig11, adminId, "EN_ATTENTE_VALIDATION", "RESOLU", now.minusHours(50), "Première résolution");
            insertHistory(conn, sig11, adminId, "RESOLU", "VALIDE", now.minusHours(10), "Réouvert suite à contestation citoyenne acceptée");
        }

        // 9. Contestations (3 statuts)
        ensureContestation(conn, sig4, cit1,
            "Le colmatage a déjà cédé sur 2 mètres côté nord après la pluie d'hier matin.",
            now.minusHours(6), "EN_ATTENTE", null, null, null);
        ensureContestation(conn, sig8, cit2,
            "Un véhicule était arrêté devant la borne pendant 3 minutes ce matin.",
            now.minusHours(20), "REJETEE",
            "Potelets conformes et accès secours dégagé lors du contrôle terrain. Signalement maintenu résolu.",
            adminId, now.minusHours(14));
        ensureContestation(conn, sig11, cit2,
            "Affaissement toujours présent devant l'entrée des ambulances.",
            now.minusHours(36), "ACCEPTEE",
            "Contestation justifiée : reprise structurelle requise. Dossier réouvert au statut VALIDE.",
            adminId, now.minusHours(10));

        // 10. Confirmations & Commentaires
        ensureConfirmation(conn, sig1, cit2, "Danger réel pour les deux-roues le soir.");
        ensureConfirmation(conn, sig1, cit3, "Toujours visible ce matin.");
        ensureConfirmation(conn, sig2, cit2, "Passage très difficile pour les personnes âgées.");

        ensureCommentaire(conn, sig1, cit2, "Une voiture a endommagé sa jante hier soir à cet endroit.", now.minusHours(40));
        ensureCommentaire(conn, sig1, agentVoirieId, "Équipe sur place ce matin, balisage posé.", now.minusHours(7));
        ensureCommentaire(conn, sig7, agentVoirieId, "Travaux achevés et compactés. En attente de validation finale par l'administration.", now.minusHours(2));

        // 11. Notifications
        ensureNotification(conn, cit1, sig1, int1,
            "Intervention démarrée sur CT-2026-0001",
            "L'Équipe Voirie Alpha-1 a démarré les travaux Avenue de la Liberté.",
            now.minusHours(8), null, "CHANGEMENT_STATUT");
        ensureNotification(conn, cit1, sig4, int4,
            "Signalement CT-2026-0004 résolu",
            "L'administrateur central a confirmé la résolution du signalement à Mutuelleville.",
            now.minusHours(12), now.minusHours(10), "RESOLUTION");
        ensureNotification(conn, agentVoirieId, sig7, null,
            "Nouvelle affectation — CT-2026-0007",
            "Le signalement critique de La Marsa Corniche a été affecté à votre service.",
            now.minusHours(18), null, "AFFECTATION");
        ensureNotification(conn, agentPoliceId, sig6, null,
            "Nouvelle affectation — CT-2026-0006",
            "Occupation illicite de trottoir Rue du Maroc affectée à la Police Municipale.",
            now.minusHours(24), null, "AFFECTATION");
        ensureNotification(conn, adminId, sig4, null,
            "Nouvelle contestation sur CT-2026-0004",
            "Amira Ben Ali conteste la résolution : colmatage dégradé après la pluie.",
            now.minusHours(6), null, "CONTESTATION");
        ensureNotification(conn, adminId, sig7, int7,
            "Intervention terminée sur CT-2026-0007",
            "La Voirie a terminé l'intervention à La Marsa Corniche. Examen de résolution requis.",
            now.minusHours(2), null, "CHANGEMENT_STATUT");
    }

    private static long ensureZone(Connection conn, Long parentId, String nom, String typeZone, String cp, String desc) throws SQLException {
        Long existing = findLong(conn, "SELECT id_zone FROM zone_geographique WHERE nom = ?", ps -> ps.setString(1, nom));
        if (existing != null) return existing;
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

    private static long ensureService(Connection conn, String nom, String desc, String email, String tel) throws SQLException {
        Long existing = findLong(conn, "SELECT id_service FROM service WHERE nom = ?", ps -> ps.setString(1, nom));
        if (existing != null) return existing;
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

    private static void ensureCompetence(Connection conn, long idService, String typeProbleme, String desc) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_competence FROM competence_service WHERE id_service = ? AND type_probleme = ?",
            ps -> { ps.setLong(1, idService); ps.setString(2, typeProbleme); });
        if (existing != null) return;
        try (PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO competence_service (id_service, type_probleme, description) VALUES (?, ?, ?)")) {
            ps.setLong(1, idService);
            ps.setString(2, typeProbleme);
            ps.setString(3, desc);
            ps.executeUpdate();
        }
    }

    private static void ensureServiceZone(Connection conn, long idService, long idZone) throws SQLException {
        Long existing = findLong(conn,
            "SELECT 1 FROM service_zone WHERE id_service = ? AND id_zone = ?",
            ps -> { ps.setLong(1, idService); ps.setLong(2, idZone); });
        if (existing != null) return;
        try (PreparedStatement ps = conn.prepareStatement("INSERT INTO service_zone (id_service, id_zone) VALUES (?, ?)")) {
            ps.setLong(1, idService);
            ps.setLong(2, idZone);
            ps.executeUpdate();
        }
    }

    private static long ensureCitizen(
        Connection conn, String nom, String prenom, String email, String tel, String adresse, String pwHash,
        int points, double rayon, boolean inApp, boolean emailPref, boolean sms
    ) throws SQLException {
        Long existing = findLong(conn, "SELECT id_utilisateur FROM utilisateur WHERE email = ?", ps -> ps.setString(1, email));
        if (existing != null) return existing;
        long id = insertUserRow(conn, nom, prenom, email, tel, pwHash);
        String sql = "INSERT INTO citoyen (id_utilisateur, adresse, points, rayon_notification, notifications_in_app, notifications_email, notifications_sms) VALUES (?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            ps.setString(2, adresse);
            ps.setInt(3, points);
            ps.setDouble(4, rayon);
            ps.setBoolean(5, inApp);
            ps.setBoolean(6, emailPref);
            ps.setBoolean(7, sms);
            ps.executeUpdate();
        }
        return id;
    }

    private static long ensureAdmin(
        Connection conn, String nom, String prenom, String email, String tel, String pwHash,
        String matricule, String fonction, LocalDate dateRecrutement
    ) throws SQLException {
        Long existing = findLong(conn, "SELECT id_employe FROM administrateur", ps -> {});
        if (existing != null) return existing;
        Long byEmail = findLong(conn, "SELECT id_utilisateur FROM utilisateur WHERE email = ?", ps -> ps.setString(1, email));
        if (byEmail != null) return byEmail;
        return insertEmployeCompat(conn, nom, prenom, email, tel, pwHash, matricule, fonction, dateRecrutement, null, "ADMINISTRATEUR");
    }

    private static long ensureAgent(
        Connection conn, String nom, String prenom, String email, String tel, String pwHash,
        String matricule, String fonction, LocalDate dateRecrutement, long idService
    ) throws SQLException {
        Long existing = findLong(conn, "SELECT id_utilisateur FROM utilisateur WHERE email = ?", ps -> ps.setString(1, email));
        if (existing != null) return existing;
        return insertEmployeCompat(conn, nom, prenom, email, tel, pwHash, matricule, fonction, dateRecrutement, idService, "AGENT");
    }

    private static long insertEmployeCompat(
        Connection conn, String nom, String prenom, String email, String tel, String pwHash,
        String matricule, String fonction, LocalDate dateRecrutement, Long idService, String typeEmploye
    ) throws SQLException {
        if (!DatabaseConnection.isH2Connection(conn)) {
            try (CallableStatement cs = conn.prepareCall("{CALL creer_employe(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)}")) {
                cs.setString(1, nom);
                cs.setString(2, prenom);
                cs.setString(3, email);
                cs.setString(4, tel);
                cs.setString(5, pwHash);
                cs.setString(6, matricule);
                cs.setString(7, fonction);
                cs.setDate(8, Date.valueOf(dateRecrutement));
                if (idService == null) cs.setNull(9, Types.BIGINT);
                else cs.setLong(9, idService);
                cs.setString(10, typeEmploye);
                try (ResultSet rs = cs.executeQuery()) {
                    if (rs.next()) {
                        return rs.getLong("id_utilisateur_cree");
                    }
                }
            }
            throw new SQLException("creer_employe n'a pas retourné d'identifiant");
        }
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

    private static long ensureSignalement(
        Connection conn, String idOp, String ref, Long idCitoyen, long idZone, Long idOriginal,
        boolean anon, String codeSuiviHash, String titre, String desc,
        LocalDateTime dateCreation, LocalDateTime dateDecision,
        String type, String prioSugg, String prio, String statut,
        double lat, double lng, String adresse
    ) throws SQLException {
        Long existing = findLong(conn, "SELECT id_signalement FROM signalement WHERE reference = ?", ps -> ps.setString(1, ref));
        if (existing != null) return existing;
        String sql = """
            INSERT INTO signalement (
                id_operation, reference, id_citoyen_lie, id_zone, id_signalement_original,
                code_suivi_hash, titre, description, date_creation, date_modification, date_decision,
                type_probleme, priorite_suggeree, priorite, statut, latitude, longitude, adresse, cree_anonymement
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, idOp);
            ps.setString(2, ref);
            if (idCitoyen == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, idCitoyen);
            ps.setLong(4, idZone);
            if (idOriginal == null) ps.setNull(5, Types.BIGINT);
            else ps.setLong(5, idOriginal);
            if (codeSuiviHash == null) ps.setNull(6, Types.CHAR);
            else ps.setString(6, codeSuiviHash);
            ps.setString(7, titre);
            ps.setString(8, desc);
            ps.setTimestamp(9, Timestamp.valueOf(dateCreation));
            ps.setTimestamp(10, Timestamp.valueOf(dateCreation));
            if (dateDecision == null) ps.setNull(11, Types.TIMESTAMP);
            else ps.setTimestamp(11, Timestamp.valueOf(dateDecision));
            ps.setString(12, type);
            ps.setString(13, prioSugg);
            if (prio == null) ps.setNull(14, Types.VARCHAR);
            else ps.setString(14, prio);
            ps.setString(15, statut);
            ps.setDouble(16, lat);
            ps.setDouble(17, lng);
            ps.setString(18, adresse);
            ps.setBoolean(19, anon);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static void ensureReponses(
        Connection conn, long idSig, String qCirc, String qDanger, String qProx, String qEtendue
    ) throws SQLException {
        ensureSingleReponse(conn, idSig, "Q_CIRCULATION", qCirc);
        ensureSingleReponse(conn, idSig, "Q_DANGER_IMMEDIAT", qDanger);
        ensureSingleReponse(conn, idSig, "Q_PROXIMITE_ETABLISSEMENT", qProx);
        ensureSingleReponse(conn, idSig, "Q_ETENDUE", qEtendue);
    }

    private static void ensureSingleReponse(Connection conn, long idSig, String code, String val) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_reponse FROM reponse_questionnaire WHERE id_signalement = ? AND code_question = ?",
            ps -> { ps.setLong(1, idSig); ps.setString(2, code); });
        if (existing != null) return;
        try (PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO reponse_questionnaire (id_signalement, code_question, valeur_reponse) VALUES (?, ?, ?)")) {
            ps.setLong(1, idSig);
            ps.setString(2, code);
            ps.setString(3, val);
            ps.executeUpdate();
        }
    }

    private static long ensureAffectation(
        Connection conn, long idSig, long idSrv, long idAdmin,
        LocalDateTime dateAff, LocalDateTime dateFin, String comment
    ) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_affectation FROM affectation WHERE id_signalement = ? ORDER BY id_affectation DESC",
            ps -> ps.setLong(1, idSig));
        if (existing != null) return existing;
        String sql = "INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, idSig);
            ps.setLong(2, idSrv);
            ps.setLong(3, idAdmin);
            ps.setTimestamp(4, Timestamp.valueOf(dateAff));
            if (dateFin == null) ps.setNull(5, Types.TIMESTAMP);
            else ps.setTimestamp(5, Timestamp.valueOf(dateFin));
            ps.setString(6, comment);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static long ensureIntervention(
        Connection conn, long idAff, long idSig, long idAgent,
        LocalDateTime dateProg, LocalDateTime dateDebut, LocalDateTime dateFin,
        LocalDateTime dateAnn, String motifAnn,
        int duree, String equipe, String statut, String descTravaux, String observation
    ) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_intervention FROM intervention WHERE id_signalement = ? AND nom_equipe = ?",
            ps -> { ps.setLong(1, idSig); ps.setString(2, equipe); });
        if (existing != null) return existing;
        String sql = """
            INSERT INTO intervention (
                id_affectation, id_signalement, id_agent_responsable,
                date_programmation, date_debut, date_fin, date_annulation, motif_annulation,
                duree_estimee, nom_equipe, statut, description_travaux, observation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, idAff);
            ps.setLong(2, idSig);
            ps.setLong(3, idAgent);
            ps.setTimestamp(4, Timestamp.valueOf(dateProg));
            if (dateDebut == null) ps.setNull(5, Types.TIMESTAMP); else ps.setTimestamp(5, Timestamp.valueOf(dateDebut));
            if (dateFin == null) ps.setNull(6, Types.TIMESTAMP); else ps.setTimestamp(6, Timestamp.valueOf(dateFin));
            if (dateAnn == null) ps.setNull(7, Types.TIMESTAMP); else ps.setTimestamp(7, Timestamp.valueOf(dateAnn));
            if (motifAnn == null) ps.setNull(8, Types.VARCHAR); else ps.setString(8, motifAnn);
            ps.setInt(9, duree);
            ps.setString(10, equipe);
            ps.setString(11, statut);
            if (descTravaux == null) ps.setNull(12, Types.VARCHAR); else ps.setString(12, descTravaux);
            if (observation == null) ps.setNull(13, Types.VARCHAR); else ps.setString(13, observation);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                rs.next();
                return rs.getLong(1);
            }
        }
    }

    private static boolean hasHistory(Connection conn, long idSig) throws SQLException {
        return findLong(conn, "SELECT id_historique FROM historique_statut WHERE id_signalement = ?",
            ps -> ps.setLong(1, idSig)) != null;
    }

    private static void insertHistory(
        Connection conn, long idSig, Long idUser, String ancien, String nouveau, LocalDateTime date, String comment
    ) throws SQLException {
        String sql = "INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSig);
            if (idUser == null) ps.setNull(2, Types.BIGINT); else ps.setLong(2, idUser);
            if (ancien == null) ps.setNull(3, Types.VARCHAR); else ps.setString(3, ancien);
            ps.setString(4, nouveau);
            ps.setTimestamp(5, Timestamp.valueOf(date));
            ps.setString(6, comment);
            ps.executeUpdate();
        }
    }

    private static void ensureContestation(
        Connection conn, long idSig, long idCit, String motif, LocalDateTime dateCreation,
        String statut, String decision, Long idAdmin, LocalDateTime dateDecision
    ) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_contestation FROM contestation WHERE id_signalement = ? AND id_citoyen = ? AND statut_contestation = ?",
            ps -> { ps.setLong(1, idSig); ps.setLong(2, idCit); ps.setString(3, statut); });
        if (existing != null) return;
        String sql = "INSERT INTO contestation (id_signalement, id_citoyen, motif, date_creation, statut_contestation, decision_admin, id_administrateur_decision, date_decision) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSig);
            ps.setLong(2, idCit);
            ps.setString(3, motif);
            ps.setTimestamp(4, Timestamp.valueOf(dateCreation));
            ps.setString(5, statut);
            if (decision == null) ps.setNull(6, Types.VARCHAR); else ps.setString(6, decision);
            if (idAdmin == null) ps.setNull(7, Types.BIGINT); else ps.setLong(7, idAdmin);
            if (dateDecision == null) ps.setNull(8, Types.TIMESTAMP); else ps.setTimestamp(8, Timestamp.valueOf(dateDecision));
            ps.executeUpdate();
        }
    }

    private static void ensureConfirmation(Connection conn, long idSig, long idCit, String comment) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_confirmation FROM confirmation WHERE id_signalement = ? AND id_citoyen = ?",
            ps -> { ps.setLong(1, idSig); ps.setLong(2, idCit); });
        if (existing != null) return;
        try (PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO confirmation (id_signalement, id_citoyen, commentaire, active) VALUES (?, ?, ?, TRUE)")) {
            ps.setLong(1, idSig);
            ps.setLong(2, idCit);
            ps.setString(3, comment);
            ps.executeUpdate();
        }
    }

    private static void ensureCommentaire(Connection conn, long idSig, long idUser, String contenu, LocalDateTime date) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_commentaire FROM commentaire WHERE id_signalement = ? AND id_utilisateur = ?",
            ps -> { ps.setLong(1, idSig); ps.setLong(2, idUser); });
        if (existing != null) return;
        try (PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO commentaire (id_signalement, id_utilisateur, contenu, date_creation) VALUES (?, ?, ?, ?)")) {
            ps.setLong(1, idSig);
            ps.setLong(2, idUser);
            ps.setString(3, contenu);
            ps.setTimestamp(4, Timestamp.valueOf(date));
            ps.executeUpdate();
        }
    }

    private static void ensureNotification(
        Connection conn, long idUser, Long idSig, Long idInt, String titre, String contenu,
        LocalDateTime dateCreation, LocalDateTime dateLecture, String type
    ) throws SQLException {
        Long existing = findLong(conn,
            "SELECT id_notification FROM notification WHERE id_utilisateur = ? AND titre = ?",
            ps -> { ps.setLong(1, idUser); ps.setString(2, titre); });
        if (existing != null) return;
        String sql = "INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPLICATION', 'ENVOYEE')";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idUser);
            if (idSig == null) ps.setNull(2, Types.BIGINT); else ps.setLong(2, idSig);
            if (idInt == null) ps.setNull(3, Types.BIGINT); else ps.setLong(3, idInt);
            ps.setString(4, titre);
            ps.setString(5, contenu);
            ps.setTimestamp(6, Timestamp.valueOf(dateCreation));
            ps.setTimestamp(7, Timestamp.valueOf(dateCreation));
            if (dateLecture == null) ps.setNull(8, Types.TIMESTAMP); else ps.setTimestamp(8, Timestamp.valueOf(dateLecture));
            ps.setString(9, type);
            ps.executeUpdate();
        }
    }

    @FunctionalInterface
    private interface ParamSetter {
        void bind(PreparedStatement ps) throws SQLException;
    }

    private static Long findLong(Connection conn, String sql, ParamSetter setter) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            setter.bind(ps);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getLong(1) : null;
            }
        }
    }
}
