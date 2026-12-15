#!/usr/bin/env bash
set -euo pipefail

MYSQL=(mysql --protocol=tcp -h127.0.0.1 -P3306 -uroot -proot --show-warnings)

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "PASS: $*"; }

# Schema creation is validated by the main DDL workflow. These checks run against
# a fresh MySQL service and verify actual constraints, not merely object counts.
${MYSQL[@]} civitrack <<'SQL'
INSERT INTO utilisateur (id_utilisateur, nom, prenom, email, mot_de_passe)
VALUES
 (900001, 'Test', 'Citizen', 'citizen@test.invalid', 'not-a-real-password-hash'),
 (900002, 'Test', 'Admin', 'admin@test.invalid', 'not-a-real-password-hash'),
 (900003, 'Test', 'Agent', 'agent@test.invalid', 'not-a-real-password-hash');

INSERT INTO citoyen (id_utilisateur, rayon_notification) VALUES (900001, 2.5);
INSERT INTO service (id_service, nom) VALUES (900010, 'Service Test');
INSERT INTO zone_geographique (id_zone, nom, type_zone) VALUES (900020, 'Zone Test', 'QUARTIER');
INSERT INTO employe (id_utilisateur, matricule, fonction, date_recrutement, id_service, type_employe)
VALUES
 (900002, 'ADM-TEST', 'Administrateur', '2026-01-01', NULL, 'ADMINISTRATEUR'),
 (900003, 'AGT-TEST', 'Agent', '2026-01-01', 900010, 'AGENT');
INSERT INTO administrateur (id_employe) VALUES (900002);
INSERT INTO agent (id_employe) VALUES (900003);
INSERT INTO competence_service (id_service, type_probleme) VALUES (900010, 'NID_DE_POULE');
INSERT INTO service_zone (id_service, id_zone) VALUES (900010, 900020);

INSERT INTO signalement
 (id_signalement, id_operation, reference, id_citoyen_lie, id_zone, titre, description,
  type_probleme, priorite_suggeree, statut, latitude, longitude)
VALUES
 (900100, 'test-op-0001', 'TEST-0001', 900001, 900020, 'Nid de poule', 'Fixture',
  'NID_DE_POULE', 'MOYENNE', 'VALIDE', 36.8, 10.1),
 (900101, 'test-op-0002', 'TEST-0002', 900001, 900020, 'Fissure', 'Fixture',
  'FISSURE_CHAUSSEE', 'FAIBLE', 'VALIDE', 36.81, 10.11);

INSERT INTO affectation
 (id_affectation, id_signalement, id_service, id_administrateur)
VALUES (900200, 900100, 900010, 900002);

INSERT INTO intervention
 (id_intervention, id_affectation, id_signalement, id_agent_responsable,
  date_programmation, duree_estimee, nom_equipe, statut)
VALUES
 (900300, 900200, 900100, 900003, '2026-12-20 09:00:00', 60, 'Equipe Test', 'PLANIFIEE');

INSERT INTO piece_jointe
 (id_signalement, id_intervention, nom_fichier, chemin_fichier, type_fichier, categorie_piece_jointe)
VALUES
 (900100, 900300, 'after.jpg', 'tests/after.jpg', 'IMAGE', 'APRES_INTERVENTION');

INSERT INTO notification
 (id_utilisateur, id_signalement, id_intervention, titre, contenu,
  type_notification, canal)
VALUES
 (900001, 900100, 900300, 'Test', 'Notification fixture', 'PROGRAMMATION', 'APPLICATION');
SQL
pass "valid relational fixtures insert"
# Build a valid Intervention belonging to the second Signalement for mismatch tests.
"${MYSQL[@]}" civitrack <<'SQL'
INSERT INTO affectation (id_affectation,id_signalement,id_service,id_administrateur)
VALUES (900201,900101,900010,900002);
INSERT INTO intervention
 (id_intervention,id_affectation,id_signalement,date_programmation,duree_estimee,nom_equipe,statut)
VALUES
 (900301,900201,900101,'2026-12-22 09:00:00',45,'Second fixture team','PLANIFIEE');
SQL


# A duplicate active assignment for the same Signalement must be rejected.
if "${MYSQL[@]}" civitrack -e "INSERT INTO affectation (id_signalement,id_service,id_administrateur) VALUES (900100,900010,900002);" >/dev/null 2>&1; then
  fail "second active Affectation was accepted"
fi
pass "only one active Affectation per Signalement"

# Generated-column uniqueness must reject a second active Confirmation.
"${MYSQL[@]}" civitrack -e "INSERT INTO confirmation (id_signalement,id_citoyen,active) VALUES (900100,900001,TRUE);"
if "${MYSQL[@]}" civitrack -e "INSERT INTO confirmation (id_signalement,id_citoyen,active) VALUES (900100,900001,TRUE);" >/dev/null 2>&1; then
  fail "duplicate active Confirmation was accepted"
fi
pass "only one active Confirmation per Citizen and Signalement"

# The composite FK must reject an Intervention attached to the wrong Signalement.
if "${MYSQL[@]}" civitrack -e "INSERT INTO intervention (id_affectation,id_signalement,date_programmation,duree_estimee,nom_equipe) VALUES (900200,900101,'2026-12-21 09:00:00',30,'Bad team');" >/dev/null 2>&1; then
  fail "mismatched Affectation/Signalement pair was accepted"
fi
pass "Intervention must match its Affectation Signalement"

# APRES_INTERVENTION requires a matching Intervention.
if "${MYSQL[@]}" civitrack -e "INSERT INTO piece_jointe (id_signalement,nom_fichier,chemin_fichier,type_fichier,categorie_piece_jointe) VALUES (900100,'bad.jpg','tests/bad.jpg','IMAGE','APRES_INTERVENTION');" >/dev/null 2>&1; then
  fail "APRES_INTERVENTION without Intervention was accepted"
fi
pass "APRES_INTERVENTION requires an Intervention"

# CHECK constraint rejects invalid coordinates.
if "${MYSQL[@]}" civitrack -e "INSERT INTO signalement (id_operation,reference,id_zone,titre,description,type_probleme,priorite_suggeree,statut,latitude,longitude) VALUES ('test-op-bad','TEST-BAD','900020','Bad','Bad','NID_DE_POULE','FAIBLE','VALIDE',120,10);" >/dev/null 2>&1; then
  fail "invalid latitude was accepted"
fi
pass "latitude CHECK constraint"

# Triggers reject self-parenting even though AUTO_INCREMENT CHECK was not usable.
if "${MYSQL[@]}" civitrack -e "INSERT INTO zone_geographique (id_zone,id_zone_parent,nom,type_zone) VALUES (900030,900030,'Self parent','QUARTIER');" >/dev/null 2>&1; then
  fail "self-parent Zone was accepted"
fi
pass "Zone cannot be its own parent"

# The prototype permits exactly one central Administrator.
# The generated constant key + UNIQUE constraint must reject a second subtype row.
if "${MYSQL[@]}" civitrack -e "
  START TRANSACTION;
  INSERT INTO utilisateur (nom,prenom,email,mot_de_passe)
    VALUES ('Second','Admin','second-admin-direct@test.invalid','hash');
  SET @second_admin_id = LAST_INSERT_ID();
  INSERT INTO employe (id_utilisateur,matricule,fonction,date_recrutement,id_service,type_employe)
    VALUES (@second_admin_id,'ADM-SECOND-DIRECT','Administrateur','2026-01-01',NULL,'ADMINISTRATEUR');
  INSERT INTO administrateur (id_employe) VALUES (@second_admin_id);
  COMMIT;
" >/dev/null 2>&1; then
  fail "a second central Administrator was accepted by MySQL"
fi
pass "MySQL enforces one central Administrator"

# The controlled provisioning procedure must also reject a second Administrator
# and roll back its preceding Utilisateur + Employe inserts.
if "${MYSQL[@]}" civitrack -e "CALL creer_employe('Second','Admin','second-admin-procedure@test.invalid',NULL,'hash','ADM-SECOND-PROC','Administrateur','2026-01-01',NULL,'ADMINISTRATEUR');" >/dev/null 2>&1; then
  fail "creer_employe accepted a second central Administrator"
fi
COUNT="$("${MYSQL[@]}" civitrack -Nse "SELECT COUNT(*) FROM utilisateur WHERE email='second-admin-procedure@test.invalid';")"
test "$COUNT" -eq 0 || fail "failed Administrator provisioning left an Utilisateur row"
COUNT="$("${MYSQL[@]}" civitrack -Nse "SELECT COUNT(*) FROM employe WHERE matricule='ADM-SECOND-PROC';")"
test "$COUNT" -eq 0 || fail "failed Administrator provisioning left an Employe row"
pass "second Administrator provisioning is rejected and rolled back"

# Procedure must create exactly one subtype and matching discriminator.
"${MYSQL[@]}" civitrack -e "CALL creer_employe('Proc','Agent','proc-agent@test.invalid',NULL,'hash','PROC-AGT','Agent','2026-01-01',900010,'AGENT');"
COUNT=$("${MYSQL[@]}" civitrack -Nse "SELECT COUNT(*) FROM employe e JOIN agent a ON a.id_employe=e.id_utilisateur LEFT JOIN administrateur ad ON ad.id_employe=e.id_utilisateur WHERE e.matricule='PROC-AGT' AND e.type_employe='AGENT' AND ad.id_employe IS NULL;")
test "$COUNT" -eq 1 || fail "creer_employe did not create exactly one Agent subtype"
pass "creer_employe creates a consistent subtype atomically"

# UPDATE trigger must reject a Zone becoming its own parent.
if "${MYSQL[@]}" civitrack -e "UPDATE zone_geographique SET id_zone_parent=id_zone WHERE id_zone=900020;" >/dev/null 2>&1; then
  fail "Zone UPDATE trigger accepted self-parenting"
fi
pass "Zone UPDATE trigger rejects self-parenting"

# Signalement UPDATE trigger must reject direct self-reference.
if "${MYSQL[@]}" civitrack -e "UPDATE signalement SET id_signalement_original=id_signalement WHERE id_signalement=900100;" >/dev/null 2>&1; then
  fail "Signalement UPDATE trigger accepted self-reference"
fi
pass "Signalement UPDATE trigger rejects self-reference"

# Subtype triggers must reject an Agent row for an Administrateur Employe.
if "${MYSQL[@]}" civitrack -e "INSERT INTO agent (id_employe) VALUES (900002);" >/dev/null 2>&1; then
  fail "Agent subtype trigger accepted an Administrateur Employe"
fi
pass "Agent subtype trigger validates Employe discriminator"

# Subtype triggers must reject an Administrateur row for an Agent Employe.
if "${MYSQL[@]}" civitrack -e "INSERT INTO administrateur (id_employe) VALUES (900003);" >/dev/null 2>&1; then
  fail "Administrateur subtype trigger accepted an Agent Employe"
fi
pass "Administrateur subtype trigger validates Employe discriminator"

# Subtype primary keys are immutable and direct subtype deletion is blocked.
if "${MYSQL[@]}" civitrack -e "UPDATE agent SET id_employe=900002 WHERE id_employe=900003;" >/dev/null 2>&1; then
  fail "Agent subtype trigger accepted primary-key mutation"
fi
pass "Agent subtype primary key is immutable"

if "${MYSQL[@]}" civitrack -e "UPDATE administrateur SET id_employe=900003 WHERE id_employe=900002;" >/dev/null 2>&1; then
  fail "Administrateur subtype trigger accepted primary-key mutation"
fi
pass "Administrateur subtype primary key is immutable"

if "${MYSQL[@]}" civitrack -e "DELETE FROM agent WHERE id_employe=900003;" >/dev/null 2>&1; then
  fail "direct Agent subtype deletion was accepted"
fi
pass "direct Agent subtype deletion is blocked"

if "${MYSQL[@]}" civitrack -e "DELETE FROM administrateur WHERE id_employe=900002;" >/dev/null 2>&1; then
  fail "direct Administrateur subtype deletion was accepted"
fi
pass "direct Administrateur subtype deletion is blocked"

# Employe discriminator is immutable through ordinary UPDATE operations.
if "${MYSQL[@]}" civitrack -e "UPDATE employe SET type_employe='ADMINISTRATEUR' WHERE id_utilisateur=900003;" >/dev/null 2>&1; then
  fail "Employe discriminator mutation was accepted"
fi
pass "Employe discriminator is immutable"

# A Citizen may have only one pending Contestation per Signalement.
"${MYSQL[@]}" civitrack -e "INSERT INTO contestation (id_signalement,id_citoyen,motif) VALUES (900100,900001,'First pending contestation');"
if "${MYSQL[@]}" civitrack -e "INSERT INTO contestation (id_signalement,id_citoyen,motif) VALUES (900100,900001,'Second pending contestation');" >/dev/null 2>&1; then
  fail "a second pending Contestation for the same Citizen and Signalement was accepted"
fi
pass "only one pending Contestation per Citizen and Signalement"

# Composite FK must reject a PieceJointe whose Intervention belongs to another Signalement.
if "${MYSQL[@]}" civitrack -e "INSERT INTO piece_jointe (id_signalement,id_intervention,nom_fichier,chemin_fichier,type_fichier,categorie_piece_jointe) VALUES (900100,900301,'mismatch.jpg','tests/mismatch.jpg','IMAGE','APRES_INTERVENTION');" >/dev/null 2>&1; then
  fail "PieceJointe accepted an Intervention belonging to another Signalement"
fi
pass "PieceJointe Intervention must match its Signalement"

# The same composite FK rule applies to Notification.
if "${MYSQL[@]}" civitrack -e "INSERT INTO notification (id_utilisateur,id_signalement,id_intervention,titre,contenu,type_notification,canal) VALUES (900001,900100,900301,'Mismatch','Invalid pair','PROGRAMMATION','APPLICATION');" >/dev/null 2>&1; then
  fail "Notification accepted an Intervention belonging to another Signalement"
fi
pass "Notification Intervention must match its Signalement"

# Force a mid-procedure failure: duplicate matricule after Utilisateur insertion.
# The EXIT HANDLER must roll back the newly inserted Utilisateur.
if "${MYSQL[@]}" civitrack -e "CALL creer_employe('Rollback','Agent','rollback-agent@test.invalid',NULL,'hash','AGT-TEST','Agent','2026-01-01',900010,'AGENT');" >/dev/null 2>&1; then
  fail "creer_employe accepted a duplicate matricule"
fi
COUNT="$("${MYSQL[@]}" civitrack -Nse "SELECT COUNT(*) FROM utilisateur WHERE email='rollback-agent@test.invalid';")"
test "$COUNT" -eq 0 || fail "creer_employe did not roll back Utilisateur after a mid-procedure failure"
COUNT="$("${MYSQL[@]}" civitrack -Nse "SELECT COUNT(*) FROM employe WHERE matricule='AGT-TEST';")"
test "$COUNT" -eq 1 || fail "failed procedure altered the pre-existing Employe row"
pass "creer_employe rolls back all writes after a mid-procedure failure"

echo "All CiviTrack MySQL integrity tests passed."
