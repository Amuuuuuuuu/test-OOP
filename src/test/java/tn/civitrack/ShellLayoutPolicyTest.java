package tn.civitrack;

import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tn.civitrack.navigation.Route;
import tn.civitrack.navigation.ShellLayoutPolicy;
import tn.civitrack.navigation.ShellLayoutPolicy.ShellLayoutMode;
import tn.civitrack.session.SessionContext;

import static org.junit.jupiter.api.Assertions.*;

class ShellLayoutPolicyTest {
    @AfterEach
    void cleanupSession() {
        SessionContext.getInstance().clear();
    }

    @Test
    void unauthenticatedVisitorUsesPublicLayoutAcrossAllPublicPages() {
        List<Route> publicRoutes = List.of(
            Route.PUBLIC_MAP,
            Route.LOGIN,
            Route.REGISTER,
            Route.PUBLIC_REPORT_DETAIL,
            Route.ANONYMOUS_TRACK,
            Route.CREATE_REPORT_WIZARD
        );
        for (Route route : publicRoutes) {
            ShellLayoutMode mode = ShellLayoutPolicy.resolveLayoutMode(false, "VISITOR", route);
            assertEquals(ShellLayoutMode.PUBLIC, mode, route.name());
            assertEquals("civitrack-layout-public", ShellLayoutPolicy.bodyLayoutClass(mode));
        }
        assertTrue(ShellLayoutPolicy.sidebarRoutesForRole(false, "VISITOR").isEmpty());
        assertFalse(ShellLayoutPolicy.isQuickReportVisible(false, "VISITOR"));
    }

    @Test
    void authenticatedRolesUseAuthenticatedLayoutAndStrictRoleSidebarIsolation() {
        assertEquals(
            ShellLayoutMode.AUTHENTICATED,
            ShellLayoutPolicy.resolveLayoutMode(true, "CITOYEN", Route.CITIZEN_DASHBOARD)
        );
        assertEquals(
            ShellLayoutMode.AUTHENTICATED,
            ShellLayoutPolicy.resolveLayoutMode(true, "AGENT", Route.AGENT_DASHBOARD)
        );
        assertEquals(
            ShellLayoutMode.AUTHENTICATED,
            ShellLayoutPolicy.resolveLayoutMode(true, "ADMINISTRATEUR", Route.ADMIN_DASHBOARD)
        );

        List<Route> citizenRoutes = ShellLayoutPolicy.sidebarRoutesForRole(true, "CITOYEN");
        assertTrue(citizenRoutes.contains(Route.CITIZEN_DASHBOARD));
        assertTrue(citizenRoutes.contains(Route.MY_REPORTS));
        assertTrue(citizenRoutes.contains(Route.PUBLIC_MAP));
        assertFalse(citizenRoutes.contains(Route.AGENT_DASHBOARD));
        assertFalse(citizenRoutes.contains(Route.ADMIN_DASHBOARD));
        assertFalse(citizenRoutes.contains(Route.LOGIN));
        assertFalse(citizenRoutes.contains(Route.REGISTER));
        assertTrue(ShellLayoutPolicy.isQuickReportVisible(true, "CITOYEN"));

        List<Route> agentRoutes = ShellLayoutPolicy.sidebarRoutesForRole(true, "AGENT");
        assertTrue(agentRoutes.contains(Route.AGENT_DASHBOARD));
        assertTrue(agentRoutes.contains(Route.SERVICE_REPORTS));
        assertTrue(agentRoutes.contains(Route.INTERVENTIONS));
        assertTrue(agentRoutes.contains(Route.SERVICE_STATS));
        assertFalse(agentRoutes.contains(Route.CITIZEN_DASHBOARD));
        assertFalse(agentRoutes.contains(Route.ADMIN_DASHBOARD));
        assertFalse(agentRoutes.contains(Route.PUBLIC_MAP));
        assertFalse(ShellLayoutPolicy.isQuickReportVisible(true, "AGENT"));

        List<Route> adminRoutes = ShellLayoutPolicy.sidebarRoutesForRole(true, "ADMINISTRATEUR");
        assertTrue(adminRoutes.contains(Route.ADMIN_DASHBOARD));
        assertTrue(adminRoutes.contains(Route.ALL_REPORTS));
        assertTrue(adminRoutes.contains(Route.ASSIGNMENTS));
        assertTrue(adminRoutes.contains(Route.CONTESTATIONS));
        assertTrue(adminRoutes.contains(Route.SERVICES_MGMT));
        assertTrue(adminRoutes.contains(Route.AGENTS_MGMT));
        assertTrue(adminRoutes.contains(Route.ZONES_MGMT));
        assertTrue(adminRoutes.contains(Route.GLOBAL_STATS));
        assertFalse(adminRoutes.contains(Route.CITIZEN_DASHBOARD));
        assertFalse(adminRoutes.contains(Route.AGENT_DASHBOARD));
        assertFalse(adminRoutes.contains(Route.PUBLIC_MAP));
        assertFalse(ShellLayoutPolicy.isQuickReportVisible(true, "ADMINISTRATEUR"));
    }

    @Test
    void publicMapAdaptsToVisitorVsAuthenticatedCitizenAndLogoutRevertsToPublic() {
        SessionContext ctx = SessionContext.getInstance();
        ctx.clear();

        // Scenario 7: Visitor opens Public Map -> Public Layout
        assertEquals(
            ShellLayoutMode.PUBLIC,
            ShellLayoutPolicy.resolveLayoutMode(ctx.isAuthenticated(), ctx.getRole(), Route.PUBLIC_MAP)
        );

        // Scenario 8: Authenticated Citizen opens Public Map -> Authenticated Layout
        ctx.setAuthenticated("tok-cit", 7L, "CITOYEN", "Amira Ben Salah");
        assertEquals(
            ShellLayoutMode.AUTHENTICATED,
            ShellLayoutPolicy.resolveLayoutMode(ctx.isAuthenticated(), ctx.getRole(), Route.PUBLIC_MAP)
        );
        assertEquals(
            "civitrack-layout-authenticated",
            ShellLayoutPolicy.bodyLayoutClass(
                ShellLayoutPolicy.resolveLayoutMode(ctx.isAuthenticated(), ctx.getRole(), Route.PUBLIC_MAP)
            )
        );

        // Scenario 9: Logout returns immediately to Public Layout
        ctx.clear();
        assertEquals(
            ShellLayoutMode.PUBLIC,
            ShellLayoutPolicy.resolveLayoutMode(ctx.isAuthenticated(), ctx.getRole(), Route.PUBLIC_MAP)
        );
        assertTrue(ShellLayoutPolicy.sidebarRoutesForRole(ctx.isAuthenticated(), ctx.getRole()).isEmpty());
    }

    @Test
    void loginAndRegisterAlwaysStayInPublicLayout() {
        assertEquals(ShellLayoutMode.PUBLIC, ShellLayoutPolicy.resolveLayoutMode(true, "CITOYEN", Route.LOGIN));
        assertEquals(ShellLayoutMode.PUBLIC, ShellLayoutPolicy.resolveLayoutMode(true, "CITOYEN", Route.REGISTER));
    }
}
