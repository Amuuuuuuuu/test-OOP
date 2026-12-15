package tn.civitrack.session;

import java.util.Map;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Signalement;
import tn.civitrack.navigation.Navigator;
import tn.civitrack.navigation.Route;

public final class SessionContext {
    private static final SessionContext INSTANCE = new SessionContext();

    // In-memory only: never persisted to local files or preferences
    private volatile String token;
    private volatile Long userId;
    private volatile String role = "VISITOR";
    private volatile String displayName = "Visiteur";
    private volatile String email = "";
    private volatile Signalement selectedSignalement;
    private volatile Intervention selectedIntervention;
    private volatile Long selectedSignalementId;
    private volatile Long selectedInterventionId;
    private volatile String selectedReference;
    private volatile Map<String, Object> navigationParams = Map.of();
    private volatile Navigator navigator;
    private volatile Runnable onAuthChanged;

    private SessionContext() {}

    public static SessionContext getInstance() {
        return INSTANCE;
    }

    public synchronized void setNavigator(Navigator navigator) {
        this.navigator = navigator;
    }

    public Navigator getNavigator() {
        return navigator;
    }

    public synchronized void setOnAuthChanged(Runnable onAuthChanged) {
        this.onAuthChanged = onAuthChanged;
    }

    public void setAuthenticated(String token, Long userId, String role, String displayName) {
        setAuthenticated(token, userId, role, displayName, "");
    }

    public void setAuthenticated(String token, Long userId, String role, String displayName, String email) {
        Runnable listener;
        synchronized (this) {
            this.token = token;
            this.userId = userId;
            this.role = role != null ? role : "VISITOR";
            this.displayName = displayName != null ? displayName : "Utilisateur";
            this.email = email != null ? email : "";
            listener = this.onAuthChanged;
        }
        if (listener != null) {
            listener.run();
        }
    }

    public void clear() {
        Runnable listener;
        synchronized (this) {
            this.token = null;
            this.userId = null;
            this.role = "VISITOR";
            this.displayName = "Visiteur";
            this.email = "";
            this.selectedSignalement = null;
            this.selectedIntervention = null;
            this.selectedSignalementId = null;
            this.selectedInterventionId = null;
            this.selectedReference = null;
            this.navigationParams = Map.of();
            listener = this.onAuthChanged;
        }
        if (listener != null) {
            listener.run();
        }
    }

    public void navigateTo(Route route) {
        Navigator nav = this.navigator;
        if (nav != null) {
            nav.navigateTo(route);
        }
    }

    public Route defaultDashboardForRole() {
        return switch (role) {
            case "CITOYEN" -> Route.CITIZEN_DASHBOARD;
            case "AGENT" -> Route.AGENT_DASHBOARD;
            case "ADMINISTRATEUR" -> Route.ADMIN_DASHBOARD;
            default -> Route.PUBLIC_MAP;
        };
    }

    public String getToken() { return token; }
    public Long getUserId() { return userId; }
    public String getRole() { return role; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) {
        Runnable listener;
        synchronized (this) {
            if (displayName != null && !displayName.isBlank()) {
                this.displayName = displayName.trim();
            }
            listener = this.onAuthChanged;
        }
        if (listener != null) {
            listener.run();
        }
    }
    public String getEmail() { return email; }
    public boolean isAuthenticated() { return token != null && !token.isBlank(); }

    public Signalement getSelectedSignalement() { return selectedSignalement; }
    public void setSelectedSignalement(Signalement selectedSignalement) {
        this.selectedSignalement = selectedSignalement;
        if (selectedSignalement != null) {
            this.selectedSignalementId = selectedSignalement.getId();
            this.selectedReference = selectedSignalement.getReference();
        }
    }

    public Intervention getSelectedIntervention() { return selectedIntervention; }
    public void setSelectedIntervention(Intervention selectedIntervention) {
        this.selectedIntervention = selectedIntervention;
        if (selectedIntervention != null) {
            this.selectedInterventionId = selectedIntervention.getId();
        }
    }

    public Long getSelectedSignalementId() { return selectedSignalementId; }
    public void setSelectedSignalementId(Long selectedSignalementId) { this.selectedSignalementId = selectedSignalementId; }

    public Long getSelectedInterventionId() { return selectedInterventionId; }
    public void setSelectedInterventionId(Long selectedInterventionId) { this.selectedInterventionId = selectedInterventionId; }

    public String getSelectedReference() { return selectedReference; }
    public void setSelectedReference(String selectedReference) { this.selectedReference = selectedReference; }

    public Map<String, Object> getNavigationParams() { return navigationParams; }
    public void setNavigationParams(Map<String, Object> navigationParams) {
        this.navigationParams = navigationParams != null ? Map.copyOf(navigationParams) : Map.of();
    }
}
