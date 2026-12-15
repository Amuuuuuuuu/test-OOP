package tn.civitrack.model;

import java.time.LocalDateTime;
import tn.civitrack.model.enums.CanalNotification;
import tn.civitrack.model.enums.StatutEnvoi;
import tn.civitrack.model.enums.TypeNotification;

public class Notification {
    private long id;
    private long idUtilisateur;
    private Long idSignalement;
    private Long idIntervention;
    private String titre;
    private String contenu;
    private LocalDateTime dateCreation = LocalDateTime.now();
    private LocalDateTime dateEnvoi;
    private LocalDateTime dateLecture;
    private TypeNotification type;
    private CanalNotification canal;
    private StatutEnvoi statutEnvoi = StatutEnvoi.EN_ATTENTE;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdUtilisateur() { return idUtilisateur; }
    public void setIdUtilisateur(long idUtilisateur) { this.idUtilisateur = idUtilisateur; }

    public Long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(Long idSignalement) { this.idSignalement = idSignalement; }

    public Long getIdIntervention() { return idIntervention; }
    public void setIdIntervention(Long idIntervention) {
        if (idIntervention != null && this.idSignalement == null) {
            throw new IllegalStateException("idIntervention exige idSignalement non null");
        }
        this.idIntervention = idIntervention;
    }

    public String getTitre() { return titre; }
    public void setTitre(String titre) { this.titre = titre; }

    public String getContenu() { return contenu; }
    public void setContenu(String contenu) { this.contenu = contenu; }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public LocalDateTime getDateEnvoi() { return dateEnvoi; }
    public void setDateEnvoi(LocalDateTime dateEnvoi) { this.dateEnvoi = dateEnvoi; }

    public LocalDateTime getDateLecture() { return dateLecture; }
    public void setDateLecture(LocalDateTime dateLecture) { this.dateLecture = dateLecture; }

    public TypeNotification getType() { return type; }
    public void setType(TypeNotification type) { this.type = type; }

    public CanalNotification getCanal() { return canal; }
    public void setCanal(CanalNotification canal) { this.canal = canal; }

    public StatutEnvoi getStatutEnvoi() { return statutEnvoi; }
    public void setStatutEnvoi(StatutEnvoi statutEnvoi) { this.statutEnvoi = statutEnvoi; }

    public void marquerCommeLue() {
        this.dateLecture = LocalDateTime.now();
    }

    public boolean estLue() {
        return dateLecture != null;
    }

    public boolean estEnvoyee() {
        return statutEnvoi == StatutEnvoi.ENVOYEE;
    }
}
