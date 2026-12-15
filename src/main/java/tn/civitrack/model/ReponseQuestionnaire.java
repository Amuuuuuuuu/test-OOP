package tn.civitrack.model;

import java.time.LocalDateTime;

public class ReponseQuestionnaire {
    private long idReponse;
    private long idSignalement;
    private String codeQuestion;
    private String valeurReponse;
    private LocalDateTime dateReponse = LocalDateTime.now();

    public ReponseQuestionnaire() {}

    public ReponseQuestionnaire(String codeQuestion, String valeurReponse) {
        this.codeQuestion = codeQuestion;
        this.valeurReponse = valeurReponse;
    }

    public long getIdReponse() { return idReponse; }
    public void setIdReponse(long idReponse) { this.idReponse = idReponse; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public String getCodeQuestion() { return codeQuestion; }
    public void setCodeQuestion(String codeQuestion) { this.codeQuestion = codeQuestion; }

    public String getValeurReponse() { return valeurReponse; }
    public void setValeurReponse(String valeurReponse) { this.valeurReponse = valeurReponse; }

    public LocalDateTime getDateReponse() { return dateReponse; }
    public void setDateReponse(LocalDateTime dateReponse) { this.dateReponse = dateReponse; }
}
