'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  addPlayerToTeam, advanceToNextRound, deleteGame, pauseGame, removePlayer, resetGameValues, resumeGame, startSingleGame,
} from '../../lib/api';
import { ROLE_LABELS, ROLES, type Game, type Role } from '../../lib/types';
import { Badge, Button, Card } from '../ui';
import { BotIcon, PersonIcon, RoleIcon } from '../Brand';
import { humansOf, inLobby, isEnded, isExpress, isLive, phaseLabel, teamCost, teamName } from './helpers';

type Filter = 'all' | 'champions' | 'express' | 'lobby' | 'live' | 'finished';
const FILTERS: Array<{ id: Filter; label: string; test: (g: Game) => boolean }> = [
  { id: 'all',       label: 'All',       test: () => true },
  { id: 'champions', label: 'Champions', test: g => !isExpress(g) },
  { id: 'express',   label: 'Express',   test: g => isExpress(g) },
  { id: 'lobby',     label: 'In lobby',  test: inLobby },
  { id: 'live',      label: 'Live',      test: isLive },
  { id: 'finished',  label: 'Finished',  test: isEnded },
];

export default function TeamsTable({ games, onMessage }: { games: Game[]; onMessage: (m: string) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const test = FILTERS.find(f => f.id === filter)!.test;
  const shown = [...games].filter(test).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-2xl text-lager-900">Teams</h2>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter teams">
        {FILTERS.map(f => {
          const n = games.filter(f.test).length;
          return (
            <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${filter === f.id ? 'bg-lager-800 text-gold-200' : 'bg-gold-100 text-lager-800 hover:bg-gold-200'}`}>
              {f.label} <span className="opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      {!shown.length ? (
        <p className="py-8 text-center text-sm text-ink-500">
          {games.length ? 'No teams match this filter.' : 'No teams yet. Teams form automatically as players join.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">{shown.map(g => <TeamRow key={g.id} game={g} onMessage={onMessage} />)}</div>
      )}
    </Card>
  );
}

function TeamRow({ game, onMessage }: { game: Game; onMessage: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const humans  = humansOf(game);
  const express = isExpress(game);
  const { state } = game;
  const canManagePlayers = !express && inLobby(game);

  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try { await fn(); if (ok) onMessage(ok); }
    catch (e) { onMessage(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  const phaseColor = inLobby(game) ? 'gray' : isEnded(game) ? 'green' : state.paused ? 'red' : state.phase === 'summary' ? 'yellow' : 'blue';

  return (
    <div className="rounded-xl border border-gold-200 bg-foam p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink-900">
            {teamName(game)}
            <span className="font-mono text-xs font-normal text-ink-400">{game.code}</span>
            <Badge color={express ? 'blue' : 'green'}>{express ? 'Express' : 'Champions'}</Badge>
            <Badge color={phaseColor}>{state.paused ? 'Paused' : phaseLabel(game)}</Badge>
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ROLES.map(role => {
              const p = Object.values(game.players ?? {}).find(pl => pl.role === role && !pl.isBot) ?? Object.values(game.players ?? {}).find(pl => pl.role === role);
              return (
                <span key={role} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs ${p && !p.isBot ? 'bg-lager-50 text-lager-900' : 'bg-ink-100 text-ink-600'}`}>
                  <RoleIcon role={role} className="h-4 w-4" />
                  <span className="font-semibold">{ROLE_LABELS[role]}:</span>
                  {p ? (p.isBot ? <><BotIcon className="h-3.5 w-3.5" /> AI bot</> : <><PersonIcon className="h-3.5 w-3.5" /> {p.name}</>) : <span className="text-ink-400">empty</span>}
                </span>
              );
            })}
          </div>
          {(state.currentRound ?? 0) > 0 && (
            <p className="mt-2 text-xs text-ink-500">Team cost <strong className="text-ink-800">${teamCost(game).toFixed(2)}</strong></p>
          )}
          {!express && inLobby(game) && humans.length < 4 && (
            <p className="mt-2 text-xs font-semibold text-gold-700">Needs {4 - humans.length} more player{4 - humans.length === 1 ? '' : 's'} before it can start.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!express && inLobby(game) && (
            <Button size="sm" disabled={busy || humans.length < 4} onClick={() => run(() => startSingleGame(game.id), `${teamName(game)} started.`)}
              title={humans.length < 4 ? 'A team needs all 4 players before it can start' : undefined}>▶ Start</Button>
          )}
          {isLive(game) && !state.paused && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => pauseGame(game.id), 'Paused.')}>Pause</Button>}
          {isLive(game) && state.paused && <Button size="sm" disabled={busy} onClick={() => run(() => resumeGame(game.id), 'Resumed.')}>Resume</Button>}
          {state.phase === 'summary' && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => advanceToNextRound(game.id))}>Skip summary</Button>}
          {canManagePlayers && <Button size="sm" variant="secondary" onClick={() => setOpen(o => !o)}>{open ? 'Hide players' : 'Manage players'}</Button>}
          <Link href={`/admin/game/?id=${game.id}`}><Button size="sm" variant="ghost">Watch →</Button></Link>
          {isLive(game) && (
            <Button size="sm" variant="ghost" disabled={busy}
              onClick={() => { if (confirm(`Restart ${teamName(game)} from round 1? Players stay; all progress is lost.`)) run(() => resetGameValues(game.id), 'Round data reset.'); }}>Reset</Button>
          )}
          <Button size="sm" variant="danger" disabled={busy} aria-label={`Delete ${teamName(game)}`}
            onClick={() => { if (confirm(`Delete ${teamName(game)}? This cannot be undone.`)) run(() => deleteGame(game.id), `${teamName(game)} deleted.`); }}>Delete</Button>
        </div>
      </div>

      {canManagePlayers && open && <PlayerManager game={game} run={run} busy={busy} />}
    </div>
  );
}

function PlayerManager({ game, run, busy }: { game: Game; run: (fn: () => Promise<unknown>, ok?: string) => Promise<void>; busy: boolean }) {
  const free = ROLES.filter(r => !humansOf(game).some(p => p.role === r));
  const [email, setEmail] = useState('');
  const [role, setRole]   = useState<Role | ''>('');
  const chosen = (role || free[0]) as Role | undefined;
  const first = humansOf(game)[0];

  return (
    <div className="mt-4 rounded-xl border border-gold-200 bg-white p-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-600">Players in this team</p>
      <ul className="mb-3 flex flex-col gap-1.5">
        {humansOf(game).length === 0 && <li className="text-sm text-ink-400">No players yet.</li>}
        {humansOf(game).map(p => (
          <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
            <span><strong>{ROLE_LABELS[p.role as Role]}</strong> · {p.name} <span className="text-ink-400">{p.email}</span></span>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => removePlayer(game.id, p.id), `${p.name} removed.`)}>Remove</Button>
          </li>
        ))}
      </ul>
      {free.length > 0 && chosen && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
          e.preventDefault();
          run(() => addPlayerToTeam(game.id, email.trim(), chosen, first?.teamName ?? game.code, first?.teamNumber ?? 1), `${email.trim()} added.`).then(() => setEmail(''));
        }}>
          <label className="flex flex-col text-xs font-semibold text-ink-600">Email
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="player@example.com"
              className="mt-1 h-9 w-56 rounded-lg border-2 border-gold-300 px-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-gold-400" />
          </label>
          <label className="flex flex-col text-xs font-semibold text-ink-600">Role
            <select value={chosen} onChange={e => setRole(e.target.value as Role)}
              className="mt-1 h-9 rounded-lg border-2 border-gold-300 bg-white px-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-gold-400">
              {free.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </label>
          <Button type="submit" size="sm" disabled={busy || !email.trim()}>Add player</Button>
        </form>
      )}
    </div>
  );
}
