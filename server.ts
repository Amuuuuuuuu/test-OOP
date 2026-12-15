import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  addComment,
  assignSignalementToService,
  cancelIntervention,
  completeIntervention,
  createContestation,
  createSignalement,
  detectZoneFromCoordinates,
  DomainError,
  getGlobalStats,
  getSignalementDetail,
  getSignalementSummary,
  linkAnonymousSignalement,
  loginUser,
  markDuplicateSignalement,
  postponeIntervention,
  processContestation,
  registerCitizen,
  rejectSignalement,
  resolveSignalement,
  sanitizeUser,
  scheduleIntervention,
  startIntervention,
  toggleConfirmation,
  trackAnonymousSignalement,
  validateSignalement,
} from './server/services.ts';
import { hashPassword, store, type StoredUser } from './server/store.ts';
import type { TypeProbleme, TypeZone } from './src/types.ts';

interface AuthRequest extends Request {
  currentUser?: StoredUser | null;
}

function attachUser(req: AuthRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const userId = store.sessions.get(token);
    if (userId != null) {
      const user = store.users.get(userId);
      if (user && user.actif) {
        req.currentUser = user;
        return next();
      }
    }
  }
  req.currentUser = null;
  next();
}

function requireAuth(req: AuthRequest): StoredUser {
  if (!req.currentUser) {
    throw new DomainError('Authentification requise', 401);
  }
  return req.currentUser;
}

function requireRole(req: AuthRequest, role: StoredUser['role']): StoredUser {
  const u = requireAuth(req);
  if (u.role !== role) {
    throw new DomainError('Accès non autorisé pour ce rôle', 403);
  }
  return u;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use((req, res, next) => attachUser(req as AuthRequest, res, next));

  const api = express.Router();

  // === Auth ===
  api.post('/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    res.json(loginUser(String(email ?? ''), String(password ?? '')));
  });

  api.post('/auth/register', (req, res) => {
    res.status(201).json(registerCitizen(req.body ?? {}));
  });

  api.post('/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      store.sessions.delete(header.slice(7).trim());
    }
    res.json({ ok: true });
  });

  api.get('/auth/me', (req, res) => {
    const user = (req as AuthRequest).currentUser;
    res.json({ user: user ? sanitizeUser(user) : null });
  });

  api.patch('/auth/profile', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const {
      nom,
      prenom,
      telephone,
      adresse,
      rayonNotification,
      notificationsInApp,
      notificationsEmail,
      notificationsSMS,
    } = req.body ?? {};
    if (nom?.trim()) user.nom = nom.trim();
    if (prenom?.trim()) user.prenom = prenom.trim();
    if (telephone !== undefined) user.telephone = String(telephone).trim();
    if (user.role === 'CITOYEN') {
      if (adresse !== undefined) user.adresse = String(adresse).trim();
      if (typeof rayonNotification === 'number' && rayonNotification >= 0) {
        user.rayonNotification = rayonNotification;
      }
      if (typeof notificationsInApp === 'boolean') user.notificationsInApp = notificationsInApp;
      if (typeof notificationsEmail === 'boolean') user.notificationsEmail = notificationsEmail;
      if (typeof notificationsSMS === 'boolean') user.notificationsSMS = notificationsSMS;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // === Référentiels ===
  api.get('/zones', (_req, res) => {
    res.json(Array.from(store.zones.values()));
  });

  api.post('/zones', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const { nom, typeZone, idZoneParent, codePostal, description, lat, lng } = req.body ?? {};
    if (!nom?.trim() || !typeZone) {
      throw new DomainError('Nom et type de zone obligatoires');
    }
    const id = ++store.nextIds.zone;
    const centerLat = typeof lat === 'number' ? lat : 36.8065;
    const centerLng = typeof lng === 'number' ? lng : 10.1815;
    const zone = {
      id,
      idZoneParent: idZoneParent ? Number(idZoneParent) : null,
      nom: nom.trim(),
      typeZone: typeZone as TypeZone,
      codePostal: codePostal?.trim(),
      description: description?.trim(),
      center: { lat: centerLat, lng: centerLng },
      bounds: {
        minLat: centerLat - 0.02,
        maxLat: centerLat + 0.02,
        minLng: centerLng - 0.02,
        maxLng: centerLng + 0.02,
      },
    };
    store.zones.set(id, zone);
    res.status(201).json(zone);
  });

  api.get('/zones/detect', (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      throw new DomainError('Paramètres lat et lng requis');
    }
    const zone = detectZoneFromCoordinates(lat, lng);
    res.json({ zone });
  });

  api.get('/services', (_req, res) => {
    res.json(Array.from(store.services.values()));
  });

  api.post('/services', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const { nom, description, email, telephone, competences, zoneIds } = req.body ?? {};
    if (!nom?.trim()) throw new DomainError('Le nom du service est obligatoire');
    const id = ++store.nextIds.service;
    const service = {
      id,
      nom: nom.trim(),
      description: description?.trim() ?? '',
      email: email?.trim(),
      telephone: telephone?.trim(),
      actif: true,
      competences: Array.isArray(competences) ? (competences as TypeProbleme[]) : [],
      zoneIds: Array.isArray(zoneIds) ? zoneIds.map(Number) : [1, 2],
    };
    store.services.set(id, service);
    res.status(201).json(service);
  });

  api.patch('/services/:id', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const srv = store.services.get(Number(req.params.id));
    if (!srv) throw new DomainError('Service introuvable', 404);
    const { nom, description, actif, competences, zoneIds } = req.body ?? {};
    if (nom?.trim()) srv.nom = nom.trim();
    if (description !== undefined) srv.description = String(description).trim();
    if (typeof actif === 'boolean') srv.actif = actif;
    if (Array.isArray(competences)) srv.competences = competences;
    if (Array.isArray(zoneIds)) srv.zoneIds = zoneIds.map(Number);
    res.json(srv);
  });

  api.get('/agents', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const agents = Array.from(store.users.values())
      .filter((u) => u.role === 'AGENT')
      .map(sanitizeUser);
    res.json(agents);
  });

  api.post('/agents', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const { nom, prenom, email, telephone, matricule, fonction, idService, password } =
      req.body ?? {};
    if (!nom?.trim() || !prenom?.trim() || !email?.trim() || !matricule?.trim() || !idService) {
      throw new DomainError('Tous les champs de l’agent et son service sont obligatoires');
    }
    const id = ++store.nextIds.utilisateur;
    const agent: StoredUser = {
      id,
      nom: nom.trim(),
      prenom: prenom.trim(),
      email: email.trim().toLowerCase(),
      telephone: telephone?.trim(),
      dateCreation: new Date().toISOString(),
      actif: true,
      role: 'AGENT',
      matricule: matricule.trim(),
      fonction: fonction?.trim() || 'Agent technique',
      dateRecrutement: new Date().toISOString().slice(0, 10),
      idService: Number(idService),
      passwordHash: hashPassword(password || 'agent123'),
    };
    store.users.set(id, agent);
    res.status(201).json(sanitizeUser(agent));
  });

  // === Signalements Public & Citoyen ===
  api.get('/signalements/public', (_req, res) => {
    const items = Array.from(store.signalements.values())
      .filter((s) => s.statut !== 'EN_ATTENTE_VALIDATION' && s.statut !== 'REJETE')
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
      .map(getSignalementSummary);
    res.json(items);
  });

  api.get('/signalements/mine', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const items = Array.from(store.signalements.values())
      .filter((s) => s.idCitoyenLie === user.id)
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
      .map(getSignalementSummary);
    res.json(items);
  });

  api.get('/signalements/admin', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const items = Array.from(store.signalements.values())
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
      .map(getSignalementSummary);
    res.json(items);
  });

  api.get('/signalements/service', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    const items = Array.from(store.signalements.values())
      .filter((s) => {
        const aff = store.affectations.find(
          (a) => a.idSignalement === s.id && a.dateFin === null
        );
        return aff?.idService === agent.idService;
      })
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
      .map(getSignalementSummary);
    res.json(items);
  });

  api.post('/signalements', (req, res) => {
    const user = (req as AuthRequest).currentUser ?? null;
    const result = createSignalement(req.body ?? {}, user);
    res.status(result.idempotentReplay ? 200 : 201).json(result);
  });

  api.post('/signalements/suivi-anonyme', (req, res) => {
    const { reference, codeSuivi } = req.body ?? {};
    const detail = trackAnonymousSignalement(String(reference ?? ''), String(codeSuivi ?? ''));
    res.json(detail);
  });

  api.post('/signalements/lier-anonyme', (req, res) => {
    const citizen = requireRole(req as AuthRequest, 'CITOYEN');
    const { reference, codeSuivi } = req.body ?? {};
    const detail = linkAnonymousSignalement(
      String(reference ?? ''),
      String(codeSuivi ?? ''),
      citizen
    );
    res.json(detail);
  });

  api.get('/signalements/:id', (req, res) => {
    const id = Number(req.params.id);
    const sig = store.signalements.get(id);
    if (!sig) throw new DomainError('Signalement introuvable', 404);
    const user = (req as AuthRequest).currentUser;

    // Pending / Rejected only visible to owner or staff
    if (sig.statut === 'EN_ATTENTE_VALIDATION' || sig.statut === 'REJETE') {
      const isOwner = user && sig.idCitoyenLie === user.id;
      const isStaff = user && (user.role === 'ADMINISTRATEUR' || user.role === 'AGENT');
      if (!isOwner && !isStaff) {
        throw new DomainError(
          'Ce signalement est en attente de validation ou confidentiel. Utilisez votre référence et code de suivi s’il est anonyme.',
          403
        );
      }
    }
    res.json(getSignalementDetail(sig, user?.id));
  });

  api.post('/signalements/:id/commentaires', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const comment = addComment(Number(req.params.id), String(req.body?.contenu ?? ''), user);
    res.status(201).json(comment);
  });

  api.post('/signalements/:id/confirmations', (req, res) => {
    const citizen = requireRole(req as AuthRequest, 'CITOYEN');
    res.json(
      toggleConfirmation(Number(req.params.id), citizen, req.body?.commentaire)
    );
  });

  api.post('/signalements/:id/photos', (req, res) => {
    const citizen = requireRole(req as AuthRequest, 'CITOYEN');
    const sig = store.signalements.get(Number(req.params.id));
    if (!sig) throw new DomainError('Signalement introuvable', 404);
    const { nomFichier, dataUrl, description } = req.body ?? {};
    if (!nomFichier || !dataUrl) {
      throw new DomainError('Fichier image invalide');
    }
    const pj = {
      id: ++store.nextIds.pieceJointe,
      idSignalement: sig.id,
      idIntervention: null,
      idAuteur: citizen.id,
      nomFichier: String(nomFichier),
      dataUrl: String(dataUrl),
      typeFichier: 'IMAGE' as const,
      dateAjout: new Date().toISOString(),
      description: description?.trim() || 'Photo actualisée par un citoyen',
      categoriePieceJointe: 'AUTRE' as const,
    };
    store.piecesJointes.push(pj);
    res.status(201).json(pj);
  });

  api.post('/signalements/:id/contestations', (req, res) => {
    const citizen = requireRole(req as AuthRequest, 'CITOYEN');
    const created = createContestation(
      Number(req.params.id),
      citizen,
      String(req.body?.motif ?? '')
    );
    res.status(201).json(created);
  });

  // === Admin actions ===
  api.post('/admin/signalements/:id/valider', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const { priorite, commentaire } = req.body ?? {};
    res.json(validateSignalement(Number(req.params.id), admin, priorite, commentaire));
  });

  api.post('/admin/signalements/:id/rejeter', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    res.json(rejectSignalement(Number(req.params.id), admin, String(req.body?.motif ?? '')));
  });

  api.post('/admin/signalements/:id/doublon', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    res.json(
      markDuplicateSignalement(
        Number(req.params.id),
        admin,
        Number(req.body?.idSignalementOriginal),
        req.body?.commentaire
      )
    );
  });

  api.post('/admin/signalements/:id/affecter', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    res.json(
      assignSignalementToService(
        Number(req.params.id),
        admin,
        Number(req.body?.idService),
        req.body?.commentaire
      )
    );
  });

  api.post('/admin/signalements/:id/resoudre', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    res.json(resolveSignalement(Number(req.params.id), admin, req.body?.commentaire));
  });

  api.get('/admin/contestations', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const list = store.contestations.map((c) => {
      const sig = store.signalements.get(c.idSignalement);
      const user = store.users.get(c.idCitoyen);
      return {
        ...c,
        signalementReference: sig?.reference ?? '',
        signalementTitre: sig?.titre ?? '',
        citoyenNom: user ? `${user.prenom} ${user.nom}` : 'Citoyen',
      };
    });
    res.json(list);
  });

  api.post('/admin/contestations/:id/traiter', (req, res) => {
    const admin = requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    const { decision, decisionAdmin, nouvellePriorite } = req.body ?? {};
    res.json(
      processContestation(
        Number(req.params.id),
        admin,
        decision,
        String(decisionAdmin ?? ''),
        nouvellePriorite
      )
    );
  });

  api.get('/admin/stats', (req, res) => {
    requireRole(req as AuthRequest, 'ADMINISTRATEUR');
    res.json(getGlobalStats());
  });

  // === Agent actions ===
  api.post('/agent/signalements/:id/interventions', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    res.status(201).json(scheduleIntervention(Number(req.params.id), agent, req.body ?? {}));
  });

  api.post('/agent/interventions/:id/demarrer', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    res.json(startIntervention(Number(req.params.id), agent));
  });

  api.post('/agent/interventions/:id/reporter', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    res.json(
      postponeIntervention(
        Number(req.params.id),
        agent,
        String(req.body?.nouvelleDate ?? ''),
        req.body?.observation
      )
    );
  });

  api.post('/agent/interventions/:id/annuler', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    res.json(
      cancelIntervention(
        Number(req.params.id),
        agent,
        String(req.body?.motif ?? ''),
        req.body?.travauxPartiels
      )
    );
  });

  api.post('/agent/interventions/:id/terminer', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    res.json(completeIntervention(Number(req.params.id), agent, req.body ?? {}));
  });

  api.get('/agent/stats', (req, res) => {
    const agent = requireRole(req as AuthRequest, 'AGENT');
    const stats = getGlobalStats();
    const myServiceStat = stats.parService.find((s) => s.serviceId === agent.idService);
    const service = agent.idService ? store.services.get(agent.idService) : null;
    res.json({ service, stats: myServiceStat ?? null });
  });

  // === Notifications ===
  api.get('/notifications', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const items = store.notifications.filter((n) => n.idUtilisateur === user.id);
    res.json(items);
  });

  api.post('/notifications/:id/lire', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const notif = store.notifications.find(
      (n) => n.id === Number(req.params.id) && n.idUtilisateur === user.id
    );
    if (!notif) throw new DomainError('Notification introuvable', 404);
    notif.dateLecture = new Date().toISOString();
    res.json(notif);
  });

  api.post('/notifications/lire-tout', (req, res) => {
    const user = requireAuth(req as AuthRequest);
    const now = new Date().toISOString();
    for (const n of store.notifications) {
      if (n.idUtilisateur === user.id && !n.dateLecture) {
        n.dateLecture = now;
      }
    }
    res.json({ ok: true });
  });

  // Error handler for API
  api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[CiviTrack API Error]', err);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  });

  app.use('/api', api);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CiviTrack server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
