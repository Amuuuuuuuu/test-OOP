# CiviTrack — Plateforme de signalement et suivi de voirie

Application multi-interfaces reposant sur un backend Java, une base MySQL 8.4 (avec bascule locale H2 en développement), une application JavaFX hybride et une interface React/Vite servie derrière un proxy Express.

## Architecture

- **Backend HTTP Java (autoritaire)** : tn.civitrack.backend.CiviTrackBackendMain, par défaut sur http://127.0.0.1:8080.
- **Base de données** : MySQL 8.4 en priorité, avec fallback local H2 ; les scripts sont dans Database/.
- **Pages runtime Web (JavaFX / WebView)** : src/main/resources/web/pages/, connectées au backend par le bridge JavaFX et civitrack-live-connector.js.
- **Frontend React SPA + proxy Express** : server.ts sert React/Vite sur le port 3000 et relaie les appels /api/* vers le backend Java.
- **Source de vérité** : le backend Java et sa base MySQL/H2. Le serveur Express ne conserve aucun utilisateur, signalement ou autre donnée métier.

## Prérequis

- **JDK 27** : le projet compile avec maven.compiler.release=27 dans pom.xml. Java 21 n'est pas suffisant.
- Maven 3.9 ou plus récent.
- Node.js 22 ou plus récent.
- Bun (recommandé, le dépôt contient bun.lock) ou npm.
- MySQL 8.4 si l'on veut utiliser MySQL. Sans MySQL, le backend peut utiliser son fallback H2 local.

## Démarrage sous Windows (PowerShell)

Les variables ci-dessous sont à définir dans le terminal qui lance le backend Java. Un fichier .env n'est pas automatiquement chargé par Java ni par le serveur Express de ce dépôt.

### 1. Configurer et démarrer le backend Java

Pour MySQL local :

    $env:CIVITRACK_HTTP_PORT = "8080"
    $env:CIVITRACK_API_URL = "http://127.0.0.1:8080"
    $env:CIVITRACK_DB_URL = "jdbc:mysql://localhost:3306/civitrack?useSSL=false&serverTimezone=UTC"
    $env:CIVITRACK_DB_USER = "civitrack_app"
    $env:CIVITRACK_DB_PASSWORD = "VOTRE_MOT_DE_PASSE_MYSQL"
    $env:CIVITRACK_SEED = "development"
    mvn exec:java

Ne remplacez pas le mot de passe de votre base par un mot de passe écrit dans le dépôt. Ne publiez jamais votre fichier d'environnement.

Le script de schéma MySQL est prévu pour une base de développement vide. Le seed est idempotent et n'efface pas les données existantes.

### 2. Démarrer l'interface React

Dans un deuxième terminal PowerShell :

    $env:PORT = "3000"
    $env:CIVITRACK_API_URL = "http://127.0.0.1:8080"
    bun install
    bun run dev

Ouvrir ensuite http://localhost:3000.

Avec npm, les commandes équivalentes sont npm install puis npm run dev.

### 3. Démarrer l'application JavaFX

Dans un troisième terminal :

    mvn javafx:run

**Important :** l'application JavaFX ne démarre pas elle-même le serveur HTTP. Le backend Java doit rester lancé séparément sur le port configuré.

## Initialisation de la base de données

### Nouvelle base MySQL de développement

1. Créer ou sélectionner une base de développement vide.
2. Exécuter Database/01_CiviTrack_Schema_MySQL.sql une seule fois sur cette base vide.
3. Exécuter Database/02_CiviTrack_Dev_Seed_MySQL.sql pour créer les données fictives de test.

Le script de schéma n'est pas conçu pour être relancé sur une base existante contenant des tables à conserver. Faites une sauvegarde avant toute opération sur votre propre base.

Le script de seed est conçu pour être idempotent et non destructif : il ajoute les données de démonstration manquantes sans supprimer les enregistrements existants.

### Comptes de développement

Lorsque les données de seed sont présentes :

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Administrateur | admin@civitrack.tn | admin123 |
| Agent Voirie | agent.voirie@civitrack.tn | agent123 |
| Agent Police Municipale | agent.police@civitrack.tn | agent123 |
| Agent Trottoirs | agent.trottoirs@civitrack.tn | agent123 |
| Citoyen | citoyen@civitrack.tn | citoyen123 |

Suivi anonyme de test : référence CT-2026-0003, code ANON5TEST2CODE3VALID.

Ces identifiants sont réservés au développement local et ne doivent jamais être utilisés en production.

## Vérification

Depuis la racine du dépôt :

    mvn test
    mvn package
    bun run lint
    bun run build

Le workflow GitHub Actions CiviTrack CI exécute également les tests Java, la vérification TypeScript, le build React et la validation du seed MySQL sur une base MySQL 8.4 isolée.

## Stockage des pièces jointes

Les fichiers image sont stockés dans le répertoire privé configuré par CIVITRACK_STORAGE_DIR (par défaut ./private-storage). MySQL conserve leurs métadonnées et chemins, pas les octets binaires eux-mêmes. Le répertoire de stockage doit être conservé avec les sauvegardes de la base.
