package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.Utilisateur;

public interface UtilisateurDAO {
    Optional<Utilisateur> trouverParEmail(String email, Connection conn) throws SQLException;
    Optional<Utilisateur> trouverParId(long id, Connection conn) throws SQLException;
    long creerCitoyen(Citoyen citoyen, Connection conn) throws SQLException;
    long creerEmployeViaProcedure(Agent agent, String motDePasseHash, Connection conn) throws SQLException;
    List<Agent> listerAgents(Connection conn) throws SQLException;
    default void mettreAJourProfil(Utilisateur u, Connection conn) throws SQLException {}
    default void mettreAJourMotDePasse(long idUtilisateur, String nouveauHash, Connection conn) throws SQLException {}
    default void definirActif(long idUtilisateur, boolean actif, Connection conn) throws SQLException {}
    Optional<Long> trouverAdminCentralId(Connection conn) throws SQLException;
}
