package tn.civitrack;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Administrateur;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeProbleme;
import tn.civitrack.service.QuestionnaireService;
import tn.civitrack.service.SignalementService;

import static org.junit.jupiter.api.Assertions.*;

class SignalementServiceWorkflowTest {
    private InMemorySignalementDAO dao;
    private SignalementService service;
    private Administrateur admin;
    private Citoyen citizen;

    @BeforeEach
    void setUp() {
        dao = new InMemorySignalementDAO();
        TransactionManager inMemoryTx = new TransactionManager() {
            @Override
            public <T> T inTransaction(SqlWork<T> work) throws SQLException {
                return work.execute(null);
            }
        };
        service = new SignalementService(dao, new QuestionnaireService(), inMemoryTx);

        admin = new Administrateur();
        admin.setId(99L);
        admin.setNom("Admin");
        admin.setPrenom("Central");

        citizen = new Citoyen();
        citizen.setId(12L);
        citizen.setNom("Citoyen");
        citizen.setPrenom("Test");
    }

    @Test
    void rejeterParAdminRequiresAdminRoleAndNonBlankMotif() {
        Signalement pending = seedSignalement(1L, StatutSignalement.EN_ATTENTE_VALIDATION);

        assertThrows(SecurityException.class,
            () -> service.rejeterParAdmin(pending.getId(), "Hors périmètre", citizen));
        assertThrows(SecurityException.class,
            () -> service.rejeterParAdmin(pending.getId(), "Hors périmètre", null));
        assertThrows(IllegalArgumentException.class,
            () -> service.rejeterParAdmin(pending.getId(), "   ", admin));
    }

    @Test
    void rejeterParAdminTransitionsPendingReportAndLogsHistory() throws SQLException {
        Signalement pending = seedSignalement(2L, StatutSignalement.EN_ATTENTE_VALIDATION);

        Signalement rejected = service.rejeterParAdmin(pending.getId(), "  Adresse introuvable  ", admin);
        assertEquals(StatutSignalement.REJETE, rejected.getStatut());
        assertEquals(1, dao.historiques.size());
        assertEquals(StatutSignalement.REJETE, dao.historiques.get(0).getNouveauStatut());
        assertEquals("Adresse introuvable", dao.historiques.get(0).getCommentaire());

        assertThrows(IllegalStateException.class,
            () -> service.rejeterParAdmin(pending.getId(), "Double rejet", admin));
    }

    @Test
    void marquerDoublonParAdminValidatesGuardsAndRecordsDuplicate() throws SQLException {
        Signalement original = seedSignalement(10L, StatutSignalement.VALIDE);
        Signalement duplicate = seedSignalement(11L, StatutSignalement.EN_ATTENTE_VALIDATION);

        assertThrows(SecurityException.class,
            () -> service.marquerDoublonParAdmin(duplicate.getId(), original.getId(), "Doublon", citizen));
        assertThrows(IllegalArgumentException.class,
            () -> service.marquerDoublonParAdmin(duplicate.getId(), duplicate.getId(), "Self", admin));
        assertThrows(IllegalArgumentException.class,
            () -> service.marquerDoublonParAdmin(duplicate.getId(), 999L, "Inexistant", admin));
        assertThrows(IllegalStateException.class,
            () -> service.marquerDoublonParAdmin(original.getId(), duplicate.getId(), "Déjà validé", admin));

        Signalement res = service.marquerDoublonParAdmin(duplicate.getId(), original.getId(), "", admin);
        assertEquals(StatutSignalement.DOUBLON, res.getStatut());
        assertEquals(original.getId(), res.getIdSignalementOriginal());
        assertEquals(1, dao.historiques.size());
        assertEquals(StatutSignalement.DOUBLON, dao.historiques.get(0).getNouveauStatut());
        assertTrue(dao.historiques.get(0).getCommentaire().contains("#10"));
    }

    @Test
    void validerParAdminSetsFinalPriorityAndStatus() throws SQLException {
        Signalement pending = seedSignalement(20L, StatutSignalement.EN_ATTENTE_VALIDATION);

        assertThrows(SecurityException.class,
            () -> service.validerParAdmin(pending.getId(), Priorite.ELEVEE, "ok", citizen));

        Signalement validated = service.validerParAdmin(pending.getId(), Priorite.CRITIQUE, "Urgence confirmée", admin);
        assertEquals(StatutSignalement.VALIDE, validated.getStatut());
        assertEquals(Priorite.CRITIQUE, validated.getPriorite());
        assertEquals(1, dao.historiques.size());
        assertEquals(StatutSignalement.VALIDE, dao.historiques.get(0).getNouveauStatut());
    }

    private Signalement seedSignalement(long id, StatutSignalement statut) {
        Signalement s = new Signalement();
        s.setId(id);
        s.setIdOperation(UUID.randomUUID());
        s.setReference("CT-2026-" + id);
        s.setTitre("Nid de poule #" + id);
        s.setDescription("Chaussée dégradée");
        s.setTypeProbleme(TypeProbleme.ROUTE_ENDOMMAGEE);
        s.setLatitude(36.8065);
        s.setLongitude(10.1815);
        s.setIdZone(1L);
        s.setStatut(statut);
        dao.store.put(id, s);
        return s;
    }

    private static final class InMemorySignalementDAO implements SignalementDAO {
        final Map<Long, Signalement> store = new HashMap<>();
        final List<HistoriqueStatut> historiques = new ArrayList<>();
        long seq = 100L;

        @Override
        public Optional<Signalement> trouverParId(long id, Connection conn) {
            return Optional.ofNullable(store.get(id));
        }

        @Override
        public Optional<Signalement> trouverParIdOperation(UUID idOperation, Connection conn) {
            return store.values().stream().filter(s -> idOperation.equals(s.getIdOperation())).findFirst();
        }

        @Override
        public Optional<Signalement> trouverParReference(String reference, Connection conn) {
            return store.values().stream().filter(s -> reference.equals(s.getReference())).findFirst();
        }

        @Override
        public List<Signalement> listerPublics(Connection conn) {
            return store.values().stream().filter(s -> s.getStatut().isVisibleCartePublique()).toList();
        }

        @Override
        public List<Signalement> listerParCitoyen(long idCitoyen, Connection conn) {
            return store.values().stream().filter(s -> Long.valueOf(idCitoyen).equals(s.getIdCitoyenLie())).toList();
        }

        @Override
        public List<Signalement> listerParService(long idService, Connection conn) {
            return List.of();
        }

        @Override
        public List<Signalement> listerTous(Connection conn) {
            return new ArrayList<>(store.values());
        }

        @Override
        public long enregistrer(Signalement signalement, Connection conn) {
            long id = ++seq;
            signalement.setId(id);
            store.put(id, signalement);
            return id;
        }

        @Override
        public void mettreAJourStatutEtPriorite(Signalement signalement, Connection conn) {
            store.put(signalement.getId(), signalement);
        }

        @Override
        public void lierCitoyen(long idSignalement, long idCitoyen, Connection conn) {
            Signalement s = store.get(idSignalement);
            if (s != null) s.setIdCitoyenLie(idCitoyen);
        }

        @Override
        public void enregistrerReponses(long idSignalement, List<ReponseQuestionnaire> reponses, Connection conn) {}

        @Override
        public void enregistrerHistorique(HistoriqueStatut historique, Connection conn) {
            historiques.add(historique);
        }

        @Override
        public List<HistoriqueStatut> listerHistorique(long idSignalement, Connection conn) {
            return historiques.stream().filter(h -> h.getIdSignalement() == idSignalement).toList();
        }

        @Override
        public void ajouterConfirmation(long idSignalement, long idCitoyen, String commentaire, Connection conn) {}

        @Override
        public void ajouterCommentaire(long idSignalement, long idUtilisateur, String contenu, Connection conn) {}

        @Override
        public void marquerDoublon(long idSignalement, long idOriginal, Connection conn) {
            Signalement s = store.get(idSignalement);
            if (s != null) {
                s.setIdSignalementOriginal(idOriginal);
                s.changerStatut(StatutSignalement.DOUBLON);
            }
        }

        @Override
        public boolean acquerirVerrouTentative(String nomVerrou, Connection conn) {
            return true;
        }

        @Override
        public void libererVerrouTentative(String nomVerrou, Connection conn) {}
    }
}
