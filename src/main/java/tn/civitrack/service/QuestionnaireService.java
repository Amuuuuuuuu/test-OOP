package tn.civitrack.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.enums.Priorite;

public class QuestionnaireService {
    public record QuestionOption(String value, String label, int score) {}
    public record QuestionDef(String code, String label, List<QuestionOption> options) {}
    public record DefinitionQuestionnaire(String version, List<QuestionDef> questions) {}

    public DefinitionQuestionnaire chargerDefinitionActive() {
        return new DefinitionQuestionnaire(
            "V1",
            List.of(
                new QuestionDef("Q_CIRCULATION", "Impact sur la circulation ou les piétons ?", List.of(
                    new QuestionOption("AUCUN_IMPACT_MAJEUR", "Gêne mineure, passage possible", 1),
                    new QuestionOption("RALENTISSEMENT", "Ralentissement ou déviation partielle", 2),
                    new QuestionOption("VOIE_BLOQUEE", "Voie ou trottoir bloqué", 3)
                )),
                new QuestionDef("Q_DANGER_IMMEDIAT", "Danger immédiat (chute, accident) ?", List.of(
                    new QuestionOption("NON", "Non, pas de danger immédiat", 0),
                    new QuestionOption("MODERE", "Risque modéré surtout la nuit", 2),
                    new QuestionOption("ELEVE", "Oui, danger grave et immédiat", 4)
                )),
                new QuestionDef("Q_PROXIMITE_ETABLISSEMENT", "Proximité d'une école, hôpital ou axe principal ?", List.of(
                    new QuestionOption("NON", "Zone résidentielle secondaire", 0),
                    new QuestionOption("AXE_PASSANT", "Rue commerçante ou axe passant", 1),
                    new QuestionOption("ZONE_SENSIBLE", "École, hôpital ou carrefour majeur", 2)
                )),
                new QuestionDef("Q_ETENDUE", "Étendue de la dégradation ou obstruction ?", List.of(
                    new QuestionOption("PONCTUELLE", "Ponctuelle (< 1 m²)", 1),
                    new QuestionOption("MOYENNE", "Moyenne (1 à 5 m²)", 2),
                    new QuestionOption("IMPORTANTE", "Étendue (> 5 m²)", 3)
                ))
            )
        );
    }

    public List<String> validerReponses(List<ReponseQuestionnaire> reponses, DefinitionQuestionnaire definition) {
        List<String> erreurs = new ArrayList<>();
        if (reponses == null || reponses.isEmpty()) {
            erreurs.add("Les réponses au questionnaire sont obligatoires");
            return erreurs;
        }
        Map<String, String> map = new LinkedHashMap<>();
        for (ReponseQuestionnaire r : reponses) {
            if (r.getCodeQuestion() != null) {
                map.put(r.getCodeQuestion(), r.getValeurReponse());
            }
        }
        for (QuestionDef q : definition.questions()) {
            String val = map.get(q.code());
            if (val == null || val.isBlank()) {
                erreurs.add("Réponse manquante pour : " + q.code());
                continue;
            }
            boolean validOpt = q.options().stream().anyMatch(o -> o.value().equals(val));
            if (!validOpt) {
                erreurs.add("Valeur invalide pour " + q.code() + " : " + val);
            }
        }
        return erreurs;
    }

    public Priorite calculerPrioriteSuggeree(List<ReponseQuestionnaire> reponses, DefinitionQuestionnaire definition) {
        List<String> erreurs = validerReponses(reponses, definition);
        if (!erreurs.isEmpty()) {
            throw new IllegalArgumentException(String.join("; ", erreurs));
        }
        int totalScore = 0;
        for (QuestionDef q : definition.questions()) {
            String val = reponses.stream()
                .filter(r -> q.code().equals(r.getCodeQuestion()))
                .map(ReponseQuestionnaire::getValeurReponse)
                .findFirst()
                .orElse("");
            totalScore += q.options().stream()
                .filter(o -> o.value().equals(val))
                .mapToInt(QuestionOption::score)
                .findFirst()
                .orElse(0);
        }
        if (totalScore >= 10) return Priorite.CRITIQUE;
        if (totalScore >= 7) return Priorite.ELEVEE;
        if (totalScore >= 4) return Priorite.MOYENNE;
        return Priorite.FAIBLE;
    }
}
