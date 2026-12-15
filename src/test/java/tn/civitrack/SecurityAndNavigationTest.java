package tn.civitrack;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tn.civitrack.navigation.Navigator;
import tn.civitrack.navigation.Route;
import tn.civitrack.service.SecurityUtil;
import tn.civitrack.session.SessionContext;

import static org.junit.jupiter.api.Assertions.*;

class SecurityAndNavigationTest {
    @AfterEach
    void cleanupSession() {
        SessionContext.getInstance().clear();
    }

    @Test
    void pbkdf2AndTrackingCodeVerification() {
        String hash = SecurityUtil.hashPassword("MotDePasse!2026");
        assertTrue(SecurityUtil.verifyPassword("MotDePasse!2026", hash));
        assertFalse(SecurityUtil.verifyPassword("MauvaisMotDePasse", hash));

        String rawCode = "ab cd-2345 EFGH";
        String normalized = SecurityUtil.normalizeTrackingCode(rawCode);
        assertEquals("ABCD2345EFGH", normalized);

        String sha = SecurityUtil.sha256TrackingCode(rawCode);
        assertEquals(64, sha.length());
        assertTrue(SecurityUtil.verifyTrackingCodeConstantTime("abcd2345efgh", sha));
        assertFalse(SecurityUtil.verifyTrackingCodeConstantTime("WRONG2345", sha));
    }

    @Test
    void navigatorEnforcesRoleGuards() {
        Navigator nav = new Navigator();
        SessionContext.getInstance().clear();
        assertThrows(SecurityException.class, () -> nav.navigateTo(Route.ADMIN_DASHBOARD));
        assertThrows(SecurityException.class, () -> nav.navigateTo(Route.AGENT_DASHBOARD));
        assertDoesNotThrow(() -> nav.navigateTo(Route.PUBLIC_MAP));

        SessionContext.getInstance().setAuthenticated("tok", 10L, "CITOYEN", "Amira");
        assertDoesNotThrow(() -> nav.navigateTo(Route.CITIZEN_DASHBOARD));
        assertThrows(SecurityException.class, () -> nav.navigateTo(Route.ADMIN_DASHBOARD));

        SessionContext.getInstance().setAuthenticated("tok2", 20L, "ADMINISTRATEUR", "Admin");
        assertDoesNotThrow(() -> nav.navigateTo(Route.ADMIN_DASHBOARD));
    }
}
