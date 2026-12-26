'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/matches', label: 'Matches' },
  { href: '/tournaments', label: 'Tournaments' },
  { href: '/teams', label: 'Teams' },
  { href: '/players', label: 'Players' },
];

/** The page of one record marks its list. */
const ONE: Record<string, string> = { '/matches': '/match', '/tournaments': '/tournament', '/teams': '/team', '/players': '/player' };

/** Bottom bar on phones, side bar on wide screens (CSS decides). */
export default function AppNav() {
  const path = usePathname();
  const on = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`) || path === ONE[href]);
  return (
    <nav className="appnav" aria-label="Main">
      {ITEMS.map(i => (
        <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}
