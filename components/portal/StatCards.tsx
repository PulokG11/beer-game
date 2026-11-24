import type { Game } from '../../lib/types';
import { Card } from '../ui';
import { humansOf, isEnded, isExpress, isLive } from './helpers';

function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-4 text-center">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-500">{label}</p>
      <p className="font-display text-5xl leading-tight text-lager-800 tabular-nums">{value}</p>
      {sub && <p className="text-xs text-ink-500">{sub}</p>}
    </Card>
  );
}

export default function StatCards({ games }: { games: Game[] }) {
  const champions = games.filter(g => !isExpress(g)).length;
  const players   = games.reduce((n, g) => n + humansOf(g).length, 0);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Teams" value={games.length} sub={`${champions} Champions · ${games.length - champions} Express`} />
      <Stat label="Human players" value={players} />
      <Stat label="Live games" value={games.filter(isLive).length} />
      <Stat label="Finished" value={games.filter(isEnded).length} />
    </div>
  );
}
