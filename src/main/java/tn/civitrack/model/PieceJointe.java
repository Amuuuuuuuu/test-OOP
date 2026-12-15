package tn.civitrack.model;

import java.time.LocalDateTime;
import tn.civitrack.model.enums.CategoriePieceJointe;
import tn.civitrack.model.enums.TypeFichier;

public class PieceJointe {
    private long id;
    private long idSignalement;
    private Long idIntervention;
    private Long idAuteur;
    private String nomFichier;
    private String cheminFichier;
    private TypeFichier typeFichier;
    private LocalDateTime dateAjout = LocalDateTime.now();
    private String description;
    private CategoriePieceJointe categoriePieceJointe;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public long getIdSignalement() { return idSignalement; }
    public void setIdSignalement(long idSignalement) { this.idSignalement = idSignalement; }

    public Long getIdIntervention() { return idIntervention; }
    public void setIdIntervention(Long idIntervention) { this.idIntervention = idIntervention; }

    public Long getIdAuteur() { return idAuteur; }
    public void setIdAuteur(Long idAuteur) { this.idAuteur = idAuteur; }

    public String getNomFichier() { return nomFichier; }
    public void setNomFichier(String nomFichier) { this.nomFichier = nomFichier; }

    public String getCheminFichier() { return cheminFichier; }
    public void setCheminFichier(String cheminFichier) { this.cheminFichier = cheminFichier; }

    public TypeFichier getTypeFichier() { return typeFichier; }
    public void setTypeFichier(TypeFichier typeFichier) { this.typeFichier = typeFichier; }

    public LocalDateTime getDateAjout() { return dateAjout; }
    public void setDateAjout(LocalDateTime dateAjout) { this.dateAjout = dateAjout; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public CategoriePieceJointe getCategoriePieceJointe() { return categoriePieceJointe; }
    public void setCategoriePieceJointe(CategoriePieceJointe categorie) {
        if (categorie == CategoriePieceJointe.APRES_INTERVENTION && this.idIntervention == null) {
            throw new IllegalStateException("APRES_INTERVENTION exige un idIntervention");
        }
        if ((categorie == CategoriePieceJointe.AVANT_INTERVENTION || categorie == CategoriePieceJointe.AUTRE)
                && this.idIntervention != null) {
            throw new IllegalStateException("AVANT_INTERVENTION/AUTRE ne peut pas référencer d'intervention");
        }
        this.categoriePieceJointe = categorie;
    }

    public boolean estImage() {
        return typeFichier == TypeFichier.IMAGE;
    }
}
