# CiviTrack — Guide Java / JavaFX / Maven

## Architecture
`JavaFX Client (tn.civitrack.presentation + client) -> Backend HTTP API (tn.civitrack.backend) -> Services (tn.civitrack.service) -> DAO JDBC (tn.civitrack.dao) -> MySQL 8.4`

## Prérequis
- JDK 27
- Apache Maven 3.9+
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
