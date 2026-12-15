import type { UserRole } from './types';

export type EffectiveRole = 'VISITOR' | UserRole;

export type RouteId =
  | 'LOGIN'
  | 'REGISTER'
  | 'PUBLIC_MAP'
  | 'PUBLIC_REPORT_DETAIL'
  | 'ANONYMOUS_TRACK'
  | 'CREATE_REPORT_WIZARD'
  | 'CITIZEN_DASHBOARD'
  | 'MY_REPORTS'
  | 'CITIZEN_REPORT_DETAIL'
  | 'NOTIFICATIONS'
  | 'PROFILE'
  | 'AGENT_DASHBOARD'
  | 'SERVICE_REPORTS'
  | 'INTERVENTIONS'
  | 'INTERVENTION_DETAIL'
  | 'SERVICE_STATS'
  | 'ADMIN_DASHBOARD'
  | 'ALL_REPORTS'
  | 'ASSIGNMENTS'
  | 'CONTESTATIONS'
  | 'SERVICES_MGMT'
  | 'AGENTS_MGMT'
  | 'ZONES_MGMT'
  | 'GLOBAL_STATS';

export interface RouteMeta {
  id: RouteId;
  title: string;
  path: string;
  icon: string;
  allowedRoles: EffectiveRole[];
}

export const ROUTES: Record<RouteId, RouteMeta> = {
  LOGIN: {
    id: 'LOGIN',
    title: 'Connexion',
    path: '/login',
    icon: 'lock',
    allowedRoles: ['VISITOR', 'CITOYEN', 'AGENT', 'ADMINISTRATEUR'],
  },
  REGISTER: {
    id: 'REGISTER',
    title: 'Inscription Citoyen',
    path: '/register',
    icon: 'person_add',
    allowedRoles: ['VISITOR'],
  },
  PUBLIC_MAP: {
    id: 'PUBLIC_MAP',
    title: 'Carte publique',
    path: '/public/map',
    icon: 'map',
    allowedRoles: ['VISITOR', 'CITOYEN', 'AGENT', 'ADMINISTRATEUR'],
  },
  PUBLIC_REPORT_DETAIL: {
    id: 'PUBLIC_REPORT_DETAIL',
    title: 'Détails publics',
    path: '/public/reports/detail',
    icon: 'description',
    allowedRoles: ['VISITOR', 'CITOYEN', 'AGENT', 'ADMINISTRATEUR'],
  },
  ANONYMOUS_TRACK: {
    id: 'ANONYMOUS_TRACK',
    title: 'Suivi anonyme',
    path: '/public/track',
    icon: 'search',
    allowedRoles: ['VISITOR', 'CITOYEN'],
  },
  CREATE_REPORT_WIZARD: {
    id: 'CREATE_REPORT_WIZARD',
    title: 'Nouveau signalement',
    path: '/reports/new',
    icon: 'add_circle',
    allowedRoles: ['VISITOR', 'CITOYEN'],
  },
  CITIZEN_DASHBOARD: {
    id: 'CITIZEN_DASHBOARD',
    title: 'Tableau de bord Citoyen',
    path: '/citizen/dashboard',
    icon: 'dashboard',
    allowedRoles: ['CITOYEN'],
  },
  MY_REPORTS: {
    id: 'MY_REPORTS',
    title: 'Mes signalements',
    path: '/citizen/reports',
    icon: 'assignment',
    allowedRoles: ['CITOYEN'],
  },
  CITIZEN_REPORT_DETAIL: {
    id: 'CITIZEN_REPORT_DETAIL',
    title: 'Détail signalement',
    path: '/citizen/reports/detail',
    icon: 'fact_check',
    allowedRoles: ['CITOYEN'],
  },
  NOTIFICATIONS: {
    id: 'NOTIFICATIONS',
    title: 'Centre de notifications',
    path: '/notifications',
    icon: 'notifications',
    allowedRoles: ['CITOYEN', 'AGENT', 'ADMINISTRATEUR'],
  },
  PROFILE: {
    id: 'PROFILE',
    title: 'Mon profil',
    path: '/profile',
    icon: 'person',
    allowedRoles: ['CITOYEN', 'AGENT', 'ADMINISTRATEUR'],
  },
  AGENT_DASHBOARD: {
    id: 'AGENT_DASHBOARD',
    title: 'Tableau de bord Agent',
    path: '/agent/dashboard',
    icon: 'dashboard',
    allowedRoles: ['AGENT'],
  },
  SERVICE_REPORTS: {
    id: 'SERVICE_REPORTS',
    title: 'Signalements du service',
    path: '/agent/reports',
    icon: 'inbox',
    allowedRoles: ['AGENT'],
  },
  INTERVENTIONS: {
    id: 'INTERVENTIONS',
    title: 'Interventions',
    path: '/agent/interventions',
    icon: 'engineering',
    allowedRoles: ['AGENT'],
  },
  INTERVENTION_DETAIL: {
    id: 'INTERVENTION_DETAIL',
    title: 'Détail intervention',
    path: '/agent/interventions/detail',
    icon: 'engineering',
    allowedRoles: ['AGENT'],
  },
  SERVICE_STATS: {
    id: 'SERVICE_STATS',
    title: 'Statistiques du service',
    path: '/agent/statistics',
    icon: 'bar_chart',
    allowedRoles: ['AGENT'],
  },
  ADMIN_DASHBOARD: {
    id: 'ADMIN_DASHBOARD',
    title: 'Tableau de bord Admin',
    path: '/admin/dashboard',
    icon: 'dashboard',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  ALL_REPORTS: {
    id: 'ALL_REPORTS',
    title: 'Tous les signalements',
    path: '/admin/reports',
    icon: 'list_alt',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  ASSIGNMENTS: {
    id: 'ASSIGNMENTS',
    title: 'Affectations',
    path: '/admin/assignments',
    icon: 'assignment_ind',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  CONTESTATIONS: {
    id: 'CONTESTATIONS',
    title: 'Contestations',
    path: '/admin/contestations',
    icon: 'gavel',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  SERVICES_MGMT: {
    id: 'SERVICES_MGMT',
    title: 'Gestion des services',
    path: '/admin/services',
    icon: 'settings',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  AGENTS_MGMT: {
    id: 'AGENTS_MGMT',
    title: 'Gestion des agents',
    path: '/admin/agents',
    icon: 'badge',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  ZONES_MGMT: {
    id: 'ZONES_MGMT',
    title: 'Zones géographiques',
    path: '/admin/zones',
    icon: 'location_on',
    allowedRoles: ['ADMINISTRATEUR'],
  },
  GLOBAL_STATS: {
    id: 'GLOBAL_STATS',
    title: 'Statistiques globales',
    path: '/admin/statistics',
    icon: 'analytics',
    allowedRoles: ['ADMINISTRATEUR'],
  },
};

export function homeRouteForRole(role: EffectiveRole): RouteId {
  switch (role) {
    case 'CITOYEN':
      return 'CITIZEN_DASHBOARD';
    case 'AGENT':
      return 'AGENT_DASHBOARD';
    case 'ADMINISTRATEUR':
      return 'ADMIN_DASHBOARD';
    default:
      return 'PUBLIC_MAP';
  }
}

export function roleLabel(role: EffectiveRole): string {
  switch (role) {
    case 'CITOYEN':
      return 'Citoyen';
    case 'AGENT':
      return 'Agent';
    case 'ADMINISTRATEUR':
      return 'Administrateur';
    default:
      return 'Visiteur';
  }
}

export function resolveShellMode(
  authenticated: boolean,
  role: EffectiveRole,
  routeId: RouteId
): 'PUBLIC' | 'AUTHENTICATED' {
  if (!authenticated || role === 'VISITOR') return 'PUBLIC';
  if (routeId === 'LOGIN' || routeId === 'REGISTER') return 'PUBLIC';
  return 'AUTHENTICATED';
}

export function sidebarRoutesForRole(authenticated: boolean, role: EffectiveRole): RouteId[] {
  if (!authenticated || role === 'VISITOR') return [];
  switch (role) {
    case 'CITOYEN':
      return [
        'CITIZEN_DASHBOARD',
        'MY_REPORTS',
        'PUBLIC_MAP',
        'CREATE_REPORT_WIZARD',
        'ANONYMOUS_TRACK',
        'NOTIFICATIONS',
        'PROFILE',
      ];
    case 'AGENT':
      return [
        'AGENT_DASHBOARD',
        'SERVICE_REPORTS',
        'INTERVENTIONS',
        'SERVICE_STATS',
        'NOTIFICATIONS',
        'PROFILE',
      ];
    case 'ADMINISTRATEUR':
      return [
        'ADMIN_DASHBOARD',
        'ALL_REPORTS',
        'ASSIGNMENTS',
        'CONTESTATIONS',
        'SERVICES_MGMT',
        'AGENTS_MGMT',
        'ZONES_MGMT',
        'GLOBAL_STATS',
        'NOTIFICATIONS',
        'PROFILE',
      ];
  }
}

export interface NavParams {
  idSignalement?: number;
  idIntervention?: number;
  reference?: string;
  tab?: string;
}

export function parseHashRoute(hash: string): { routeId: RouteId; params: NavParams } {
  const clean = (hash || '').replace(/^#/, '').trim();
  if (!clean || clean === '/') {
    return { routeId: 'PUBLIC_MAP', params: {} };
  }
  const [rawPath, query] = clean.split('?', 2);
  const path = rawPath.toLowerCase();
  const params: NavParams = {};
  if (query) {
    const sp = new URLSearchParams(query);
    const idSig = sp.get('idSignalement');
    const idInt = sp.get('idIntervention');
    const ref = sp.get('reference');
    const tab = sp.get('tab');
    if (idSig && Number.isFinite(Number(idSig))) params.idSignalement = Number(idSig);
    if (idInt && Number.isFinite(Number(idInt))) params.idIntervention = Number(idInt);
    if (ref) params.reference = ref;
    if (tab) params.tab = tab;
  }

  for (const r of Object.values(ROUTES)) {
    if (r.path === path) {
      return { routeId: r.id, params };
    }
  }
  if (path === '/citizen/map') return { routeId: 'PUBLIC_MAP', params };
  if (path === '/public/tracking') return { routeId: 'ANONYMOUS_TRACK', params };
  if (path === '/citizen/reports/new') return { routeId: 'CREATE_REPORT_WIZARD', params };
  if (path === '/admin/validation') return { routeId: 'ALL_REPORTS', params: { ...params, tab: 'validation' } };
  if (path === '/admin/disputes') return { routeId: 'CONTESTATIONS', params };
  return { routeId: 'PUBLIC_MAP', params: {} };
}

export function buildHashUrl(routeId: RouteId, params?: NavParams): string {
  const meta = ROUTES[routeId];
  const sp = new URLSearchParams();
  if (params?.idSignalement) sp.set('idSignalement', String(params.idSignalement));
  if (params?.idIntervention) sp.set('idIntervention', String(params.idIntervention));
  if (params?.reference) sp.set('reference', params.reference);
  if (params?.tab) sp.set('tab', params.tab);
  const qs = sp.toString();
  return `#${meta.path}${qs ? `?${qs}` : ''}`;
}
