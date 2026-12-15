# CiviTrack — Guide Java / JavaFX / Maven (Architecture Hybride)

## Architecture
`Shell JavaFX natif (AppShell.fxml + AppShellController) -> StitchWebViewHost (WebView) + CiviTrackBridge (window.civitrackHost) -> CiviTrackApiClient -> CiviTrackHttpServer (tn.civitrack.backend) -> Services (tn.civitrack.service) -> DAO JDBC (tn.civitrack.dao) -> MySQL 8.4`

- **Source de vérité visuelle** : Les écrans originaux Google Stitch (`Interface/`) sont packagés dans `src/main/resources/web/pages/**` avec polices locales (`src/main/resources/fonts/`), Tailwind compilé localement (`src/main/resources/web/css/stitch-tailwind.css`), pont JS (`src/main/resources/web/js/civitrack-bridge-client.js`) et connecteur de données en direct (`src/main/resources/web/js/civitrack-live-connector.js`).
- **Sécurité du pont JS-Java** : `CiviTrackBridge` valide chaque action et ne transmet jamais de jeton Bearer, de hachage mot de passe/code de suivi, ni d'accès JDBC direct côté JavaScript.

## Prérequis
- JDK 27
- Apache Maven 3.9+
- OpenJFX 26.0.2 + `org.openjfx:jdk-jsobject` (requis par `javafx.web` sur JDK 27)
- MySQL 8.4 (schéma `Database/01_CiviTrack_Schema_MySQL.sql`)

## Variables d'environnement Backend
Ne jamais stocker de secrets dans le code ou `application.properties` :
```bash
export CIVITRACK_DB_URL="jdbc:mysql://localhost:3306/civitrack?useSSL=true&serverTimezone=UTC"
export CIVITRACK_DB_USER="civitrack_app"
export CIVITRACK_DB_PASSWORD="change_me"
export CIVITRACK_HTTP_PORT="8080"
export CIVITRACK_STORAGE_DIR="./private-storage"
```

## Commandes Maven
- Compiler et lancer les tests unitaires :
  ```bash
  mvn clean test
  ```
- Démarrer le Backend HTTP :
  ```bash
  mvn exec:java
  ```
- Démarrer l'application JavaFX :
  ```bash
  mvn javafx:run
  ```

### Note JDK 27 + Windows (chemins avec espaces)
`pom.xml` configure `javafx-maven-plugin` avec `--upgrade-module-path` pointant directement vers `${settings.localRepository}/org/openjfx/jdk-jsobject/${javafx.version}/jdk-jsobject-${javafx.version}-${javafx.platform}.jar`, ce qui résout `Module jdk.jsobject not found, required by javafx.web` tout en évitant les erreurs de ligne de commande liées aux espaces dans le dossier projet (par exemple `Test Project`).
