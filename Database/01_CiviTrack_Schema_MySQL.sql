-- ============================================================================
-- CiviTrack - Schéma relationnel MySQL 8.4
-- Fichier : Database/01_CiviTrack_Schema_MySQL.sql
-- Statut  : première version DDL à exécuter et tester sur MySQL 8.4.
--
-- IMPORTANT :
--   * Ce script crée la structure. Il ne peuple pas les tables.
--   * Il ne remplace pas les contrôles métier du Service Layer.
--   * Tester d'abord sur une base de développement vide.
--   * Ne pas exécuter sur une base contenant des données à conserver.
--   * Les fichiers binaires restent dans le stockage privé, pas dans MySQL.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS civitrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE civitrack;

-- ============================================================================
-- 1. Tables indépendantes
-- ============================================================================

CREATE TABLE utilisateur (
    id_utilisateur BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    nom             VARCHAR(100) NOT NULL,
    prenom          VARCHAR(100) NOT NULL,
    email           VARCHAR(254) NOT NULL,
    telephone       VARCHAR(20) NULL,
    mot_de_passe    VARCHAR(255) NOT NULL COMMENT 'Hash de mot de passe uniquement',
    date_creation   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actif           BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_utilisateur PRIMARY KEY (id_utilisateur),
    CONSTRAINT uq_utilisateur_email UNIQUE (email)
) ENGINE=InnoDB;

CREATE TABLE service (
    id_service BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    nom         VARCHAR(120) NOT NULL,
    description TEXT NULL,
    email       VARCHAR(254) NULL,
    telephone   VARCHAR(20) NULL,
    actif       BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_service PRIMARY KEY (id_service),
    CONSTRAINT uq_service_nom UNIQUE (nom)
) ENGINE=InnoDB;

CREATE TABLE zone_geographique (
    id_zone                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_zone_parent          BIGINT UNSIGNED NULL,
    nom                     VARCHAR(120) NOT NULL,
    type_zone               VARCHAR(30) NOT NULL,
    code_postal             VARCHAR(20) NULL,
    description             TEXT NULL,
    limites_geographiques   GEOMETRY NULL SRID 4326,
    CONSTRAINT pk_zone_geographique PRIMARY KEY (id_zone),
    CONSTRAINT fk_zone_parent
        FOREIGN KEY (id_zone_parent)
        REFERENCES zone_geographique (id_zone)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_zone_type CHECK (
        type_zone IN ('GOUVERNORAT', 'DELEGATION', 'MUNICIPALITE', 'QUARTIER')
    ),
    INDEX idx_zone_parent (id_zone_parent)
) ENGINE=InnoDB;

-- ============================================================================
-- 2. Héritage Utilisateur
-- ============================================================================

CREATE TABLE citoyen (
    id_utilisateur       BIGINT UNSIGNED NOT NULL,
    adresse              VARCHAR(255) NULL,
    points               INT UNSIGNED NOT NULL DEFAULT 0,
    rayon_notification   DECIMAL(8,2) NOT NULL,
    notifications_in_app BOOLEAN NOT NULL DEFAULT TRUE,
    notifications_email  BOOLEAN NOT NULL DEFAULT FALSE,
    notifications_sms    BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_citoyen PRIMARY KEY (id_utilisateur),
    CONSTRAINT fk_citoyen_utilisateur
        FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_citoyen_rayon CHECK (rayon_notification >= 0)
) ENGINE=InnoDB;

CREATE TABLE employe (
    id_utilisateur   BIGINT UNSIGNED NOT NULL,
    matricule        VARCHAR(50) NOT NULL,
    fonction         VARCHAR(100) NOT NULL,
    date_recrutement DATE NOT NULL,
    id_service       BIGINT UNSIGNED NULL,
    type_employe     VARCHAR(20) NOT NULL,
    CONSTRAINT pk_employe PRIMARY KEY (id_utilisateur),
    CONSTRAINT uq_employe_matricule UNIQUE (matricule),
    CONSTRAINT fk_employe_utilisateur
        FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_employe_service
        FOREIGN KEY (id_service)
        REFERENCES service (id_service)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_employe_type CHECK (
        type_employe IN ('AGENT', 'ADMINISTRATEUR')
    ),
    CONSTRAINT chk_employe_service_agent CHECK (
        type_employe <> 'AGENT' OR id_service IS NOT NULL
    ),
    INDEX idx_employe_service (id_service)
) ENGINE=InnoDB;

CREATE TABLE agent (
    id_employe BIGINT UNSIGNED NOT NULL,
    CONSTRAINT pk_agent PRIMARY KEY (id_employe),
    CONSTRAINT fk_agent_employe
        FOREIGN KEY (id_employe)
        REFERENCES employe (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE administrateur (
    id_employe BIGINT UNSIGNED NOT NULL,
    id_administrateur_central TINYINT UNSIGNED
        GENERATED ALWAYS AS (1) STORED,
    CONSTRAINT pk_administrateur PRIMARY KEY (id_employe),
    CONSTRAINT uq_administrateur_central UNIQUE (id_administrateur_central),
    CONSTRAINT fk_administrateur_employe
        FOREIGN KEY (id_employe)
        REFERENCES employe (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================================
-- 3. Référentiels de compétence et de couverture
-- ============================================================================

CREATE TABLE competence_service (
    id_competence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_service    BIGINT UNSIGNED NOT NULL,
    type_probleme VARCHAR(40) NOT NULL,
    description   TEXT NULL,
    CONSTRAINT pk_competence_service PRIMARY KEY (id_competence),
    CONSTRAINT uq_competence_service_type UNIQUE (id_service, type_probleme),
    CONSTRAINT fk_competence_service
        FOREIGN KEY (id_service)
        REFERENCES service (id_service)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_competence_type_probleme CHECK (
        type_probleme IN (
            'NID_DE_POULE',
            'FISSURE_CHAUSSEE',
            'DEGRADATION_CHAUSSEE',
            'TROTTOIR_ENDOMMAGE',
            'OCCUPATION_ILLICITE_TROTTOIR',
            'STATIONNEMENT_OBSTRUCTIF'
        )
    )
) ENGINE=InnoDB;

CREATE TABLE service_zone (
    id_service BIGINT UNSIGNED NOT NULL,
    id_zone    BIGINT UNSIGNED NOT NULL,
    CONSTRAINT pk_service_zone PRIMARY KEY (id_service, id_zone),
    CONSTRAINT fk_service_zone_service
        FOREIGN KEY (id_service)
        REFERENCES service (id_service)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_service_zone_zone
        FOREIGN KEY (id_zone)
        REFERENCES zone_geographique (id_zone)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    INDEX idx_service_zone_zone_service (id_zone, id_service)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. Signalement et données associées
-- ============================================================================

CREATE TABLE signalement (
    id_signalement          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_operation            CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    reference               VARCHAR(50) NOT NULL,
    id_citoyen_lie          BIGINT UNSIGNED NULL,
    id_zone                 BIGINT UNSIGNED NOT NULL,
    id_signalement_original BIGINT UNSIGNED NULL,
    code_suivi_hash         CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL
                            COMMENT 'SHA-256 hex du code normalisé, jamais le secret en clair',
    titre                   VARCHAR(150) NOT NULL,
    description             TEXT NOT NULL,
    date_creation           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
    date_decision            DATETIME NULL,
    type_probleme           VARCHAR(40) NOT NULL,
    priorite_suggeree       VARCHAR(20) NOT NULL,
    priorite                VARCHAR(20) NULL,
    statut                  VARCHAR(40) NOT NULL DEFAULT 'EN_ATTENTE_VALIDATION',
    latitude                DECIMAL(10,7) NOT NULL,
    longitude               DECIMAL(10,7) NOT NULL,
    adresse                 VARCHAR(255) NULL,
    cree_anonymement        BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_signalement PRIMARY KEY (id_signalement),
    CONSTRAINT uq_signalement_id_operation UNIQUE (id_operation),
    CONSTRAINT uq_signalement_reference UNIQUE (reference),
    CONSTRAINT fk_signalement_citoyen
        FOREIGN KEY (id_citoyen_lie)
        REFERENCES citoyen (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_signalement_zone
        FOREIGN KEY (id_zone)
        REFERENCES zone_geographique (id_zone)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_signalement_original
        FOREIGN KEY (id_signalement_original)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_signalement_type_probleme CHECK (
        type_probleme IN (
            'NID_DE_POULE',
            'FISSURE_CHAUSSEE',
            'DEGRADATION_CHAUSSEE',
            'TROTTOIR_ENDOMMAGE',
            'OCCUPATION_ILLICITE_TROTTOIR',
            'STATIONNEMENT_OBSTRUCTIF'
        )
    ),
    CONSTRAINT chk_signalement_priorite_suggeree CHECK (
        priorite_suggeree IN ('FAIBLE', 'MOYENNE', 'ELEVEE', 'CRITIQUE')
    ),
    CONSTRAINT chk_signalement_priorite CHECK (
        priorite IS NULL OR priorite IN ('FAIBLE', 'MOYENNE', 'ELEVEE', 'CRITIQUE')
    ),
    CONSTRAINT chk_signalement_statut CHECK (
        statut IN (
            'EN_ATTENTE_VALIDATION',
            'VALIDE',
            'AFFECTE_AU_SERVICE_COMPETENT',
            'INTERVENTION_PROGRAMMEE',
            'EN_COURS_INTERVENTION',
            'RESOLU',
            'REJETE',
            'DOUBLON'
        )
    ),
    CONSTRAINT chk_signalement_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_signalement_longitude CHECK (longitude BETWEEN -180 AND 180),
    CONSTRAINT chk_signalement_doublon CHECK (
        (
            statut = 'DOUBLON'
            AND id_signalement_original IS NOT NULL
        )
        OR
        (
            statut <> 'DOUBLON'
            AND id_signalement_original IS NULL
        )
    ),
    CONSTRAINT chk_signalement_code_anonyme CHECK (
        cree_anonymement = TRUE OR code_suivi_hash IS NULL
    ),
    INDEX idx_signalement_statut_date (statut, date_creation),
    INDEX idx_signalement_citoyen (id_citoyen_lie),
    INDEX idx_signalement_zone (id_zone),
    INDEX idx_signalement_original (id_signalement_original)
) ENGINE=InnoDB;

CREATE TABLE reponse_questionnaire (
    id_reponse       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement   BIGINT UNSIGNED NOT NULL,
    code_question    VARCHAR(100) NOT NULL,
    valeur_reponse   TEXT NOT NULL,
    date_reponse     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_reponse_questionnaire PRIMARY KEY (id_reponse),
    CONSTRAINT uq_reponse_signalement_question UNIQUE (id_signalement, code_question),
    CONSTRAINT fk_reponse_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE historique_statut (
    id_historique     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement    BIGINT UNSIGNED NOT NULL,
    id_utilisateur    BIGINT UNSIGNED NULL,
    ancien_statut     VARCHAR(40) NULL,
    nouveau_statut    VARCHAR(40) NOT NULL,
    date_modification DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    commentaire       TEXT NULL,
    CONSTRAINT pk_historique_statut PRIMARY KEY (id_historique),
    CONSTRAINT fk_historique_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_historique_utilisateur
        FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_historique_ancien_statut CHECK (
        ancien_statut IS NULL OR ancien_statut IN (
            'EN_ATTENTE_VALIDATION',
            'VALIDE',
            'AFFECTE_AU_SERVICE_COMPETENT',
            'INTERVENTION_PROGRAMMEE',
            'EN_COURS_INTERVENTION',
            'RESOLU',
            'REJETE',
            'DOUBLON'
        )
    ),
    CONSTRAINT chk_historique_nouveau_statut CHECK (
        nouveau_statut IN (
            'EN_ATTENTE_VALIDATION',
            'VALIDE',
            'AFFECTE_AU_SERVICE_COMPETENT',
            'INTERVENTION_PROGRAMMEE',
            'EN_COURS_INTERVENTION',
            'RESOLU',
            'REJETE',
            'DOUBLON'
        )
    ),
    INDEX idx_historique_signalement_date (id_signalement, date_modification)
) ENGINE=InnoDB;

CREATE TABLE commentaire (
    id_commentaire   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement   BIGINT UNSIGNED NOT NULL,
    id_utilisateur   BIGINT UNSIGNED NOT NULL,
    contenu          TEXT NOT NULL,
    date_creation    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_modification DATETIME NULL,
    CONSTRAINT pk_commentaire PRIMARY KEY (id_commentaire),
    CONSTRAINT fk_commentaire_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_commentaire_utilisateur
        FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    INDEX idx_commentaire_signalement_date (id_signalement, date_creation)
) ENGINE=InnoDB;

CREATE TABLE confirmation (
    id_confirmation BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement  BIGINT UNSIGNED NOT NULL,
    id_citoyen      BIGINT UNSIGNED NOT NULL,
    date_confirmation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    commentaire     TEXT NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    id_citoyen_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (
            CASE WHEN active = TRUE THEN id_citoyen ELSE NULL END
        ) STORED,
    CONSTRAINT pk_confirmation PRIMARY KEY (id_confirmation),
    CONSTRAINT uq_confirmation_active UNIQUE (id_signalement, id_citoyen_actif),
    CONSTRAINT fk_confirmation_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_confirmation_citoyen
        FOREIGN KEY (id_citoyen)
        REFERENCES citoyen (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE contestation (
    id_contestation          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement           BIGINT UNSIGNED NOT NULL,
    id_citoyen               BIGINT UNSIGNED NOT NULL,
    motif                    TEXT NOT NULL,
    date_creation            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    statut_contestation      VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE',
    decision_admin           TEXT NULL,
    id_administrateur_decision BIGINT UNSIGNED NULL,
    date_decision            DATETIME NULL,
    id_citoyen_en_attente    BIGINT UNSIGNED
        GENERATED ALWAYS AS (
            CASE
                WHEN statut_contestation = 'EN_ATTENTE' THEN id_citoyen
                ELSE NULL
            END
        ) STORED,
    CONSTRAINT pk_contestation PRIMARY KEY (id_contestation),
    CONSTRAINT uq_contestation_pending UNIQUE (id_signalement, id_citoyen_en_attente),
    CONSTRAINT fk_contestation_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_contestation_citoyen
        FOREIGN KEY (id_citoyen)
        REFERENCES citoyen (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_contestation_administrateur
        FOREIGN KEY (id_administrateur_decision)
        REFERENCES administrateur (id_employe)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_contestation_statut CHECK (
        statut_contestation IN ('EN_ATTENTE', 'ACCEPTEE', 'REJETEE')
    ),
    CONSTRAINT chk_contestation_decision CHECK (
        (
            statut_contestation = 'EN_ATTENTE'
            AND decision_admin IS NULL
            AND id_administrateur_decision IS NULL
            AND date_decision IS NULL
        )
        OR
        (
            statut_contestation IN ('ACCEPTEE', 'REJETEE')
            AND decision_admin IS NOT NULL
            AND CHAR_LENGTH(TRIM(decision_admin)) > 0
            AND id_administrateur_decision IS NOT NULL
            AND date_decision IS NOT NULL
        )
    )
) ENGINE=InnoDB;

-- ============================================================================
-- 5. Affectation et Intervention
-- ============================================================================

CREATE TABLE affectation (
    id_affectation       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement       BIGINT UNSIGNED NOT NULL,
    id_service           BIGINT UNSIGNED NOT NULL,
    id_administrateur    BIGINT UNSIGNED NOT NULL,
    date_affectation     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_fin             DATETIME NULL,
    commentaire          TEXT NULL,
    id_signalement_actif BIGINT UNSIGNED
        GENERATED ALWAYS AS (
            CASE WHEN date_fin IS NULL THEN id_signalement ELSE NULL END
        ) STORED,
    CONSTRAINT pk_affectation PRIMARY KEY (id_affectation),
    CONSTRAINT uq_affectation_signalement_actif UNIQUE (id_signalement_actif),
    CONSTRAINT uq_affectation_id_signalement UNIQUE (id_affectation, id_signalement),
    CONSTRAINT fk_affectation_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_affectation_service
        FOREIGN KEY (id_service)
        REFERENCES service (id_service)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_affectation_administrateur
        FOREIGN KEY (id_administrateur)
        REFERENCES administrateur (id_employe)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_affectation_dates CHECK (
        date_fin IS NULL OR date_fin >= date_affectation
    ),
    INDEX idx_affectation_service (id_service)
) ENGINE=InnoDB;

CREATE TABLE intervention (
    id_intervention       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_affectation        BIGINT UNSIGNED NOT NULL,
    id_signalement        BIGINT UNSIGNED NOT NULL,
    id_agent_responsable  BIGINT UNSIGNED NULL,
    date_programmation    DATETIME NOT NULL,
    date_debut            DATETIME NULL,
    date_fin              DATETIME NULL,
    date_annulation       DATETIME NULL,
    motif_annulation      TEXT NULL,
    duree_estimee         INT UNSIGNED NOT NULL,
    nom_equipe            VARCHAR(120) NOT NULL,
    statut                VARCHAR(20) NOT NULL DEFAULT 'PLANIFIEE',
    description_travaux   TEXT NULL,
    observation           TEXT NULL,
    CONSTRAINT pk_intervention PRIMARY KEY (id_intervention),
    CONSTRAINT uq_intervention_id_signalement UNIQUE (id_intervention, id_signalement),
    CONSTRAINT fk_intervention_affectation_signalement
        FOREIGN KEY (id_affectation, id_signalement)
        REFERENCES affectation (id_affectation, id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_intervention_agent
        FOREIGN KEY (id_agent_responsable)
        REFERENCES agent (id_employe)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_intervention_duree CHECK (duree_estimee > 0),
    CONSTRAINT chk_intervention_statut CHECK (
        statut IN ('PLANIFIEE', 'EN_COURS', 'TERMINEE', 'ANNULEE', 'REPORTEE')
    ),
    CONSTRAINT chk_intervention_dates CHECK (
        date_fin IS NULL OR (
            date_debut IS NOT NULL
            AND date_fin >= date_debut
        )
    ),
    CONSTRAINT chk_intervention_annulation_date CHECK (
        date_annulation IS NULL
        OR date_annulation >= COALESCE(date_debut, date_programmation)
    ),
    CONSTRAINT chk_intervention_annulation_motif CHECK (
        date_annulation IS NULL
        OR (
            motif_annulation IS NOT NULL
            AND CHAR_LENGTH(TRIM(motif_annulation)) > 0
        )
    ),
    CONSTRAINT chk_intervention_etat_coherent CHECK (
        (
            statut IN ('PLANIFIEE', 'REPORTEE')
            AND date_debut IS NULL
            AND date_fin IS NULL
            AND date_annulation IS NULL
            AND motif_annulation IS NULL
        )
        OR
        (
            statut = 'EN_COURS'
            AND date_debut IS NOT NULL
            AND date_fin IS NULL
            AND date_annulation IS NULL
            AND motif_annulation IS NULL
        )
        OR
        (
            statut = 'TERMINEE'
            AND date_debut IS NOT NULL
            AND date_fin IS NOT NULL
            AND date_fin >= date_debut
            AND date_annulation IS NULL
            AND motif_annulation IS NULL
            AND description_travaux IS NOT NULL
            AND CHAR_LENGTH(TRIM(description_travaux)) > 0
        )
        OR
        (
            statut = 'ANNULEE'
            AND date_annulation IS NOT NULL
            AND date_fin IS NULL
            AND motif_annulation IS NOT NULL
            AND CHAR_LENGTH(TRIM(motif_annulation)) > 0
            AND (
                date_debut IS NULL
                OR (
                    description_travaux IS NOT NULL
                    AND CHAR_LENGTH(TRIM(description_travaux)) > 0
                )
            )
        )
    ),
    INDEX idx_intervention_affectation_statut (id_affectation, statut),
    INDEX idx_intervention_signalement_statut (id_signalement, statut),
    INDEX idx_intervention_agent (id_agent_responsable)
) ENGINE=InnoDB;

-- ============================================================================
-- 6. Pièces jointes et notifications
-- ============================================================================

CREATE TABLE piece_jointe (
    id_piece_jointe       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_signalement        BIGINT UNSIGNED NOT NULL,
    id_intervention       BIGINT UNSIGNED NULL,
    id_auteur             BIGINT UNSIGNED NULL,
    nom_fichier           VARCHAR(255) NOT NULL,
    chemin_fichier        VARCHAR(500) NOT NULL COMMENT 'Chemin interne dans le stockage privé',
    type_fichier          VARCHAR(20) NOT NULL,
    date_ajout            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    description           TEXT NULL,
    categorie_piece_jointe VARCHAR(30) NOT NULL,
    CONSTRAINT pk_piece_jointe PRIMARY KEY (id_piece_jointe),
    CONSTRAINT fk_piece_jointe_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_piece_jointe_intervention_signalement
        FOREIGN KEY (id_intervention, id_signalement)
        REFERENCES intervention (id_intervention, id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_piece_jointe_auteur
        FOREIGN KEY (id_auteur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_piece_jointe_type CHECK (
        type_fichier IN ('IMAGE', 'DOCUMENT')
    ),
    CONSTRAINT chk_piece_jointe_categorie CHECK (
        (
            categorie_piece_jointe = 'APRES_INTERVENTION'
            AND id_intervention IS NOT NULL
        )
        OR
        (
            categorie_piece_jointe IN ('AVANT_INTERVENTION', 'AUTRE')
            AND id_intervention IS NULL
        )
    ),
    INDEX idx_piece_jointe_signalement (id_signalement),
    INDEX idx_piece_jointe_intervention_signalement (id_intervention, id_signalement)
) ENGINE=InnoDB;

CREATE TABLE notification (
    id_notification BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_utilisateur  BIGINT UNSIGNED NOT NULL,
    id_signalement  BIGINT UNSIGNED NULL,
    id_intervention BIGINT UNSIGNED NULL,
    titre           VARCHAR(150) NOT NULL,
    contenu         TEXT NOT NULL,
    date_creation   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_envoi      DATETIME NULL,
    date_lecture    DATETIME NULL,
    type_notification VARCHAR(30) NOT NULL,
    canal           VARCHAR(20) NOT NULL,
    statut_envoi    VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE',
    CONSTRAINT pk_notification PRIMARY KEY (id_notification),
    CONSTRAINT fk_notification_utilisateur
        FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_notification_signalement
        FOREIGN KEY (id_signalement)
        REFERENCES signalement (id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_notification_intervention_signalement
        FOREIGN KEY (id_intervention, id_signalement)
        REFERENCES intervention (id_intervention, id_signalement)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_notification_intervention_signalement CHECK (
        id_intervention IS NULL OR id_signalement IS NOT NULL
    ),
    CONSTRAINT chk_notification_type CHECK (
        type_notification IN (
            'VALIDATION',
            'REJET',
            'AFFECTATION',
            'PROGRAMMATION',
            'CHANGEMENT_STATUT',
            'RESOLUTION',
            'RAPPEL',
            'PROXIMITE',
            'CONTESTATION'
        )
    ),
    CONSTRAINT chk_notification_canal CHECK (
        canal IN ('APPLICATION', 'EMAIL', 'SMS')
    ),
    CONSTRAINT chk_notification_statut_envoi CHECK (
        statut_envoi IN ('EN_ATTENTE', 'ENVOYEE', 'ECHEC')
    ),
    INDEX idx_notification_destinataire_lecture (id_utilisateur, date_lecture),
    INDEX idx_notification_signalement (id_signalement)
) ENGINE=InnoDB;

-- ============================================================================
-- 7. Triggers et procédure contrôlée pour l'héritage Employe
-- ============================================================================
-- Le compte applicatif ne doit pas recevoir de droits DML directs sur
-- employe, agent et administrateur. Il utilise creer_employe().
-- Les commandes GRANT/REVOKE dépendent du nom du compte/role de déploiement ;
-- elles sont donc documentées après les objets SQL et non exécutées ici.

DELIMITER $$

CREATE TRIGGER ai_zone_verifier_parent
AFTER INSERT ON zone_geographique
FOR EACH ROW
BEGIN
    IF NEW.id_zone_parent IS NOT NULL
       AND NEW.id_zone_parent = NEW.id_zone THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Une zone ne peut pas etre son propre parent';
    END IF;
END$$

CREATE TRIGGER bu_zone_verifier_parent
BEFORE UPDATE ON zone_geographique
FOR EACH ROW
BEGIN
    IF NEW.id_zone_parent IS NOT NULL
       AND NEW.id_zone_parent = NEW.id_zone THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Une zone ne peut pas etre son propre parent';
    END IF;
END$$

CREATE TRIGGER ai_signalement_verifier_original
AFTER INSERT ON signalement
FOR EACH ROW
BEGIN
    IF NEW.id_signalement_original IS NOT NULL
       AND NEW.id_signalement_original = NEW.id_signalement THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un signalement ne peut pas etre son propre doublon';
    END IF;
END$$

CREATE TRIGGER bu_signalement_verifier_original
BEFORE UPDATE ON signalement
FOR EACH ROW
BEGIN
    IF NEW.id_signalement_original IS NOT NULL
       AND NEW.id_signalement_original = NEW.id_signalement THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un signalement ne peut pas etre son propre doublon';
    END IF;
END$$

CREATE TRIGGER bi_agent_verifier_type
BEFORE INSERT ON agent
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(20);
    SELECT type_employe
      INTO v_type
      FROM employe
     WHERE id_utilisateur = NEW.id_employe;

    IF v_type IS NULL OR v_type <> 'AGENT' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un Agent doit référencer un Employe de type AGENT';
    END IF;
END$$

CREATE TRIGGER bu_agent_verifier_type
BEFORE UPDATE ON agent
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(20);

    IF NEW.id_employe <> OLD.id_employe THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La cle d un sous-type Agent est immuable';
    END IF;

    SELECT type_employe
      INTO v_type
      FROM employe
     WHERE id_utilisateur = NEW.id_employe;

    IF v_type IS NULL OR v_type <> 'AGENT' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un Agent doit référencer un Employe de type AGENT';
    END IF;
END$$

CREATE TRIGGER bd_agent_interdire_suppression_directe
BEFORE DELETE ON agent
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Suppression directe du sous-type Agent interdite';
END$$

CREATE TRIGGER bi_administrateur_verifier_type
BEFORE INSERT ON administrateur
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(20);
    SELECT type_employe
      INTO v_type
      FROM employe
     WHERE id_utilisateur = NEW.id_employe;

    IF v_type IS NULL OR v_type <> 'ADMINISTRATEUR' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un Administrateur doit référencer un Employe de type ADMINISTRATEUR';
    END IF;
END$$

CREATE TRIGGER bu_administrateur_verifier_type
BEFORE UPDATE ON administrateur
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(20);

    IF NEW.id_employe <> OLD.id_employe THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La cle d un sous-type Administrateur est immuable';
    END IF;

    SELECT type_employe
      INTO v_type
      FROM employe
     WHERE id_utilisateur = NEW.id_employe;

    IF v_type IS NULL OR v_type <> 'ADMINISTRATEUR' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un Administrateur doit référencer un Employe de type ADMINISTRATEUR';
    END IF;
END$$

CREATE TRIGGER bd_administrateur_interdire_suppression_directe
BEFORE DELETE ON administrateur
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Suppression directe du sous-type Administrateur interdite';
END$$

CREATE TRIGGER bu_employe_type_immuable
BEFORE UPDATE ON employe
FOR EACH ROW
BEGIN
    IF NEW.type_employe <> OLD.type_employe THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le type Employe est immuable via les operations ordinaires';
    END IF;
END$$

CREATE PROCEDURE creer_employe(
    IN p_nom              VARCHAR(100),
    IN p_prenom           VARCHAR(100),
    IN p_email            VARCHAR(254),
    IN p_telephone        VARCHAR(20),
    IN p_hash_mot_de_passe VARCHAR(255),
    IN p_matricule        VARCHAR(50),
    IN p_fonction         VARCHAR(100),
    IN p_date_recrutement DATE,
    IN p_id_service       BIGINT UNSIGNED,
    IN p_type_employe     VARCHAR(20)
)
SQL SECURITY DEFINER
MODIFIES SQL DATA
BEGIN
    DECLARE v_id_utilisateur BIGINT UNSIGNED;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_type_employe IS NULL OR p_type_employe NOT IN ('AGENT', 'ADMINISTRATEUR') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Type Employe invalide';
    END IF;

    IF p_type_employe = 'AGENT' AND p_id_service IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un Agent doit appartenir a un Service';
    END IF;

    START TRANSACTION;

    INSERT INTO utilisateur (
        nom, prenom, email, telephone, mot_de_passe
    ) VALUES (
        p_nom, p_prenom, p_email, p_telephone, p_hash_mot_de_passe
    );

    SET v_id_utilisateur = LAST_INSERT_ID();

    INSERT INTO employe (
        id_utilisateur, matricule, fonction, date_recrutement,
        id_service, type_employe
    ) VALUES (
        v_id_utilisateur, p_matricule, p_fonction, p_date_recrutement,
        p_id_service, p_type_employe
    );

    IF p_type_employe = 'AGENT' THEN
        INSERT INTO agent (id_employe) VALUES (v_id_utilisateur);
    ELSE
        INSERT INTO administrateur (id_employe) VALUES (v_id_utilisateur);
    END IF;

    COMMIT;

    SELECT v_id_utilisateur AS id_utilisateur_cree;
END$$

DELIMITER ;

-- ============================================================================
-- 8. Permissions applicatives - modèle à adapter au compte de déploiement
-- ============================================================================
-- Ne pas accorder INSERT/UPDATE/DELETE directement sur utilisateur/employe/
-- agent/administrateur au compte applicatif si l'invariant d'héritage doit
-- être garanti par creer_employe().
--
-- Exemple à adapter après création du compte ou rôle :
--   GRANT EXECUTE ON PROCEDURE civitrack.creer_employe TO 'civitrack_app_role';
--   REVOKE INSERT, UPDATE, DELETE ON civitrack.employe
--       FROM 'civitrack_app_role';
--   REVOKE INSERT, UPDATE, DELETE ON civitrack.agent
--       FROM 'civitrack_app_role';
--   REVOKE INSERT, UPDATE, DELETE ON civitrack.administrateur
--       FROM 'civitrack_app_role';
--   REVOKE INSERT, UPDATE, DELETE ON civitrack.utilisateur
--       FROM 'civitrack_app_role';
--
-- Accorder ensuite les droits SELECT et les droits DML strictement nécessaires
-- sur les autres tables selon les opérations réellement exposées par le Backend.
--
-- ============================================================================
-- FIN DU SCRIPT
-- ============================================================================
