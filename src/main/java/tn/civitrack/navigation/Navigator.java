package tn.civitrack.navigation;

import java.util.function.Consumer;
import tn.civitrack.session.SessionContext;

public class Navigator {
    private Route currentRoute = Route.PUBLIC_MAP;
    private Consumer<Route> routeHandler;

    public void setRouteHandler(Consumer<Route> routeHandler) {
        this.routeHandler = routeHandler;
    }

    public Route getCurrentRoute() {
        return currentRoute;
    }

    public void navigateTo(Route route) {
        String role = SessionContext.getInstance().getRole();
        if (!route.isAllowedForRole(role)) {
            throw new SecurityException("Accès refusé à " + route.getTitle() + " pour le rôle " + role);
        }
        this.currentRoute = route;
        if (routeHandler != null) {
            routeHandler.accept(route);
        }
    }
}
