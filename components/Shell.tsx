'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useStore } from './Store';

export function Ceramic({ emoji, seed = 0, className = '' }: { emoji?: string; seed?: number; className?: string }) {
  const palettes = [
    ['#0E4C7A', '#C65D3B', '#E0A526'],
    ['#C65D3B', '#0E4C7A', '#FBF3E4'],
    ['#1B7A8C', '#C65D3B', '#FBF3E4'],
    ['#7A3B2E', '#0E4C7A', '#E0A526'],
  ];
  const [a, b, c] = palettes[Math.abs(seed) % palettes.length];
  return (
    <div className={`ceramic ${className}`} style={{ background: a }}>
      <svg viewBox="0 0 80 80" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <pattern id={`p${seed}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <g transform="translate(20 20)">
              <rect x="-13" y="-13" width="26" height="26" fill={c} opacity=".9" />
              <rect x="-13" y="-13" width="26" height="26" fill={c} opacity=".9" transform="rotate(45)" />
              <rect x="-8" y="-8" width="16" height="16" fill={b} />
              <rect x="-8" y="-8" width="16" height="16" fill={b} transform="rotate(45)" />
              <circle r="4" fill={a} />
            </g>
          </pattern>
        </defs>
        <rect width="80" height="80" fill={`url(#p${seed})`} />
      </svg>
      {emoji ? <span className="ceramic-emoji">{emoji}</span> : null}
    </div>
  );
}

const TABS = [
  { href: '/', label: 'Recettes', icon: '📖' },
  { href: '/menus', label: 'Menus', icon: '🍽️' },
  { href: '/secrets', label: 'Secrets', icon: '🤫' },
  { href: '/livre', label: 'Livre', icon: '📕' },
];

export function Shell({ children, hideNav = false }: { children: ReactNode; hideNav?: boolean }) {
  const path = usePathname();
  const { who, offline } = useStore();

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  const tabs = [...TABS];
  if (who?.role === 'maman') tabs.push({ href: '/maman', label: 'Mon espace', icon: '👩‍🍳' });
  else if (who?.role === 'famille') tabs.push({ href: '/propositions', label: 'Proposer', icon: '💡' });

  return (
    <div className="shell">
      <header className="top no-print">
        <Link href="/" className="brand">
          <span className="brand-big">Les Recettes de Maman</span>
          <span className="brand-small">De la Tunisie à notre table</span>
        </Link>
        <div className="tile-band" />
      </header>
      {offline && <div className="banner no-print">Pas de connexion : vous voyez la dernière version enregistrée sur ce téléphone.</div>}
      <main className="page">{children}</main>
      {!hideNav && who && (
        <nav className="tabbar no-print" aria-label="Navigation">
          {tabs.map((t) => {
            const active = t.href === '/' ? path === '/' : path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} className={`tab ${active ? 'on' : ''}`}>
                <span className="tab-ic">{t.icon}</span>
                <span>{t.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function Guard({ children, role }: { children: ReactNode; role?: 'maman' | 'famille' }) {
  const { ready, who } = useStore();
  if (!ready) return <p className="center big muted">Chargement…</p>;
  if (!who)
    return (
      <div className="card center">
        <h2>Bienvenue</h2>
        <p className="big">Pour entrer, ouvrez le lien personnel reçu par WhatsApp.</p>
        <Link className="btn" href="/entrer">
          J'ai un code
        </Link>
      </div>
    );
  if (role === 'maman' && who.role !== 'maman')
    return (
      <div className="card center">
        <p className="big">Cet espace est réservé à maman.</p>
        <Link className="btn" href="/">
          Retour aux recettes
        </Link>
      </div>
    );
  if (role === 'famille' && who.role === 'invite')
    return (
      <div className="card center">
        <p className="big">Cet espace est réservé à la famille.</p>
        <Link className="btn" href="/">
          Retour aux recettes
        </Link>
      </div>
    );
  return <>{children}</>;
}
