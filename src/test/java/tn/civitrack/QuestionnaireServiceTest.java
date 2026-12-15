package tn.civitrack;

import java.util.List;
import org.junit.jupiter.api.Test;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.service.QuestionnaireService;

import static org.junit.jupiter.api.Assertions.*;

class QuestionnaireServiceTest {
    private final QuestionnaireService service = new QuestionnaireService();

    @Test
    void validatesMissingAndInvalidAnswers() {
        var def = service.chargerDefinitionActive();
        assertFalse(service.validerReponses(List.of(), def).isEmpty());

        List<ReponseQuestionnaire> partial = List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "VALEUR_INCONNUE")
        );
        List<String> errors = service.validerReponses(partial, def);
        assertTrue(errors.size() >= 3);
        assertThrows(IllegalArgumentException.class, () -> service.calculerPrioriteSuggeree(partial, def));
    }

    @Test
    void computesSuggestedPriorityThresholds() {
        var def = service.chargerDefinitionActive();

        List<ReponseQuestionnaire> low = List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "AUCUN_IMPACT_MAJEUR"),
            new ReponseQuestionnaire("Q_DANGER_IMMEDIAT", "NON"),
            new ReponseQuestionnaire("Q_PROXIMITE_ETABLISSEMENT", "NON"),
            new ReponseQuestionnaire("Q_ETENDUE", "PONCTUELLE")
        );
        assertEquals(Priorite.FAIBLE, service.calculerPrioriteSuggeree(low, def));

        List<ReponseQuestionnaire> medium = List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "RALENTISSEMENT"),
            new ReponseQuestionnaire("Q_DANGER_IMMEDIAT", "MODERE"),
            new ReponseQuestionnaire("Q_PROXIMITE_ETABLISSEMENT", "NON"),
            new ReponseQuestionnaire("Q_ETENDUE", "PONCTUELLE")
        );
        assertEquals(Priorite.MOYENNE, service.calculerPrioriteSuggeree(medium, def));

        List<ReponseQuestionnaire> high = List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "VOIE_BLOQUEE"),
            new ReponseQuestionnaire("Q_DANGER_IMMEDIAT", "MODERE"),
            new ReponseQuestionnaire("Q_PROXIMITE_ETABLISSEMENT", "AXE_PASSANT"),
            new ReponseQuestionnaire("Q_ETENDUE", "MOYENNE")
        );
        assertEquals(Priorite.ELEVEE, service.calculerPrioriteSuggeree(high, def));

        List<ReponseQuestionnaire> critical = List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "VOIE_BLOQUEE"),
            new ReponseQuestionnaire("Q_DANGER_IMMEDIAT", "ELEVE"),
            new ReponseQuestionnaire("Q_PROXIMITE_ETABLISSEMENT", "ZONE_SENSIBLE"),
            new ReponseQuestionnaire("Q_ETENDUE", "IMPORTANTE")
        );
        assertEquals(Priorite.CRITIQUE, service.calculerPrioriteSuggeree(critical, def));
    }
}
