package tn.civitrack;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import tn.civitrack.navigation.Route;
import tn.civitrack.presentation.components.IconManager;

import static org.junit.jupiter.api.Assertions.*;

class IconManagerTest {

    @Test
    void allBundledSvgIconsArePresentAndParseable() throws IOException {
        Path iconDir = Paths.get("src/main/resources/Icon");
        assertTrue(Files.isDirectory(iconDir), "Expected src/main/resources/Icon directory to exist");

        List<Path> svgFiles;
        try (Stream<Path> stream = Files.list(iconDir)) {
            svgFiles = stream
                .filter(p -> Files.isRegularFile(p) && p.getFileName().toString().endsWith(".svg"))
                .toList();
        }

        assertEquals(134, svgFiles.size(), "Expected all 134 official SVG icon files");

        for (Path svgFile : svgFiles) {
            String name = svgFile.getFileName().toString().replaceFirst("\\.svg$", "");
            assertTrue(IconManager.hasIcon(name), "Missing or unparseable SVG path for " + name);
            String d = IconManager.loadPathData(name);
            assertNotNull(d, name);
            assertFalse(d.isBlank(), name);
        }
    }

    @Test
    void allNavigationRoutesResolveToExistingSvgAssets() {
        for (Route route : Route.values()) {
            String iconName = route.getIconName();
            assertNotNull(iconName, route.name());
            assertFalse(iconName.isBlank(), route.name());
            assertTrue(
                IconManager.hasIcon(iconName),
                "Route " + route.name() + " icon '" + iconName + "' must exist in Icon/"
            );
        }
    }

    @Test
    void resolvesLegacyAliasesAndShellIcons() {
        assertEquals("lock", IconManager.resolveIconName("login"));
        assertEquals("engineering", IconManager.resolveIconName("build_circle"));
        assertEquals("engineering", IconManager.resolveIconName("construction"));
        assertEquals("settings", IconManager.resolveIconName("miscellaneous_services"));
        assertEquals("analytics", IconManager.resolveIconName("insights"));
        assertEquals("task_alt", IconManager.resolveIconName("thumb_up"));

        assertTrue(IconManager.hasIcon("menu"));
        assertTrue(IconManager.hasIcon("menu_open"));
        assertTrue(IconManager.hasIcon("chevron_right"));
        assertTrue(IconManager.hasIcon("notifications"));
        assertTrue(IconManager.hasIcon("notifications_active"));
        assertTrue(IconManager.hasIcon("error_outline"));
        assertTrue(IconManager.hasIcon("refresh"));
        assertTrue(IconManager.hasIcon("warning"));
        assertTrue(IconManager.hasIcon("logout"));
    }

    @Test
    void loadPathMapReturnsRequestedValidIconsAndSkipsUnknown() {
        assertFalse(IconManager.hasIcon("non_existent_icon_xyz"));
        assertNull(IconManager.loadPathData("non_existent_icon_xyz"));

        Map<String, String> map = IconManager.loadPathMap(List.of(
            "map",
            "dashboard",
            "construction",
            "non_existent_icon_xyz"
        ));
        assertEquals(3, map.size());
        assertTrue(map.containsKey("map"));
        assertTrue(map.containsKey("dashboard"));
        assertTrue(map.containsKey("construction"));
        assertFalse(map.containsKey("non_existent_icon_xyz"));
    }
}
