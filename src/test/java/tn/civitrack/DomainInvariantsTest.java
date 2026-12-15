package tn.civitrack;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.StatutContestation;
import tn.civitrack.model.enums.StatutIntervention;
import tn.civitrack.model.enums.TypeZone;

import static org.junit.jupiter.api.Assertions.*;

class DomainInvariantsTest {
    @Test
    void interventionRequiresWorkDescriptionBeforeCompletion() {
        Intervention i = new Intervention();
        i.setDureeEstimee(60);
        i.demarrerIntervention();
        assertEquals(StatutIntervention.EN_COURS, i.getStatut());

        assertThrows(IllegalStateException.class, i::terminerIntervention);
        i.enregistrerTravaux("Rebouchage enrobé à chaud", "RAS");
        i.terminerIntervention();
        assertEquals(StatutIntervention.TERMINEE, i.getStatut());
        assertNotNull(i.getDateFin());
    }

    @Test
    void interventionRescheduleAndCancellationRules() {
        Intervention i = new Intervention();
        i.setDureeEstimee(45);
        LocalDateTime tomorrow = LocalDateTime.now().plusDays(1);
        i.reporterIntervention(tomorrow, "Pluie forte");
        assertEquals(StatutIntervention.REPORTEE, i.getStatut());

        i.demarrerIntervention();
        assertThrows(IllegalStateException.class, () -> i.annulerIntervention("Panne camion"));
        i.enregistrerTravaux("Sécurisation périmètre", null);
        i.annulerIntervention("Panne camion");
        assertEquals(StatutIntervention.ANNULEE, i.getStatut());
    }

    @Test
    void contestationRequiresJustificationAndSingleDecision() {
        Contestation c = new Contestation();
        c.setIdSignalement(1L);
        c.setIdCitoyen(2L);
        c.setMotif("Problème toujours présent");
        assertTrue(c.estEnAttente());

        assertThrows(IllegalArgumentException.class, () -> c.accepter("   ", 99L));
        c.accepter("Réouverture validée après contrôle", 99L);
        assertEquals(StatutContestation.ACCEPTEE, c.getStatutContestation());
        assertTrue(c.estTraitee());
        assertThrows(IllegalStateException.class, () -> c.rejeter("Trop tard", 99L));
    }

    @Test
    void zoneGeographiqueRejectsSelfParentAndCycles() {
        ZoneGeographique gov = new ZoneGeographique();
        gov.setId(1L);
        gov.setNom("Tunis");
        gov.setTypeZone(TypeZone.GOUVERNORAT);

        ZoneGeographique mun = new ZoneGeographique();
        mun.setId(2L);
        mun.setNom("Bab Bhar");
        mun.setTypeZone(TypeZone.MUNICIPALITE);
        mun.setZoneParent(gov);

        assertThrows(IllegalArgumentException.class, () -> gov.setZoneParent(gov));
        assertThrows(IllegalArgumentException.class, () -> gov.setZoneParent(mun));
        assertTrue(mun.estSousZoneDe(gov));
    }

    @Test
    void agentMustBelongToService() {
        Agent a = new Agent();
        assertThrows(IllegalArgumentException.class, () -> a.setIdService(null));
        a.setIdService(3L);
        assertEquals(3L, a.getIdService());
    }

    @Test
    void signalementEnforcesSelfDuplicateAndAnonymousHashRule() {
        Signalement s = new Signalement();
        s.setId(42L);
        assertThrows(IllegalArgumentException.class, () -> s.setIdSignalementOriginal(42L));

        s.setCreeAnonymement(false);
        assertThrows(IllegalStateException.class, () -> s.setCodeSuiviHash("abc"));

        s.setCreeAnonymement(true);
        s.setCodeSuiviHash("abc");
        assertEquals("abc", s.getCodeSuiviHash());
    }
}
