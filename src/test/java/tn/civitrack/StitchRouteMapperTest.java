package tn.civitrack;

import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tn.civitrack.navigation.Route;
import tn.civitrack.presentation.hybrid.StitchRouteMapper;
import tn.civitrack.session.SessionContext;

import static org.junit.jupiter.api.Assertions.*;

class StitchRouteMapperTest {
    @AfterEach
    void cleanupSession() {
        SessionContext.getInstance().clear();
    }

    @Test
    void resolvesKnownStaticRoutesAndAliases() {
        assertNull(StitchRouteMapper.resolve(null, null));
        assertNull(StitchRouteMapper.resolve("   ", null));
        assertNull(StitchRouteMapper.resolve("/unknown/route", null));

        assertEquals(Route.LOGIN, StitchRouteMapper.resolve("#/login", null));
        assertEquals(Route.PUBLIC_MAP, StitchRouteMapper.resolve("/citizen/map", null));
        assertEquals(Route.ANONYMOUS_TRACK, StitchRouteMapper.resolve("/public/tracking", null));
        assertEquals(Route.CREATE_REPORT_WIZARD, StitchRouteMapper.resolve("/citizen/reports/new", null));
        assertEquals(Route.CONTESTATIONS, StitchRouteMapper.resolve("/admin/disputes", null));
        assertEquals(Route.PROFILE, StitchRouteMapper.resolve("/citizen/settings", null));
        assertEquals(Route.NOTIFICATIONS, StitchRouteMapper.resolve("/admin/notifications", null));
    }

    @Test
    void adminValidationAliasSetsValidationTabParam() {
        Route resolved = StitchRouteMapper.resolve("/admin/validation", null);
        assertEquals(Route.ALL_REPORTS, resolved);
        assertEquals("validation", SessionContext.getInstance().getNavigationParams().get("tab"));
    }

    @Test
    void extractsDynamicIdsAndReferencesIntoSessionContext() {
        Route publicRef = StitchRouteMapper.resolve("/public/reports/CT-2026-00125", null);
        assertEquals(Route.PUBLIC_REPORT_DETAIL, publicRef);
        assertEquals("CT-2026-00125", SessionContext.getInstance().getSelectedReference());

        Route citizenId = StitchRouteMapper.resolve("/citizen/reports/42", null);
        assertEquals(Route.CITIZEN_REPORT_DETAIL, citizenId);
        assertEquals(42L, SessionContext.getInstance().getSelectedSignalementId());

        Route interventionId = StitchRouteMapper.resolve("/agent/interventions/77", null);
        assertEquals(Route.INTERVENTION_DETAIL, interventionId);
        assertEquals(77L, SessionContext.getInstance().getSelectedInterventionId());
    }

    @Test
    void explicitParamsPopulateSelectionFields() {
        Route r = StitchRouteMapper.resolve("/public/reports/detail", Map.of(
            "idSignalement", 105L,
            "reference", "CT-2026-0105"
        ));
        assertEquals(Route.PUBLIC_REPORT_DETAIL, r);
        assertEquals(105L, SessionContext.getInstance().getSelectedSignalementId());
        assertEquals("CT-2026-0105", SessionContext.getInstance().getSelectedReference());
    }

    @Test
    void allRoutesDeclareValidWebResourcesAndRoleAccess() {
        for (Route r : Route.values()) {
            assertNotNull(r.getWebResourcePath());
            assertTrue(r.getWebResourcePath().startsWith("/web/pages/"), r.name());
            assertTrue(r.getWebResourcePath().endsWith(".html"), r.name());
            assertFalse(r.isAllowedForRole(null));
        }
        assertTrue(Route.AGENT_DASHBOARD.isAllowedForRole("AGENT"));
        assertFalse(Route.AGENT_DASHBOARD.isAllowedForRole("CITOYEN"));
        assertTrue(Route.CONTESTATIONS.isAllowedForRole("ADMINISTRATEUR"));
        assertFalse(Route.CONTESTATIONS.isAllowedForRole("VISITOR"));
    }
}
