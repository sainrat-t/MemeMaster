import React from 'react';
import { Clapperboard, Film, Home, Library, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FR, TABS } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import s from './ui.module.css';

export interface NavLieuxProps {
  pathname: string;
}

const LIEUX_TABS = [
  {
    key: 'accueil',
    label: TABS.accueil,
    to: '/',
    icon: Home,
    match: (p: string) =>
      p === '/' || p.startsWith('/shop') || p.startsWith('/quests') || p.startsWith('/event') || p.startsWith('/notifications'),
  },
  {
    key: 'programme',
    label: TABS.programme,
    to: '/programme',
    icon: Clapperboard,
    match: (p: string) => p.startsWith('/programme'),
  },
  {
    key: 'videotheque',
    label: TABS.videotheque,
    to: '/tapes',
    icon: Library,
    match: (p: string) =>
      p.startsWith('/tapes') || p.startsWith('/tape/') || p.startsWith('/library/') || p.startsWith('/swap') || p.startsWith('/t/'),
  },
  {
    key: 'cinema',
    label: TABS.cinema,
    to: '/cinema',
    icon: Film,
    match: (p: string) => p.startsWith('/cinema') || p.startsWith('/club'),
  },
  {
    key: 'moi',
    label: TABS.moi,
    to: '/me',
    icon: User,
    match: (p: string) => p.startsWith('/me') || p.startsWith('/settings') || p.startsWith('/@'),
  },
];

export function NavLieux({ pathname }: NavLieuxProps) {
  return (
    <nav className={s.navLieux} aria-label={FR.a11y.navPrincipale}>
      {LIEUX_TABS.map((tab) => {
        const actif = tab.match(pathname);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.key}
            to={tab.to}
            className={`${s.navLieuLien}${actif ? ` ${s.navLieuActif}` : ''}`}
            aria-current={actif ? 'page' : undefined}
            onClick={() => sound.click(1.0)}
          >
            <Icon size={18} aria-hidden="true" />
            <span className={s.navLieuLabel}>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
