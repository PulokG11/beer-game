import { getTotalTeamCost } from '../../lib/gameLogic';
import { ROLES, ROLE_LABELS, type Game, type Role } from '../../lib/types';

export const humansOf  = (g: Game) => Object.values(g.players ?? {}).filter(p => !p.isBot);
export const isExpress = (g: Game) => g.config?.mode === 'express';
export const teamName  = (g: Game) => humansOf(g)[0]?.teamName ?? g.code;
export const teamCost  = (g: Game) => getTotalTeamCost(g.state?.roles ?? ({} as Game['state']['roles']));
export const inLobby   = (g: Game) => ['lobby', 'onboarding'].includes(g.state?.phase);
export const isLive    = (g: Game) => ['ordering', 'processing', 'summary'].includes(g.state?.phase);
export const isEnded   = (g: Game) => g.state?.phase === 'ended';

export const phaseLabel = (g: Game) =>
  inLobby(g) ? 'Lobby'
  : isEnded(g) ? 'Finished'
  : `Round ${Math.min((g.state?.currentRound ?? 0) + 1, g.config?.totalRounds ?? 0)}/${g.config?.totalRounds ?? '-'}`;

export { ROLES, ROLE_LABELS };
export type { Role };

// ─── CSV export (for debriefs; the facilitator downloads it in the browser) ───

function esc(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toArr(v: unknown): number[] {
  if (Array.isArray(v)) return v as number[];
  if (v && typeof v === 'object') return Object.values(v) as number[];
  return [];
}

export function resultsCsv(games: Game[]): string {
  const head = ['team', 'mode', 'status', 'rounds_played', 'total_rounds', 'team_cost',
    ...ROLES.map(r => `${r}_cost`), 'players'];
  const rows = games.map(g => [
    teamName(g), isExpress(g) ? 'express' : 'champions', g.state?.phase, g.state?.currentRound, g.config?.totalRounds,
    teamCost(g).toFixed(2), ...ROLES.map(r => (Number(g.state?.roles?.[r]?.totalCost) || 0).toFixed(2)),
    Object.values(g.players ?? {}).map(p => `${ROLE_LABELS[p.role as Role] ?? p.role}: ${p.isBot ? 'AI bot' : p.name}${p.email ? ` <${p.email}>` : ''}`).join('; '),
  ]);
  return [head, ...rows].map(r => r.map(esc).join(',')).join('\n');
}

export function roundsCsv(games: Game[]): string {
  const head = ['team', 'mode', 'round', 'role', 'customer_or_downstream_demand', 'order_placed', 'received', 'shipped', 'closing_inventory', 'closing_backlog', 'round_cost'];
  const rows: unknown[][] = [];
  for (const g of games) {
    for (const role of ROLES) {
      const rs = g.state?.roles?.[role];
      const orders = toArr(rs?.orderHistory);
      for (let i = 0; i < orders.length; i++) {
        rows.push([
          teamName(g), isExpress(g) ? 'express' : 'champions', i + 1, role,
          toArr(rs?.demandHistory)[i], orders[i], toArr(rs?.receivedHistory)[i], toArr(rs?.shippedHistory)[i],
          toArr(rs?.inventoryHistory)[i], toArr(rs?.backlogHistory)[i], toArr(rs?.costHistory)[i],
        ]);
      }
    }
  }
  return [head, ...rows].map(r => r.map(esc).join(',')).join('\n');
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
