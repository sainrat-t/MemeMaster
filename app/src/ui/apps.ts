export type IleCAppId =
  | 'programme'
  | 'videotheque'
  | 'cineclub'
  | 'tapereport'
  | 'boutique'
  | 'boxoffice'
  | 'loge'
  | 'floydbook'
  | 'parametres'
  | 'courrier';

export interface IleCAppDef {
  id: IleCAppId;
  nom: string;
  route: string;
  iconSrc: string;
  match: (pathname: string) => boolean;
}

export const ILEC_APPS: IleCAppDef[] = [
  {
    id: 'programme',
    nom: 'Programme',
    route: '/programme',
    iconSrc: '/ile-c/icones/programme.svg',
    match: (p) => p.startsWith('/programme'),
  },
  {
    id: 'videotheque',
    nom: 'Vidéothèque',
    route: '/tapes',
    iconSrc: '/ile-c/icones/videotheque.svg',
    match: (p) =>
      p.startsWith('/tapes') ||
      p.startsWith('/tape/') ||
      p.startsWith('/library/') ||
      p.startsWith('/craft') ||
      p.startsWith('/swap') ||
      p.startsWith('/t/'),
  },
  {
    id: 'cineclub',
    nom: 'Ciné-Club',
    route: '/cinema',
    iconSrc: '/ile-c/icones/cineclub.svg',
    match: (p) => p.startsWith('/cinema') || p === '/club',
  },
  {
    id: 'tapereport',
    nom: 'Tape Report',
    route: '/tape-report',
    iconSrc: '/ile-c/icones/tapereport.svg',
    match: (p) => p.startsWith('/tape-report'),
  },
  {
    id: 'boutique',
    nom: 'Boutique',
    route: '/shop',
    iconSrc: '/ile-c/icones/boutique.svg',
    match: (p) => p.startsWith('/shop') || p.startsWith('/open'),
  },
  {
    id: 'boxoffice',
    nom: 'Box Office',
    route: '/box-office',
    iconSrc: '/ile-c/icones/boxoffice.svg',
    match: (p) => p.startsWith('/box-office') || p.startsWith('/club/hall-of-fame'),
  },
  {
    id: 'loge',
    nom: 'Ma loge',
    route: '/me',
    iconSrc: '/ile-c/icones/loge.svg',
    match: (p) => p.startsWith('/me'),
  },
  {
    id: 'floydbook',
    nom: 'FloydBook',
    route: '/floydbook',
    iconSrc: '/ile-c/icones/floydbook.svg',
    match: (p) => p.startsWith('/floydbook') || p.startsWith('/@'),
  },
  {
    id: 'courrier',
    nom: 'Courrier',
    route: '/courrier',
    iconSrc: '/ile-c/icones/courrier.svg',
    match: (p) => p.startsWith('/courrier') || p.startsWith('/notifications'),
  },
  {
    id: 'parametres',
    nom: 'Paramètres',
    route: '/settings',
    iconSrc: '/ile-c/icones/parametres.svg',
    match: (p) => p.startsWith('/settings'),
  },
];

export const ILEC_APP_BY_ID: Record<IleCAppId, IleCAppDef> = ILEC_APPS.reduce(
  (acc, app) => {
    acc[app.id] = app;
    return acc;
  },
  {} as Record<IleCAppId, IleCAppDef>,
);

export function getAppForPath(pathname: string): IleCAppDef | null {
  return ILEC_APPS.find((app) => app.match(pathname)) ?? null;
}
