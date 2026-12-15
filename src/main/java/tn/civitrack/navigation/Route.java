package tn.civitrack.navigation;

import java.util.Set;

public enum Route {
    // Public (6)
    LOGIN("Connexion", "/fxml/publicspace/LoginView.fxml", Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")),
    REGISTER("Inscription Citoyen", "/fxml/publicspace/RegisterView.fxml", Set.of("VISITOR")),
    PUBLIC_MAP("Carte publique", "/fxml/publicspace/PublicMapView.fxml", Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")),
    PUBLIC_REPORT_DETAIL("Détails publics", "/fxml/publicspace/PublicReportDetailView.fxml", Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")),
    ANONYMOUS_TRACK("Suivi anonyme", "/fxml/publicspace/AnonymousTrackView.fxml", Set.of("VISITOR", "CITOYEN")),
    CREATE_REPORT_WIZARD("Nouveau signalement", "/fxml/publicspace/CreateReportWizardView.fxml", Set.of("VISITOR", "CITOYEN")),

    // Citizen (5)
    CITIZEN_DASHBOARD("Tableau de bord Citoyen", "/fxml/citizen/CitizenDashboardView.fxml", Set.of("CITOYEN")),
    MY_REPORTS("Mes signalements", "/fxml/citizen/MyReportsView.fxml", Set.of("CITOYEN")),
    CITIZEN_REPORT_DETAIL("Détail signalement", "/fxml/citizen/CitizenReportDetailView.fxml", Set.of("CITOYEN")),
    NOTIFICATIONS("Centre de notifications", "/fxml/shared/NotificationsView.fxml", Set.of("CITOYEN", "AGENT", "ADMINISTRATEUR")),
    PROFILE("Mon profil", "/fxml/shared/ProfileView.fxml", Set.of("CITOYEN", "AGENT", "ADMINISTRATEUR")),

    // Agent (5)
    AGENT_DASHBOARD("Tableau de bord Agent", "/fxml/agent/AgentDashboardView.fxml", Set.of("AGENT")),
    SERVICE_REPORTS("Signalements du service", "/fxml/agent/ServiceReportsView.fxml", Set.of("AGENT")),
    INTERVENTIONS("Interventions", "/fxml/agent/InterventionsView.fxml", Set.of("AGENT")),
    INTERVENTION_DETAIL("Détail intervention", "/fxml/agent/InterventionDetailView.fxml", Set.of("AGENT")),
    SERVICE_STATS("Statistiques du service", "/fxml/agent/ServiceStatsView.fxml", Set.of("AGENT")),

    // Admin (8)
    ADMIN_DASHBOARD("Tableau de bord Admin", "/fxml/admin/AdminDashboardView.fxml", Set.of("ADMINISTRATEUR")),
    ALL_REPORTS("Tous les signalements", "/fxml/admin/AllReportsView.fxml", Set.of("ADMINISTRATEUR")),
    ASSIGNMENTS("Affectations", "/fxml/admin/AssignmentsView.fxml", Set.of("ADMINISTRATEUR")),
    CONTESTATIONS("Contestations", "/fxml/admin/ContestationsView.fxml", Set.of("ADMINISTRATEUR")),
    SERVICES_MGMT("Gestion des services", "/fxml/admin/ServicesManagementView.fxml", Set.of("ADMINISTRATEUR")),
    AGENTS_MGMT("Gestion des agents", "/fxml/admin/AgentsManagementView.fxml", Set.of("ADMINISTRATEUR")),
    ZONES_MGMT("Zones géographiques", "/fxml/admin/ZonesManagementView.fxml", Set.of("ADMINISTRATEUR")),
    GLOBAL_STATS("Statistiques globales", "/fxml/admin/GlobalStatsView.fxml", Set.of("ADMINISTRATEUR"));

    private final String title;
    private final String fxmlPath;
    private final Set<String> allowedRoles;

    Route(String title, String fxmlPath, Set<String> allowedRoles) {
        this.title = title;
        this.fxmlPath = fxmlPath;
        this.allowedRoles = allowedRoles;
    }

    public String getTitle() { return title; }
    public String getFxmlPath() { return fxmlPath; }
    public boolean isAllowedForRole(String role) {
        return role != null && allowedRoles.contains(role);
    }
}
