# CiviTrack — Plateforme de signalement et suivi de voirie

Application multi-interfaces reposant sur un backend Java (`CiviTrackHttpServer`), une base MySQL 8.4 (avec bascule locale H2 embarquée en développement), une application JavaFX hybride et une interface React/Vite servie derrière un proxy Express (`server.ts`).

## Architecture

- **Backend HTTP Java (autoritaire)** : `tn.civitrack.backend.CiviTrackBackendMain` écoute par défaut sur `http://127.0.0.1:8080` (`CIVITRACK_HTTP_PORT`).
- **Base de données** :
  - Schéma & jeu d'essai MySQL 8.4 : `Database/01_CiviTrack_Schema_MySQL.sql` et `Database/02_CiviTrack_Dev_Seed_MySQL.sql`.
  - Bascule locale H2 + amorçage idempotent : `H2DatabaseInitializer` et `DevelopmentSeeder` (`CIVITRACK_SEED=development`).
- **Pages runtime Web (JavaFX / WebView)** : `src/main/resources/web/pages/` connectées via `src/main/resources/web/js/civitrack-bridge-client.js` et `src/main/resources/web/js/civitrack-live-connector.js`.
- **Frontend React SPA + Proxy Express** : `server.ts` sert l'application React sur le port `3000` (`PORT`) et redirige l'ensemble des appels `/api/*` vers `CIVITRACK_API_URL` (`http://127.0.0.1:8080` par défaut).

## Démarrage en développement

1. **Démarrer le backend HTTP Java** (avec Java 21 + Maven) :
   ```bash
   CIVITRACK_SEED=development mvn exec:java -Dexec.mainClass="tn.civitrack.backend.CiviTrackBackendMain"
   ```
   *(Ou lancer l'application JavaFX complète `tn.civitrack.CiviTrackApplication`, qui démarre le serveur HTTP embarqué.)*

2. **Démarrer le frontend React + proxy Express** :
   ```bash
   npm install
   npm run dev
   ```
   Ouvrir `http://localhost:3000`.

## Configuration (.env.example)

Copier `.env.example` vers `.env` (jamais suivi par Git) si besoin :
- `PORT=3000`
- `CIVITRACK_API_URL=http://127.0.0.1:8080`
- `CIVITRACK_HTTP_PORT=8080`
- `CIVITRACK_STORAGE_DIR=./private-storage`
- `CIVITRACK_SEED=development`

### Brevo SMTP (notifications e-mail transactionnelles)
Les e-mails transactionnels sont envoyés uniquement par le backend Java via STARTTLS sur le port `587`, après validation des transactions métier et dans le respect des préférences `notifications_email` de chaque utilisateur :
- `BREVO_SMTP_HOST=smtp-relay.brevo.com`
- `BREVO_SMTP_PORT=587`
- `BREVO_SMTP_LOGIN=` *(identifiant SMTP Brevo)*
- `BREVO_SMTP_KEY=` *(clé SMTP Brevo, jamais journalisée ni exposée côté frontend)*
- `BREVO_SENDER_EMAIL=` *(adresse d'expéditeur validée dans Brevo)*
- `BREVO_SENDER_NAME=CiviTrack`

Si la configuration SMTP est absente, les notifications dans l'application continuent de fonctionner normalement sans bloquer les opérations métier.

### Geoapify (géocodage backend uniquement)
La clé `GEOAPIFY_API_KEY` est utilisée exclusivement côté backend Java (`/api/geo/autocomplete`, `/api/geo/geocode`, `/api/geo/reverse`) afin d'enrichir la saisie d'adresse et le géocodage inverse tout en conservant le rendu Leaflet/OpenStreetMap et la hiérarchie `ZoneGeographique` :
- `GEOAPIFY_API_KEY=`

Si la clé est absente ou si le service est indisponible / limité, le formulaire bascule proprement en saisie manuelle de l'adresse et des coordonnées.

## Comptes de développement (données d'amorçage)

Lorsque `DevelopmentSeeder` ou `02_CiviTrack_Dev_Seed_MySQL.sql` est chargé :
- **Administrateur central** : `admin@civitrack.tn` / `admin123`
- **Agent Voirie** : `agent.voirie@civitrack.tn` / `agent123`
- **Agent Police Municipale** : `agent.police@civitrack.tn` / `agent123`
- **Agent Trottoirs** : `agent.trottoirs@civitrack.tn` / `agent123`
- **Citoyen** : `citoyen@civitrack.tn` / `citoyen123`
- **Suivi anonyme d'exemple (seed)** : `CT-2026-0003` / `ANON5TEST2CODE3VALID`

## Vérification

- Tests & build Java : `mvn test`
- Vérification TypeScript & build React : `npm run lint && npm run build`
