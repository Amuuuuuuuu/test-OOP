package tn.civitrack.navigation;

import java.util.Set;

public enum Route {
    // Public (6)
    LOGIN(
        "Connexion",
        "/fxml/publicspace/LoginView.fxml",
        "/web/pages/public/civitrack_connexion.html",
        "/login",
        "lock",
        Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")
    ),
    REGISTER(
        "Inscription Citoyen",
        "/fxml/publicspace/RegisterView.fxml",
        "/web/pages/public/civitrack_inscription.html",
        "/register",
        "person_add",
        Set.of("VISITOR")
    ),
    PUBLIC_MAP(
        "Carte publique",
        "/fxml/publicspace/PublicMapView.fxml",
        "/web/pages/public/civitrack_carte_publique.html",
        "/public/map",
        "map",
        Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")
    ),
    PUBLIC_REPORT_DETAIL(
        "Détails publics",
        "/fxml/publicspace/PublicReportDetailView.fxml",
        "/web/pages/public/civitrack_d_tails_du_signalement_public.html",
        "/public/reports/detail",
        "description",
        Set.of("VISITOR", "CITOYEN", "AGENT", "ADMINISTRATEUR")
    ),
    ANONYMOUS_TRACK(
        "Suivi anonyme",
        "/fxml/publicspace/AnonymousTrackView.fxml",
        "/web/pages/public/civitrack_suivi_anonyme.html",
        "/public/track",
        "search",
        Set.of("VISITOR", "CITOYEN")
    ),
    CREATE_REPORT_WIZARD(
        "Nouveau signalement",
        "/fxml/publicspace/CreateReportWizardView.fxml",
        "/web/pages/public/civitrack_cr_er_un_signalement.html",
        "/reports/new",
        "add_circle",
        Set.of("VISITOR", "CITOYEN")
    ),

    // Citizen + Shared (5)
    CITIZEN_DASHBOARD(
        "Tableau de bord Citoyen",
        "/fxml/citizen/CitizenDashboardView.fxml",
        "/web/pages/citizen/civitrack_tableau_de_bord_citoyen.html",
        "/citizen/dashboard",
        "dashboard",
        Set.of("CITOYEN")
    ),
    MY_REPORTS(
        "Mes signalements",
        "/fxml/citizen/MyReportsView.fxml",
        "/web/pages/citizen/civitrack_mes_signalements.html",
        "/citizen/reports",
        "assignment",
        Set.of("CITOYEN")
    ),
    CITIZEN_REPORT_DETAIL(
        "Détail signalement",
        "/fxml/citizen/CitizenReportDetailView.fxml",
        "/web/pages/citizen/civitrack_d_tails_du_signalement_citoyen.html",
        "/citizen/reports/detail",
        "fact_check",
        Set.of("CITOYEN")
    ),
    NOTIFICATIONS(
        "Centre de notifications",
        "/fxml/shared/NotificationsView.fxml",
        "/web/pages/shared/civitrack_centre_de_notifications.html",
        "/notifications",
        "notifications",
        Set.of("CITOYEN", "AGENT", "ADMINISTRATEUR")
    ),
    PROFILE(
        "Mon profil",
        "/fxml/shared/ProfileView.fxml",
        "/web/pages/shared/civitrack_mon_profil.html",
        "/profile",
        "person",
        Set.of("CITOYEN", "AGENT", "ADMINISTRATEUR")
    ),

    // Agent (5)
    AGENT_DASHBOARD(
        "Tableau de bord Agent",
        "/fxml/agent/AgentDashboardView.fxml",
        "/web/pages/agent/civitrack_tableau_de_bord_agent.html",
        "/agent/dashboard",
        "dashboard",
        Set.of("AGENT")
    ),
    SERVICE_REPORTS(
        "Signalements du service",
        "/fxml/agent/ServiceReportsView.fxml",
        "/web/pages/agent/civitrack_signalements_du_service_agent.html",
        "/agent/reports",
        "inbox",
        Set.of("AGENT")
    ),
    INTERVENTIONS(
        "Interventions",
        "/fxml/agent/InterventionsView.fxml",
        "/web/pages/agent/civitrack_interventions_agent.html",
        "/agent/interventions",
        "engineering",
        Set.of("AGENT")
    ),
    INTERVENTION_DETAIL(
        "Détail intervention",
        "/fxml/agent/InterventionDetailView.fxml",
        "/web/pages/agent/civitrack_d_tails_de_l_intervention_agent.html",
        "/agent/interventions/detail",
        "engineering",
        Set.of("AGENT")
    ),
    SERVICE_STATS(
        "Statistiques du service",
        "/fxml/agent/ServiceStatsView.fxml",
        "/web/pages/agent/civitrack_statistiques_du_service_agent.html",
        "/agent/statistics",
        "bar_chart",
        Set.of("AGENT")
    ),

    // Admin (8)
    ADMIN_DASHBOARD(
        "Tableau de bord Admin",
        "/fxml/admin/AdminDashboardView.fxml",
        "/web/pages/admin/civitrack_tableau_de_bord_administrateur_d1.html",
        "/admin/dashboard",
        "dashboard",
        Set.of("ADMINISTRATEUR")
    ),
    ALL_REPORTS(
        "Tous les signalements",
        "/fxml/admin/AllReportsView.fxml",
        "/web/pages/admin/civitrack_tous_les_signalements_d2.html",
        "/admin/reports",
        "list_alt",
        Set.of("ADMINISTRATEUR")
    ),
    ASSIGNMENTS(
        "Affectations",
        "/fxml/admin/AssignmentsView.fxml",
        "/web/pages/admin/civitrack_affectations_d4.html",
        "/admin/assignments",
        "assignment_ind",
        Set.of("ADMINISTRATEUR")
    ),
    CONTESTATIONS(
        "Contestations",
        "/fxml/admin/ContestationsView.fxml",
        "/web/pages/admin/civitrack_contestations_d5.html",
        "/admin/contestations",
        "gavel",
        Set.of("ADMINISTRATEUR")
    ),
    SERVICES_MGMT(
        "Gestion des services",
        "/fxml/admin/ServicesManagementView.fxml",
        "/web/pages/admin/civitrack_services_d6.html",
        "/admin/services",
        "settings",
        Set.of("ADMINISTRATEUR")
    ),
    AGENTS_MGMT(
        "Gestion des agents",
        "/fxml/admin/AgentsManagementView.fxml",
        "/web/pages/admin/civitrack_agents_d7.html",
        "/admin/agents",
        "badge",
        Set.of("ADMINISTRATEUR")
    ),
    ZONES_MGMT(
        "Zones géographiques",
        "/fxml/admin/ZonesManagementView.fxml",
        "/web/pages/admin/geographic_zones_management_d8.html",
        "/admin/zones",
        "location_on",
        Set.of("ADMINISTRATEUR")
    ),
    GLOBAL_STATS(
        "Statistiques globales",
        "/fxml/admin/GlobalStatsView.fxml",
        "/web/pages/admin/global_statistics_d9.html",
        "/admin/statistics",
        "analytics",
        Set.of("ADMINISTRATEUR")
    );

    private final String title;
    private final String fxmlPath;
    private final String webResourcePath;
    private final String routePath;
    private final String materialIcon;
    private final Set<String> allowedRoles;

    Route(
        String title,
        String fxmlPath,
        String webResourcePath,
        String routePath,
        String materialIcon,
        Set<String> allowedRoles
    ) {
        this.title = title;
        this.fxmlPath = fxmlPath;
        this.webResourcePath = webResourcePath;
        this.routePath = routePath;
        this.materialIcon = materialIcon;
        this.allowedRoles = allowedRoles;
    }

    public String getTitle() { return title; }
    public String getFxmlPath() { return fxmlPath; }
    public String getWebResourcePath() { return webResourcePath; }
    public String getRoutePath() { return routePath; }
    public String getMaterialIcon() { return materialIcon; }
    public String getIconName() { return materialIcon; }
    public boolean isAllowedForRole(String role) {
        return role != null && allowedRoles.contains(role);
    }
}
