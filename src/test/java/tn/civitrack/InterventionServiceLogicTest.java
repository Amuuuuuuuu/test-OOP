package tn.civitrack;

import java.util.List;
import org.junit.jupiter.api.Test;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.service.InterventionService;

import static org.junit.jupiter.api.Assertions.*;

class InterventionServiceLogicTest {
    @Test
    void completingAllInterventionsNeverAutoResolvesSignalement() {
        Intervention i1 = new Intervention();
        i1.setDureeEstimee(30);
        i1.demarrerIntervention();
        i1.enregistrerTravaux("Réparation effectuée", null);
        i1.terminerIntervention();

        StatutSignalement aggregated = InterventionService.calculerStatutAgrege(List.of(i1));
        assertNotEquals(StatutSignalement.RESOLU, aggregated);
        assertEquals(StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT, aggregated);
    }

    @Test
    void runningAndPlannedAggregationTakesExpectedPrecedence() {
        Intervention planned = new Intervention();
        planned.setDureeEstimee(30);

        Intervention running = new Intervention();
        running.setDureeEstimee(45);
        running.demarrerIntervention();

        assertEquals(
            StatutSignalement.INTERVENTION_PROGRAMMEE,
            InterventionService.calculerStatutAgrege(List.of(planned))
        );
        assertEquals(
            StatutSignalement.EN_COURS_INTERVENTION,
            InterventionService.calculerStatutAgrege(List.of(planned, running))
        );
    }
}
