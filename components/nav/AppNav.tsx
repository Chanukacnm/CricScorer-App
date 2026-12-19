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

/** Bottom bar on phones, side bar on wide screens (CSS decides). */
export default function AppNav() {
  const path = usePathname();
  const on = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`) || (href === '/matches' && path === '/match'));
  return (
    <nav className="appnav" aria-label="Main">
      {ITEMS.map(i => (
        <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}
