import type { Game } from '../../lib/types';
import { getBullwhipRatio } from '../../lib/gameLogic';
import { Card, Badge } from '../ui';
import { isEnded, isExpress, phaseLabel, teamCost, teamName } from './helpers';

const RANK_STYLE = [
  'bg-gold-400 text-lager-950',       // 1st
  'bg-ink-200 text-ink-800',          // 2nd
  'bg-gold-700 text-gold-50',         // 3rd
];

/** Live ranking by team cost (lowest wins). Only teams that have played at least one round. */
export default function PortalLeaderboard({ games }: { games: Game[] }) {
  const ranked = games.filter(g => (g.state?.currentRound ?? 0) > 0).sort((a, b) => teamCost(a) - teamCost(b));

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-2xl text-lager-900">Leaderboard</h2>
        <span className="text-xs text-ink-500">Lowest team cost wins</span>
      </div>
      {!ranked.length ? (
        <p className="py-6 text-center text-sm text-ink-500">Rankings appear once a team completes its first round.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {ranked.map((g, i) => {
            const bw = getBullwhipRatio(g.state.roles);
            return (
              <li key={g.id} className={`flex items-center gap-3 rounded-xl border p-3 ${i === 0 ? 'border-gold-300 bg-gold-50' : 'border-gold-100 bg-foam'}`}>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${RANK_STYLE[i] ?? 'bg-ink-100 text-ink-700'}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-sm font-bold text-ink-900">
                    {teamName(g)} <Badge color={isExpress(g) ? 'blue' : 'green'}>{isExpress(g) ? 'Express' : 'Champions'}</Badge>
                  </p>
                  <p className="text-xs text-ink-500">
                    {phaseLabel(g)}{isEnded(g) ? '' : ' · in progress'}{bw > 0 ? ` · bullwhip ${bw.toFixed(2)}×` : ''}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-2xl leading-none text-lager-800 tabular-nums">${teamCost(g).toFixed(2)}</p>
                  <p className="text-[11px] text-ink-500">team cost</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
