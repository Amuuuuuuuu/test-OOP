-- ============================================================================
-- CiviTrack - Jeu de données réaliste de développement (MySQL 8.4)
-- Fichier : Database/02_CiviTrack_Dev_Seed_MySQL.sql
--
-- Caractéristiques :
--   * Idempotent et non destructif : ne supprime/n'écrase aucune donnée existante.
--   * Compatible avec toutes les contraintes et triggers de 01_CiviTrack_Schema_MySQL.sql.
--   * Utilise CALL creer_employe(...) pour respecter l'invariant Employe/Agent/Admin.
--   * Hashes PBKDF2WithHmacSHA256 (100 000 itérations) identiques à SecurityUtil.java.
--
-- Comptes de test créés (si absents) :
--   * Admin     : admin@civitrack.tn            / admin123
--   * Citoyen 1 : citoyen@civitrack.tn          / citoyen123
--   * Citoyen 2 : karim.tounsi@civitrack.tn     / citoyen123
--   * Citoyen 3 : ines.bouazizi@civitrack.tn    / citoyen123
--   * Agent 1   : agent.voirie@civitrack.tn     / agent123
--   * Agent 2   : agent.police@civitrack.tn     / agent123
--   * Agent 3   : agent.trottoirs@civitrack.tn  / agent123
--
-- Codes de suivi anonymes (en clair pour tests UI) :
--   * CT-2026-0003 : ANON5TEST2CODE3VALID
--   * CT-2026-0006 : CIVI7TRACK2ANON3XYZ4
-- ============================================================================

USE civitrack;

DROP PROCEDURE IF EXISTS seed_civitrack_dev;

DELIMITER $$

CREATE PROCEDURE seed_civitrack_dev()
BEGIN
    -- Hashes PBKDF2WithHmacSHA256 (100000 itérations, sel 16 octets, clé 256 bits)
    DECLARE v_pw_admin   VARCHAR(255) DEFAULT '1ZDmZjSfEgKtF4ArXpC2dg==:Tpd0jlBbX+KnOybtpRFCWIu9O5acNGDcp4j9OjXe3RI=';
    DECLARE v_pw_citoyen VARCHAR(255) DEFAULT 'ReVLOXni/SmwY5FpLI2pLA==:8CZ/GkAW+ZYbmKQ+78PKWNBYRCIyYc5s9t98M6JYukI=';
    DECLARE v_pw_agent   VARCHAR(255) DEFAULT 'Hi/ybkXJdVpNMQIJhjqNDQ==:s+h9MOnnVpOziunU8tPcohYNM5dYb71otHJKFyAAQY8=';

    -- SHA-256 hex des codes de suivi normalisés [A-Z2-7]
    DECLARE v_hash_anon_03 CHAR(64) DEFAULT '0d154816bb281f3e11e5cb13d0dab403eb62e8bc95809b3ed6858b1c025291ea';
    DECLARE v_hash_anon_06 CHAR(64) DEFAULT 'c0495316bf853e06f35bb3067789f3b7ef0347d1bc49a1c73546153d6d35ebc0';

    -- IDs résolus dynamiquement (jamais supposés fixes)
    DECLARE v_z_gov_tunis BIGINT UNSIGNED;
    DECLARE v_z_del_medina BIGINT UNSIGNED;
    DECLARE v_z_mun_tunis BIGINT UNSIGNED;
    DECLARE v_z_q_lafayette BIGINT UNSIGNED;
    DECLARE v_z_q_medina BIGINT UNSIGNED;
    DECLARE v_z_mun_marsa BIGINT UNSIGNED;
    DECLARE v_z_q_menzah BIGINT UNSIGNED;

    DECLARE v_srv_voirie BIGINT UNSIGNED;
    DECLARE v_srv_trottoirs BIGINT UNSIGNED;
    DECLARE v_srv_police BIGINT UNSIGNED;
    DECLARE v_srv_signalisation BIGINT UNSIGNED;

    DECLARE v_admin_count INT DEFAULT 0;
    DECLARE v_id_admin BIGINT UNSIGNED;
    DECLARE v_id_cit1 BIGINT UNSIGNED;
    DECLARE v_id_cit2 BIGINT UNSIGNED;
    DECLARE v_id_cit3 BIGINT UNSIGNED;
    DECLARE v_id_agt_voirie BIGINT UNSIGNED;
    DECLARE v_id_agt_police BIGINT UNSIGNED;
    DECLARE v_id_agt_trottoirs BIGINT UNSIGNED;

    DECLARE v_sig1 BIGINT UNSIGNED;
    DECLARE v_sig2 BIGINT UNSIGNED;
    DECLARE v_sig3 BIGINT UNSIGNED;
    DECLARE v_sig4 BIGINT UNSIGNED;
    DECLARE v_sig5 BIGINT UNSIGNED;
    DECLARE v_sig6 BIGINT UNSIGNED;
    DECLARE v_sig7 BIGINT UNSIGNED;
    DECLARE v_sig8 BIGINT UNSIGNED;
    DECLARE v_sig9 BIGINT UNSIGNED;
    DECLARE v_sig10 BIGINT UNSIGNED;
    DECLARE v_sig11 BIGINT UNSIGNED;

    DECLARE v_aff1 BIGINT UNSIGNED;
    DECLARE v_aff4 BIGINT UNSIGNED;
    DECLARE v_aff5 BIGINT UNSIGNED;
    DECLARE v_aff6 BIGINT UNSIGNED;
    DECLARE v_aff7 BIGINT UNSIGNED;
    DECLARE v_aff8 BIGINT UNSIGNED;
    DECLARE v_aff11 BIGINT UNSIGNED;

    DECLARE v_int1 BIGINT UNSIGNED;
    DECLARE v_int4 BIGINT UNSIGNED;
    DECLARE v_int5 BIGINT UNSIGNED;
    DECLARE v_int7 BIGINT UNSIGNED;
    DECLARE v_int8 BIGINT UNSIGNED;

    -- ========================================================================
    -- 1. Zones géographiques (GOUVERNORAT, DELEGATION, MUNICIPALITE, QUARTIER)
    -- ========================================================================
    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT NULL, 'Gouvernorat de Tunis', 'GOUVERNORAT', '1000', 'Gouvernorat principal de la capitale'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Gouvernorat de Tunis');
    SELECT id_zone INTO v_z_gov_tunis FROM zone_geographique WHERE nom = 'Gouvernorat de Tunis' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_gov_tunis, 'Délégation Tunis Médina', 'DELEGATION', '1006', 'Délégation historique centrale'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Délégation Tunis Médina');
    SELECT id_zone INTO v_z_del_medina FROM zone_geographique WHERE nom = 'Délégation Tunis Médina' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_gov_tunis, 'Municipalité de Tunis', 'MUNICIPALITE', '1001', 'Arrondissement municipal central'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Municipalité de Tunis');
    SELECT id_zone INTO v_z_mun_tunis FROM zone_geographique WHERE nom = 'Municipalité de Tunis' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_mun_tunis, 'Centre-Ville / Lafayette', 'QUARTIER', '1002', 'Avenue Habib Bourguiba, Lafayette et Belvédère'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Centre-Ville / Lafayette');
    SELECT id_zone INTO v_z_q_lafayette FROM zone_geographique WHERE nom = 'Centre-Ville / Lafayette' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_del_medina, 'Médina & Bab Bhar', 'QUARTIER', '1006', 'Secteur historique de la Médina et Bab Bhar'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Médina & Bab Bhar');
    SELECT id_zone INTO v_z_q_medina FROM zone_geographique WHERE nom = 'Médina & Bab Bhar' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_gov_tunis, 'Municipalité de La Marsa', 'MUNICIPALITE', '2070', 'Zone côtière nord-est'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'Municipalité de La Marsa');
    SELECT id_zone INTO v_z_mun_marsa FROM zone_geographique WHERE nom = 'Municipalité de La Marsa' LIMIT 1;

    INSERT INTO zone_geographique (id_zone_parent, nom, type_zone, code_postal, description)
    SELECT v_z_mun_tunis, 'El Menzah & Mutuelleville', 'QUARTIER', '1082', 'Quartier universitaire et résidentiel nord'
    WHERE NOT EXISTS (SELECT 1 FROM zone_geographique WHERE nom = 'El Menzah & Mutuelleville');
    SELECT id_zone INTO v_z_q_menzah FROM zone_geographique WHERE nom = 'El Menzah & Mutuelleville' LIMIT 1;

    -- ========================================================================
    -- 2. Services municipaux, compétences et zones couvertes
    -- ========================================================================
    INSERT IGNORE INTO service (nom, description, email, telephone, actif)
    VALUES
        ('Direction de la Voirie et Chaussées',
         'Réparation des chaussées, nids de poule, fissures et revêtement routier.',
         'voirie@tunis.civitrack.tn', '+216 71 100 201', TRUE),
        ('Service Aménagement des Trottoirs',
         'Réfection des trottoirs, bordures et accessibilité piétonne.',
         'trottoirs@tunis.civitrack.tn', '+216 71 100 202', TRUE),
        ('Police Municipale & Régulation',
         'Libération des trottoirs occupés et contrôle du stationnement obstructif.',
         'police.municipale@tunis.civitrack.tn', '+216 71 100 203', TRUE),
        ('Service Maintenance Signalisation & Chaussée',
         'Balisage d''urgence, sécurisation des carrefours et réfections légères.',
         'signalisation@tunis.civitrack.tn', '+216 71 100 204', TRUE);

    SELECT id_service INTO v_srv_voirie FROM service WHERE nom = 'Direction de la Voirie et Chaussées' LIMIT 1;
    SELECT id_service INTO v_srv_trottoirs FROM service WHERE nom = 'Service Aménagement des Trottoirs' LIMIT 1;
    SELECT id_service INTO v_srv_police FROM service WHERE nom = 'Police Municipale & Régulation' LIMIT 1;
    SELECT id_service INTO v_srv_signalisation FROM service WHERE nom = 'Service Maintenance Signalisation & Chaussée' LIMIT 1;

    INSERT IGNORE INTO competence_service (id_service, type_probleme, description) VALUES
        (v_srv_voirie, 'NID_DE_POULE', 'Rebouchage à froid et à chaud des nids de poule'),
        (v_srv_voirie, 'FISSURE_CHAUSSEE', 'Colmatage et étanchéité des fissures routières'),
        (v_srv_voirie, 'DEGRADATION_CHAUSSEE', 'Réfection structurelle du corps de chaussée'),
        (v_srv_trottoirs, 'TROTTOIR_ENDOMMAGE', 'Remplacement des dalles, bordures et rampes PMR'),
        (v_srv_trottoirs, 'DEGRADATION_CHAUSSEE', 'Réfection ponctuelle en bordure de voirie'),
        (v_srv_police, 'OCCUPATION_ILLICITE_TROTTOIR', 'Libération du domaine public piéton'),
        (v_srv_police, 'STATIONNEMENT_OBSTRUCTIF', 'Verbalisation et enlèvement des véhicules gênants'),
        (v_srv_signalisation, 'DEGRADATION_CHAUSSEE', 'Balisage sécurisé des zones dégradées'),
        (v_srv_signalisation, 'TROTTOIR_ENDOMMAGE', 'Pose de barrières de protection piétonne');

    INSERT IGNORE INTO service_zone (id_service, id_zone) VALUES
        (v_srv_voirie, v_z_gov_tunis), (v_srv_voirie, v_z_del_medina), (v_srv_voirie, v_z_mun_tunis),
        (v_srv_voirie, v_z_q_lafayette), (v_srv_voirie, v_z_q_medina), (v_srv_voirie, v_z_mun_marsa), (v_srv_voirie, v_z_q_menzah),
        (v_srv_trottoirs, v_z_del_medina), (v_srv_trottoirs, v_z_mun_tunis), (v_srv_trottoirs, v_z_q_lafayette),
        (v_srv_trottoirs, v_z_q_medina), (v_srv_trottoirs, v_z_q_menzah),
        (v_srv_police, v_z_gov_tunis), (v_srv_police, v_z_del_medina), (v_srv_police, v_z_mun_tunis),
        (v_srv_police, v_z_q_lafayette), (v_srv_police, v_z_q_medina), (v_srv_police, v_z_mun_marsa), (v_srv_police, v_z_q_menzah),
        (v_srv_signalisation, v_z_gov_tunis), (v_srv_signalisation, v_z_mun_tunis), (v_srv_signalisation, v_z_q_lafayette),
        (v_srv_signalisation, v_z_mun_marsa);

    -- ========================================================================
    -- 3. Comptes Utilisateurs (1 Administrateur central, Agents, Citoyens)
    -- ========================================================================
    SELECT COUNT(*) INTO v_admin_count FROM administrateur;
    IF v_admin_count = 0 AND NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'admin@civitrack.tn') THEN
        CALL creer_employe(
            'Khelifi', 'Mehdi', 'admin@civitrack.tn', '+216 71 100 001', v_pw_admin,
            'ADM-CENTRAL-001', 'Administrateur Central CiviTrack', '2021-09-01', NULL, 'ADMINISTRATEUR'
        );
    END IF;
    SELECT id_employe INTO v_id_admin FROM administrateur LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'agent.voirie@civitrack.tn') THEN
        CALL creer_employe(
            'Gharbi', 'Karim', 'agent.voirie@civitrack.tn', '+216 71 100 301', v_pw_agent,
            'AGT-VOI-042', 'Chef d''équipe Voirie', '2022-03-15', v_srv_voirie, 'AGENT'
        );
    END IF;
    SELECT id_utilisateur INTO v_id_agt_voirie FROM utilisateur WHERE email = 'agent.voirie@civitrack.tn' LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'agent.police@civitrack.tn') THEN
        CALL creer_employe(
            'Mansouri', 'Salma', 'agent.police@civitrack.tn', '+216 71 100 305', v_pw_agent,
            'AGT-POL-018', 'Inspectrice Régulation Urbaine', '2023-01-10', v_srv_police, 'AGENT'
        );
    END IF;
    SELECT id_utilisateur INTO v_id_agt_police FROM utilisateur WHERE email = 'agent.police@civitrack.tn' LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'agent.trottoirs@civitrack.tn') THEN
        CALL creer_employe(
            'Jaziri', 'Nabil', 'agent.trottoirs@civitrack.tn', '+216 71 100 312', v_pw_agent,
            'AGT-TRT-011', 'Conducteur Travaux Trottoirs', '2023-06-01', v_srv_trottoirs, 'AGENT'
        );
    END IF;
    SELECT id_utilisateur INTO v_id_agt_trottoirs FROM utilisateur WHERE email = 'agent.trottoirs@civitrack.tn' LIMIT 1;

    -- Citoyen 1
    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'citoyen@civitrack.tn') THEN
        INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, actif)
        VALUES ('Ben Ali', 'Amira', 'citoyen@civitrack.tn', '+216 55 210 100', v_pw_citoyen, TRUE);
        INSERT INTO citoyen (id_utilisateur, adresse, points, rayon_notification, notifications_in_app, notifications_email, notifications_sms)
        VALUES (LAST_INSERT_ID(), '14 Rue de Palestine, Lafayette', 145, 2.50, TRUE, TRUE, FALSE);
    END IF;
    SELECT id_utilisateur INTO v_id_cit1 FROM utilisateur WHERE email = 'citoyen@civitrack.tn' LIMIT 1;

    -- Citoyen 2
    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'karim.tounsi@civitrack.tn') THEN
        INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, actif)
        VALUES ('Tounsi', 'Karim', 'karim.tounsi@civitrack.tn', '+216 52 840 220', v_pw_citoyen, TRUE);
        INSERT INTO citoyen (id_utilisateur, adresse, points, rayon_notification, notifications_in_app, notifications_email, notifications_sms)
        VALUES (LAST_INSERT_ID(), '8 Avenue Jugurtha, Mutuelleville', 85, 1.50, TRUE, FALSE, FALSE);
    END IF;
    SELECT id_utilisateur INTO v_id_cit2 FROM utilisateur WHERE email = 'karim.tounsi@civitrack.tn' LIMIT 1;

    -- Citoyen 3
    IF NOT EXISTS (SELECT 1 FROM utilisateur WHERE email = 'ines.bouazizi@civitrack.tn') THEN
        INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe, actif)
        VALUES ('Bouazizi', 'Ines', 'ines.bouazizi@civitrack.tn', '+216 50 412 330', v_pw_citoyen, TRUE);
        INSERT INTO citoyen (id_utilisateur, adresse, points, rayon_notification, notifications_in_app, notifications_email, notifications_sms)
        VALUES (LAST_INSERT_ID(), '22 Avenue Habib Bourguiba, Tunis', 40, 3.00, TRUE, TRUE, FALSE);
    END IF;
    SELECT id_utilisateur INTO v_id_cit3 FROM utilisateur WHERE email = 'ines.bouazizi@civitrack.tn' LIMIT 1;

    -- ========================================================================
    -- 4. Signalements (couvrant les 8 statuts, les 6 types, anonymes & doublon)
    -- ========================================================================
    INSERT IGNORE INTO signalement (
        id_operation, reference, id_citoyen_lie, id_zone, id_signalement_original, code_suivi_hash,
        titre, description, date_creation, date_decision, type_probleme, priorite_suggeree, priorite,
        statut, latitude, longitude, adresse, cree_anonymement
    ) VALUES
        ('11111111-1111-4111-8111-111111111101', 'CT-2026-0001', v_id_cit1, v_z_q_lafayette, NULL, NULL,
         'Nid de poule profond Avenue de la Liberté',
         'Affaissement important de la chaussée face au numéro 42, dangereux pour les deux-roues et provocant des freinages brusques.',
         DATE_SUB(NOW(), INTERVAL 96 HOUR), DATE_SUB(NOW(), INTERVAL 72 HOUR),
         'NID_DE_POULE', 'ELEVEE', 'ELEVEE', 'EN_COURS_INTERVENTION', 36.8112000, 10.1792000, '42 Avenue de la Liberté, Lafayette', FALSE),

        ('11111111-1111-4111-8111-111111111102', 'CT-2026-0002', v_id_cit1, v_z_q_medina, NULL, NULL,
         'Trottoir effondré près de Bab Bhar',
         'Dalles descellées sur 4 mètres devant l''arrêt de bus, obligeant les piétons à descendre sur la chaussée.',
         DATE_SUB(NOW(), INTERVAL 64 HOUR), DATE_SUB(NOW(), INTERVAL 48 HOUR),
         'TROTTOIR_ENDOMMAGE', 'ELEVEE', 'CRITIQUE', 'VALIDE', 36.7991000, 10.1752000, 'Place de la Victoire, Bab Bhar', FALSE),

        ('11111111-1111-4111-8111-111111111103', 'CT-2026-0003', NULL, v_z_q_menzah, NULL, v_hash_anon_03,
         'Nid de poule au carrefour El Menzah 1',
         'Trou profond sur la voie de droite à l''entrée du rond-point face au centre commercial.',
         DATE_SUB(NOW(), INTERVAL 12 HOUR), NULL,
         'NID_DE_POULE', 'MOYENNE', NULL, 'EN_ATTENTE_VALIDATION', 36.8420000, 10.1710000, 'Rond-point El Menzah 1', TRUE),

        ('11111111-1111-4111-8111-111111111104', 'CT-2026-0004', v_id_cit1, v_z_q_menzah, NULL, NULL,
         'Fissure longitudinale devant le lycée El Menzah',
         'Fissure de plus de 6 mètres le long du passage piéton, risque d''infiltration d''eau.',
         DATE_SUB(NOW(), INTERVAL 180 HOUR), DATE_SUB(NOW(), INTERVAL 12 HOUR),
         'FISSURE_CHAUSSEE', 'MOYENNE', 'MOYENNE', 'RESOLU', 36.8355000, 10.1765000, 'Avenue Jugurtha, Mutuelleville', FALSE),

        ('11111111-1111-4111-8111-111111111105', 'CT-2026-0005', v_id_cit2, v_z_q_medina, NULL, NULL,
         'Bordure de trottoir descellée Rue Mongi Slim',
         'Pavés instables sur le trottoir nord devant l''école primaire.',
         DATE_SUB(NOW(), INTERVAL 54 HOUR), DATE_SUB(NOW(), INTERVAL 36 HOUR),
         'TROTTOIR_ENDOMMAGE', 'ELEVEE', 'CRITIQUE', 'INTERVENTION_PROGRAMMEE', 36.7978000, 10.1724000, '19 Rue Mongi Slim, Médina', FALSE),

        ('11111111-1111-4111-8111-111111111106', 'CT-2026-0006', NULL, v_z_q_lafayette, NULL, v_hash_anon_06,
         'Occupation illicite du trottoir par terrasse non autorisée',
         'Installation de tables et barrières métalliques bloquant entièrement le passage piéton sur Rue du Maroc.',
         DATE_SUB(NOW(), INTERVAL 48 HOUR), DATE_SUB(NOW(), INTERVAL 30 HOUR),
         'OCCUPATION_ILLICITE_TROTTOIR', 'MOYENNE', 'ELEVEE', 'AFFECTE_AU_SERVICE_COMPETENT', 36.8054000, 10.1835000, '18 Rue du Maroc, Centre-Ville', TRUE),

        ('11111111-1111-4111-8111-111111111107', 'CT-2026-0007', v_id_cit1, v_z_mun_marsa, NULL, NULL,
         'Dégradation sévère de chaussée à La Marsa Corniche',
         'Bitume arraché sur toute la largeur de la voie droite suite aux intempéries.',
         DATE_SUB(NOW(), INTERVAL 36 HOUR), DATE_SUB(NOW(), INTERVAL 20 HOUR),
         'DEGRADATION_CHAUSSEE', 'CRITIQUE', 'CRITIQUE', 'AFFECTE_AU_SERVICE_COMPETENT', 36.8785000, 10.3260000, 'Boulevard de la Corniche, La Marsa', FALSE),

        ('11111111-1111-4111-8111-111111111108', 'CT-2026-0008', v_id_cit2, v_z_q_lafayette, NULL, NULL,
         'Stationnement obstructif récurrent devant accès pompiers',
         'Véhicules utilitaires garés en double file bloquant la sortie de secours et le trottoir.',
         DATE_SUB(NOW(), INTERVAL 150 HOUR), DATE_SUB(NOW(), INTERVAL 24 HOUR),
         'STATIONNEMENT_OBSTRUCTIF', 'ELEVEE', 'ELEVEE', 'RESOLU', 36.8031000, 10.1782000, 'Rue de Marseille, Tunis', FALSE),

        ('11111111-1111-4111-8111-111111111109', 'CT-2026-0009', v_id_cit3, v_z_q_lafayette, NULL, NULL,
         'Livraison ponctuelle de chantier déjà terminée',
         'Camion stationné temporairement avec autorisation municipale expirée.',
         DATE_SUB(NOW(), INTERVAL 80 HOUR), DATE_SUB(NOW(), INTERVAL 70 HOUR),
         'STATIONNEMENT_OBSTRUCTIF', 'FAIBLE', NULL, 'REJETE', 36.8012000, 10.1815000, 'Avenue de Paris, Tunis', FALSE),

        ('11111111-1111-4111-8111-111111111111', 'CT-2026-0011', v_id_cit2, v_z_q_lafayette, NULL, NULL,
         'Affaissement chaussée devant clinique Lafayette',
         'Reprise de voirie signalée suite à un affaissement réapparu après premières pluies.',
         DATE_SUB(NOW(), INTERVAL 120 HOUR), DATE_SUB(NOW(), INTERVAL 10 HOUR),
         'DEGRADATION_CHAUSSEE', 'ELEVEE', 'ELEVEE', 'VALIDE', 36.8140000, 10.1801000, 'Rue du Liban, Lafayette', FALSE);

    SELECT id_signalement INTO v_sig1 FROM signalement WHERE reference = 'CT-2026-0001' LIMIT 1;
    SELECT id_signalement INTO v_sig2 FROM signalement WHERE reference = 'CT-2026-0002' LIMIT 1;
    SELECT id_signalement INTO v_sig3 FROM signalement WHERE reference = 'CT-2026-0003' LIMIT 1;
    SELECT id_signalement INTO v_sig4 FROM signalement WHERE reference = 'CT-2026-0004' LIMIT 1;
    SELECT id_signalement INTO v_sig5 FROM signalement WHERE reference = 'CT-2026-0005' LIMIT 1;
    SELECT id_signalement INTO v_sig6 FROM signalement WHERE reference = 'CT-2026-0006' LIMIT 1;
    SELECT id_signalement INTO v_sig7 FROM signalement WHERE reference = 'CT-2026-0007' LIMIT 1;
    SELECT id_signalement INTO v_sig8 FROM signalement WHERE reference = 'CT-2026-0008' LIMIT 1;
    SELECT id_signalement INTO v_sig9 FROM signalement WHERE reference = 'CT-2026-0009' LIMIT 1;
    SELECT id_signalement INTO v_sig11 FROM signalement WHERE reference = 'CT-2026-0011' LIMIT 1;

    -- Signalement DOUBLON (référence v_sig1)
    INSERT IGNORE INTO signalement (
        id_operation, reference, id_citoyen_lie, id_zone, id_signalement_original, code_suivi_hash,
        titre, description, date_creation, date_decision, type_probleme, priorite_suggeree, priorite,
        statut, latitude, longitude, adresse, cree_anonymement
    ) VALUES (
        '11111111-1111-4111-8111-111111111110', 'CT-2026-0010', v_id_cit3, v_z_q_lafayette, v_sig1, NULL,
        'Trou chaussée face au 42 Avenue de la Liberté',
        'Signalement doublon du même nid de poule devant le numéro 42 Avenue de la Liberté.',
        DATE_SUB(NOW(), INTERVAL 70 HOUR), DATE_SUB(NOW(), INTERVAL 65 HOUR),
        'NID_DE_POULE', 'ELEVEE', NULL, 'DOUBLON', 36.8112500, 10.1792500, '42 Avenue de la Liberté, Lafayette', FALSE
    );
    SELECT id_signalement INTO v_sig10 FROM signalement WHERE reference = 'CT-2026-0010' LIMIT 1;

    -- ========================================================================
    -- 5. Réponses au questionnaire (valeurs exactes de QuestionnaireService)
    -- ========================================================================
    INSERT IGNORE INTO reponse_questionnaire (id_signalement, code_question, valeur_reponse) VALUES
        (v_sig1, 'Q_CIRCULATION', 'RALENTISSEMENT'),
        (v_sig1, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig1, 'Q_PROXIMITE_ETABLISSEMENT', 'AXE_PASSANT'),
        (v_sig1, 'Q_ETENDUE', 'MOYENNE'),
        (v_sig2, 'Q_CIRCULATION', 'VOIE_BLOQUEE'),
        (v_sig2, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig2, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig2, 'Q_ETENDUE', 'IMPORTANTE'),
        (v_sig3, 'Q_CIRCULATION', 'RALENTISSEMENT'),
        (v_sig3, 'Q_DANGER_IMMEDIAT', 'MODERE'),
        (v_sig3, 'Q_PROXIMITE_ETABLISSEMENT', 'AXE_PASSANT'),
        (v_sig3, 'Q_ETENDUE', 'PONCTUELLE'),
        (v_sig4, 'Q_CIRCULATION', 'AUCUN_IMPACT_MAJEUR'),
        (v_sig4, 'Q_DANGER_IMMEDIAT', 'MODERE'),
        (v_sig4, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig4, 'Q_ETENDUE', 'IMPORTANTE'),
        (v_sig5, 'Q_CIRCULATION', 'RALENTISSEMENT'),
        (v_sig5, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig5, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig5, 'Q_ETENDUE', 'MOYENNE'),
        (v_sig6, 'Q_CIRCULATION', 'VOIE_BLOQUEE'),
        (v_sig6, 'Q_DANGER_IMMEDIAT', 'MODERE'),
        (v_sig6, 'Q_PROXIMITE_ETABLISSEMENT', 'AXE_PASSANT'),
        (v_sig6, 'Q_ETENDUE', 'MOYENNE'),
        (v_sig7, 'Q_CIRCULATION', 'VOIE_BLOQUEE'),
        (v_sig7, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig7, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig7, 'Q_ETENDUE', 'IMPORTANTE'),
        (v_sig8, 'Q_CIRCULATION', 'VOIE_BLOQUEE'),
        (v_sig8, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig8, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig8, 'Q_ETENDUE', 'PONCTUELLE'),
        (v_sig9, 'Q_CIRCULATION', 'AUCUN_IMPACT_MAJEUR'),
        (v_sig9, 'Q_DANGER_IMMEDIAT', 'NON'),
        (v_sig9, 'Q_PROXIMITE_ETABLISSEMENT', 'NON'),
        (v_sig9, 'Q_ETENDUE', 'PONCTUELLE'),
        (v_sig10, 'Q_CIRCULATION', 'RALENTISSEMENT'),
        (v_sig10, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig10, 'Q_PROXIMITE_ETABLISSEMENT', 'AXE_PASSANT'),
        (v_sig10, 'Q_ETENDUE', 'MOYENNE'),
        (v_sig11, 'Q_CIRCULATION', 'RALENTISSEMENT'),
        (v_sig11, 'Q_DANGER_IMMEDIAT', 'ELEVE'),
        (v_sig11, 'Q_PROXIMITE_ETABLISSEMENT', 'ZONE_SENSIBLE'),
        (v_sig11, 'Q_ETENDUE', 'MOYENNE');

    -- ========================================================================
    -- 6. Affectations (1 seule affectation active par signalement)
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig1) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig1, v_srv_voirie, v_id_admin, DATE_SUB(NOW(), INTERVAL 68 HOUR), NULL, 'Rebouchage à chaud nécessaire');
    END IF;
    SELECT id_affectation INTO v_aff1 FROM affectation WHERE id_signalement = v_sig1 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig4) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig4, v_srv_voirie, v_id_admin, DATE_SUB(NOW(), INTERVAL 130 HOUR), DATE_SUB(NOW(), INTERVAL 12 HOUR), 'Colmatage fissure lycée');
    END IF;
    SELECT id_affectation INTO v_aff4 FROM affectation WHERE id_signalement = v_sig4 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig5) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig5, v_srv_trottoirs, v_id_admin, DATE_SUB(NOW(), INTERVAL 32 HOUR), NULL, 'Sécurisation urgente accès école');
    END IF;
    SELECT id_affectation INTO v_aff5 FROM affectation WHERE id_signalement = v_sig5 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig6) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig6, v_srv_police, v_id_admin, DATE_SUB(NOW(), INTERVAL 24 HOUR), NULL, 'Vérifier autorisation domaine public');
    END IF;
    SELECT id_affectation INTO v_aff6 FROM affectation WHERE id_signalement = v_sig6 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig7) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig7, v_srv_voirie, v_id_admin, DATE_SUB(NOW(), INTERVAL 18 HOUR), NULL, 'Inspection et réfection urgente Corniche');
    END IF;
    SELECT id_affectation INTO v_aff7 FROM affectation WHERE id_signalement = v_sig7 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig8) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig8, v_srv_police, v_id_admin, DATE_SUB(NOW(), INTERVAL 120 HOUR), DATE_SUB(NOW(), INTERVAL 24 HOUR), 'Dégagement accès secours');
    END IF;
    SELECT id_affectation INTO v_aff8 FROM affectation WHERE id_signalement = v_sig8 ORDER BY id_affectation DESC LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM affectation WHERE id_signalement = v_sig11) THEN
        INSERT INTO affectation (id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire)
        VALUES (v_sig11, v_srv_voirie, v_id_admin, DATE_SUB(NOW(), INTERVAL 90 HOUR), DATE_SUB(NOW(), INTERVAL 10 HOUR), 'Clôturée suite contestation acceptée — réaffectation requise');
    END IF;
    SELECT id_affectation INTO v_aff11 FROM affectation WHERE id_signalement = v_sig11 ORDER BY id_affectation DESC LIMIT 1;

    -- ========================================================================
    -- 7. Interventions (tous les 5 statuts : PLANIFIEE, EN_COURS, TERMINEE, ANNULEE, REPORTEE)
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig1 AND nom_equipe = 'Équipe Voirie Alpha-1') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff1, v_sig1, v_id_agt_voirie, DATE_SUB(NOW(), INTERVAL 24 HOUR), DATE_SUB(NOW(), INTERVAL 8 HOUR),
            NULL, NULL, NULL, 180, 'Équipe Voirie Alpha-1', 'EN_COURS',
            'Découpe de la zone dégradée et préparation du lit de pose en cours.', 'Circulation maintenue sur une voie.'
        );
    END IF;
    SELECT id_intervention INTO v_int1 FROM intervention WHERE id_signalement = v_sig1 LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig4 AND nom_equipe = 'Équipe Voirie Beta-2') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff4, v_sig4, v_id_agt_voirie, DATE_SUB(NOW(), INTERVAL 90 HOUR), DATE_SUB(NOW(), INTERVAL 40 HOUR),
            DATE_SUB(NOW(), INTERVAL 24 HOUR), NULL, NULL, 120, 'Équipe Voirie Beta-2', 'TERMINEE',
            'Nettoyage haute pression et scellement bitumineux à chaud sur 6,5 mètres.', 'Passage piéton sécurisé et rouvert.'
        );
    END IF;
    SELECT id_intervention INTO v_int4 FROM intervention WHERE id_signalement = v_sig4 LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig5 AND nom_equipe = 'Équipe Maçonnerie Urbaine') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff5, v_sig5, v_id_agt_trottoirs, DATE_ADD(NOW(), INTERVAL 24 HOUR), NULL,
            NULL, NULL, NULL, 240, 'Équipe Maçonnerie Urbaine', 'PLANIFIEE',
            NULL, 'Dalles et mortier commandés.'
        );
    END IF;
    SELECT id_intervention INTO v_int5 FROM intervention WHERE id_signalement = v_sig5 AND nom_equipe = 'Équipe Maçonnerie Urbaine' LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig5 AND nom_equipe = 'Équipe Trottoirs Pré-Visite') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff5, v_sig5, v_id_agt_trottoirs, DATE_ADD(NOW(), INTERVAL 48 HOUR), NULL,
            NULL, NULL, NULL, 90, 'Équipe Trottoirs Pré-Visite', 'REPORTEE',
            NULL, 'Reportée pour livraison complète des bordures.'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig6 AND nom_equipe = 'Patrouille Régulation Centre') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff6, v_sig6, v_id_agt_police, DATE_SUB(NOW(), INTERVAL 18 HOUR), NULL,
            NULL, DATE_SUB(NOW(), INTERVAL 12 HOUR), 'Patrouille redéployée sur urgence circulation avenue Bourguiba',
            60, 'Patrouille Régulation Centre', 'ANNULEE',
            NULL, 'À reprogrammer sur créneau du soir.'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig7 AND nom_equipe = 'Équipe Voirie Nord') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff7, v_sig7, v_id_agt_voirie, DATE_SUB(NOW(), INTERVAL 10 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR),
            DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL, NULL, 150, 'Équipe Voirie Nord', 'TERMINEE',
            'Reprise en enrobé à chaud et réfection de la bande de roulement sur 8 m².', 'Prêt pour examen de résolution par l''administrateur.'
        );
    END IF;
    SELECT id_intervention INTO v_int7 FROM intervention WHERE id_signalement = v_sig7 LIMIT 1;

    IF NOT EXISTS (SELECT 1 FROM intervention WHERE id_signalement = v_sig8 AND nom_equipe = 'Brigade Stationnement Nord') THEN
        INSERT INTO intervention (
            id_affectation, id_signalement, id_agent_responsable, date_programmation, date_debut,
            date_fin, date_annulation, motif_annulation, duree_estimee, nom_equipe, statut, description_travaux, observation
        ) VALUES (
            v_aff8, v_sig8, v_id_agt_police, DATE_SUB(NOW(), INTERVAL 40 HOUR), DATE_SUB(NOW(), INTERVAL 36 HOUR),
            DATE_SUB(NOW(), INTERVAL 30 HOUR), NULL, NULL, 60, 'Brigade Stationnement Nord', 'TERMINEE',
            'Verbalisation, mise en fourrière de deux véhicules et pose de potelets préventifs.', 'Accès secours dégagé.'
        );
    END IF;
    SELECT id_intervention INTO v_int8 FROM intervention WHERE id_signalement = v_sig8 LIMIT 1;

    -- ========================================================================
    -- 8. Historique des statuts (initialisé si absent par signalement)
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig1) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig1, v_id_cit1, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 96 HOUR), 'Création citoyen'),
            (v_sig1, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 72 HOUR), 'Validé avec priorité Élevée'),
            (v_sig1, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 68 HOUR), 'Affecté à la Direction de la Voirie et Chaussées'),
            (v_sig1, v_id_agt_voirie, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', DATE_SUB(NOW(), INTERVAL 24 HOUR), 'Intervention programmée pour Équipe Voirie Alpha-1'),
            (v_sig1, v_id_agt_voirie, 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', DATE_SUB(NOW(), INTERVAL 8 HOUR), 'Démarrage des travaux sur site');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig2) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig2, v_id_cit1, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 64 HOUR), 'Création citoyen'),
            (v_sig2, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 48 HOUR), 'Priorité relevée à Critique (zone piétonne dense)');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig3) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig3, NULL, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 12 HOUR), 'Création anonyme');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig4) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig4, v_id_cit1, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 180 HOUR), 'Création citoyen'),
            (v_sig4, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 140 HOUR), 'Validé priorité Moyenne'),
            (v_sig4, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 130 HOUR), 'Affecté à la Direction de la Voirie et Chaussées'),
            (v_sig4, v_id_agt_voirie, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', DATE_SUB(NOW(), INTERVAL 90 HOUR), 'Intervention programmée'),
            (v_sig4, v_id_agt_voirie, 'INTERVENTION_PROGRAMMEE', 'EN_COURS_INTERVENTION', DATE_SUB(NOW(), INTERVAL 40 HOUR), 'Intervention démarrée'),
            (v_sig4, v_id_agt_voirie, 'EN_COURS_INTERVENTION', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 24 HOUR), 'Intervention terminée — en attente de décision de résolution'),
            (v_sig4, v_id_admin, 'AFFECTE_AU_SERVICE_COMPETENT', 'RESOLU', DATE_SUB(NOW(), INTERVAL 12 HOUR), 'Résolution confirmée par l''administrateur');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig5) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig5, v_id_cit2, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 54 HOUR), 'Création citoyen'),
            (v_sig5, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 36 HOUR), 'Validé priorité Critique'),
            (v_sig5, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 32 HOUR), 'Affecté au Service Aménagement des Trottoirs'),
            (v_sig5, v_id_agt_trottoirs, 'AFFECTE_AU_SERVICE_COMPETENT', 'INTERVENTION_PROGRAMMEE', DATE_SUB(NOW(), INTERVAL 20 HOUR), 'Intervention programmée');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig6) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig6, NULL, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 48 HOUR), 'Création anonyme'),
            (v_sig6, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 30 HOUR), 'Validé priorité Élevée'),
            (v_sig6, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 24 HOUR), 'Affecté à Police Municipale & Régulation');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig7) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig7, v_id_cit1, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 36 HOUR), 'Création citoyen'),
            (v_sig7, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 20 HOUR), 'Validé priorité Critique'),
            (v_sig7, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 18 HOUR), 'Affecté à la Voirie'),
            (v_sig7, v_id_agt_voirie, 'AFFECTE_AU_SERVICE_COMPETENT', 'EN_COURS_INTERVENTION', DATE_SUB(NOW(), INTERVAL 6 HOUR), 'Intervention démarrée'),
            (v_sig7, v_id_agt_voirie, 'EN_COURS_INTERVENTION', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 2 HOUR), 'Intervention terminée — en attente de décision de résolution');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig8) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig8, v_id_cit2, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 150 HOUR), 'Création citoyen'),
            (v_sig8, v_id_admin, 'EN_ATTENTE_VALIDATION', 'VALIDE', DATE_SUB(NOW(), INTERVAL 130 HOUR), 'Validé'),
            (v_sig8, v_id_admin, 'VALIDE', 'AFFECTE_AU_SERVICE_COMPETENT', DATE_SUB(NOW(), INTERVAL 120 HOUR), 'Affecté à Police Municipale'),
            (v_sig8, v_id_admin, 'AFFECTE_AU_SERVICE_COMPETENT', 'RESOLU', DATE_SUB(NOW(), INTERVAL 24 HOUR), 'Résolution confirmée');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig9) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig9, v_id_cit3, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 80 HOUR), 'Création citoyen'),
            (v_sig9, v_id_admin, 'EN_ATTENTE_VALIDATION', 'REJETE', DATE_SUB(NOW(), INTERVAL 70 HOUR), 'Chantier muni d''une autorisation temporaire déjà clôturée.');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig10) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig10, v_id_cit3, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 70 HOUR), 'Création citoyen'),
            (v_sig10, v_id_admin, 'EN_ATTENTE_VALIDATION', 'DOUBLON', DATE_SUB(NOW(), INTERVAL 65 HOUR), 'Doublon du signalement CT-2026-0001');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM historique_statut WHERE id_signalement = v_sig11) THEN
        INSERT INTO historique_statut (id_signalement, id_utilisateur, ancien_statut, nouveau_statut, date_modification, commentaire) VALUES
            (v_sig11, v_id_cit2, NULL, 'EN_ATTENTE_VALIDATION', DATE_SUB(NOW(), INTERVAL 120 HOUR), 'Création citoyen'),
            (v_sig11, v_id_admin, 'EN_ATTENTE_VALIDATION', 'RESOLU', DATE_SUB(NOW(), INTERVAL 50 HOUR), 'Première résolution'),
            (v_sig11, v_id_admin, 'RESOLU', 'VALIDE', DATE_SUB(NOW(), INTERVAL 10 HOUR), 'Réouvert suite à contestation citoyenne acceptée');
    END IF;

    -- ========================================================================
    -- 9. Contestations (EN_ATTENTE, ACCEPTEE, REJETEE)
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM contestation WHERE id_signalement = v_sig4 AND id_citoyen = v_id_cit1 AND statut_contestation = 'EN_ATTENTE') THEN
        INSERT INTO contestation (id_signalement, id_citoyen, motif, date_creation, statut_contestation)
        VALUES (
            v_sig4, v_id_cit1,
            'Le colmatage a déjà cédé sur 2 mètres côté nord après la pluie d''hier matin.',
            DATE_SUB(NOW(), INTERVAL 6 HOUR), 'EN_ATTENTE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM contestation WHERE id_signalement = v_sig8 AND id_citoyen = v_id_cit2 AND statut_contestation = 'REJETEE') THEN
        INSERT INTO contestation (id_signalement, id_citoyen, motif, date_creation, statut_contestation, decision_admin, id_administrateur_decision, date_decision)
        VALUES (
            v_sig8, v_id_cit2,
            'Un véhicule était arrêté devant la borne pendant 3 minutes ce matin.',
            DATE_SUB(NOW(), INTERVAL 20 HOUR), 'REJETEE',
            'Potelets conformes et accès secours dégagé lors du contrôle terrain. Signalement maintenu résolu.',
            v_id_admin, DATE_SUB(NOW(), INTERVAL 14 HOUR)
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM contestation WHERE id_signalement = v_sig11 AND id_citoyen = v_id_cit2 AND statut_contestation = 'ACCEPTEE') THEN
        INSERT INTO contestation (id_signalement, id_citoyen, motif, date_creation, statut_contestation, decision_admin, id_administrateur_decision, date_decision)
        VALUES (
            v_sig11, v_id_cit2,
            'Affaissement toujours présent devant l''entrée des ambulances.',
            DATE_SUB(NOW(), INTERVAL 36 HOUR), 'ACCEPTEE',
            'Contestation justifiée : reprise structurelle requise. Dossier réouvert au statut VALIDE.',
            v_id_admin, DATE_SUB(NOW(), INTERVAL 10 HOUR)
        );
    END IF;

    -- ========================================================================
    -- 10. Confirmations citoyennes & Commentaires
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM confirmation WHERE id_signalement = v_sig1 AND id_citoyen = v_id_cit2) THEN
        INSERT INTO confirmation (id_signalement, id_citoyen, commentaire, active)
        VALUES (v_sig1, v_id_cit2, 'Danger réel pour les deux-roues le soir.', TRUE);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM confirmation WHERE id_signalement = v_sig1 AND id_citoyen = v_id_cit3) THEN
        INSERT INTO confirmation (id_signalement, id_citoyen, commentaire, active)
        VALUES (v_sig1, v_id_cit3, 'Toujours visible ce matin.', TRUE);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM confirmation WHERE id_signalement = v_sig2 AND id_citoyen = v_id_cit2) THEN
        INSERT INTO confirmation (id_signalement, id_citoyen, commentaire, active)
        VALUES (v_sig2, v_id_cit2, 'Passage très difficile pour les personnes âgées.', TRUE);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM commentaire WHERE id_signalement = v_sig1 AND id_utilisateur = v_id_cit2) THEN
        INSERT INTO commentaire (id_signalement, id_utilisateur, contenu, date_creation)
        VALUES (v_sig1, v_id_cit2, 'Une voiture a endommagé sa jante hier soir à cet endroit.', DATE_SUB(NOW(), INTERVAL 40 HOUR));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM commentaire WHERE id_signalement = v_sig1 AND id_utilisateur = v_id_agt_voirie) THEN
        INSERT INTO commentaire (id_signalement, id_utilisateur, contenu, date_creation)
        VALUES (v_sig1, v_id_agt_voirie, 'Équipe sur place ce matin, balisage posé.', DATE_SUB(NOW(), INTERVAL 7 HOUR));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM commentaire WHERE id_signalement = v_sig7 AND id_utilisateur = v_id_agt_voirie) THEN
        INSERT INTO commentaire (id_signalement, id_utilisateur, contenu, date_creation)
        VALUES (v_sig7, v_id_agt_voirie, 'Travaux achevés et compactés. En attente de validation finale par l''administration.', DATE_SUB(NOW(), INTERVAL 2 HOUR));
    END IF;

    -- ========================================================================
    -- 11. Notifications réalistes (lues et non lues)
    -- ========================================================================
    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_cit1 AND id_signalement = v_sig1 AND type_notification = 'CHANGEMENT_STATUT') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_cit1, v_sig1, v_int1,
            'Intervention démarrée sur CT-2026-0001',
            'L''Équipe Voirie Alpha-1 a démarré les travaux Avenue de la Liberté.',
            DATE_SUB(NOW(), INTERVAL 8 HOUR), DATE_SUB(NOW(), INTERVAL 8 HOUR), NULL,
            'CHANGEMENT_STATUT', 'APPLICATION', 'ENVOYEE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_cit1 AND id_signalement = v_sig4 AND type_notification = 'RESOLUTION') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_cit1, v_sig4, v_int4,
            'Signalement CT-2026-0004 résolu',
            'L''administrateur central a confirmé la résolution du signalement à Mutuelleville.',
            DATE_SUB(NOW(), INTERVAL 12 HOUR), DATE_SUB(NOW(), INTERVAL 12 HOUR), DATE_SUB(NOW(), INTERVAL 10 HOUR),
            'RESOLUTION', 'APPLICATION', 'ENVOYEE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_agt_voirie AND id_signalement = v_sig7 AND type_notification = 'AFFECTATION') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_agt_voirie, v_sig7, NULL,
            'Nouvelle affectation — CT-2026-0007',
            'Le signalement critique de La Marsa Corniche a été affecté à votre service.',
            DATE_SUB(NOW(), INTERVAL 18 HOUR), DATE_SUB(NOW(), INTERVAL 18 HOUR), NULL,
            'AFFECTATION', 'APPLICATION', 'ENVOYEE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_agt_police AND id_signalement = v_sig6 AND type_notification = 'AFFECTATION') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_agt_police, v_sig6, NULL,
            'Nouvelle affectation — CT-2026-0006',
            'Occupation illicite de trottoir Rue du Maroc affectée à la Police Municipale.',
            DATE_SUB(NOW(), INTERVAL 24 HOUR), DATE_SUB(NOW(), INTERVAL 24 HOUR), NULL,
            'AFFECTATION', 'APPLICATION', 'ENVOYEE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_admin AND id_signalement = v_sig4 AND type_notification = 'CONTESTATION') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_admin, v_sig4, NULL,
            'Nouvelle contestation sur CT-2026-0004',
            'Amira Ben Ali conteste la résolution : colmatage dégradé après la pluie.',
            DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), NULL,
            'CONTESTATION', 'APPLICATION', 'ENVOYEE'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM notification WHERE id_utilisateur = v_id_admin AND id_signalement = v_sig7 AND type_notification = 'CHANGEMENT_STATUT') THEN
        INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_envoi, date_lecture, type_notification, canal, statut_envoi)
        VALUES (
            v_id_admin, v_sig7, v_int7,
            'Intervention terminée sur CT-2026-0007',
            'La Voirie a terminé l''intervention à La Marsa Corniche. Examen de résolution requis.',
            DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL,
            'CHANGEMENT_STATUT', 'APPLICATION', 'ENVOYEE'
        );
    END IF;
END$$

DELIMITER ;

CALL seed_civitrack_dev();
DROP PROCEDURE IF EXISTS seed_civitrack_dev;
