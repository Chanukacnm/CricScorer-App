import { chipLabel, type Ball } from '@/lib/domain/engine';

export default function Chip({ e }: { e: Ball }) {
  const { t, c } = chipLabel(e);
  return <span className={`chip ${c}`}>{t}</span>;
}
