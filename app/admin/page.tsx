'use client';
import { useEffect, useState } from 'react';
import {
  deleteAllGames, getAllGames, getSessionSettings, startAllGames, subscribeToAllGames, subscribeToSessionSettings,
  updateSessionSettings,
} from '../../lib/api';
import type { Game, SessionSettings } from '../../lib/types';
import { Button, Spinner } from '../../components/ui';
import StatCards from '../../components/portal/StatCards';
import PortalLeaderboard from '../../components/portal/PortalLeaderboard';
import TeamsTable from '../../components/portal/TeamsTable';
import ConfigEditor from '../../components/portal/ConfigEditor';
import SecurityCard from '../../components/portal/SecurityCard';
import { downloadCsv, humansOf, inLobby, isExpress, isLive, resultsCsv, roundsCsv } from '../../components/portal/helpers';

export default function FacilitatorPortal() {
  const [games, setGames]       = useState<Game[] | null>(null);
  const [settings, setSettings] = useState<SessionSettings | null>(null);
  const [busy, setBusy]         = useState(false);
  const [msg, setMsg]           = useState('');

  useEffect(() => {
    getAllGames().then(setGames);
    getSessionSettings().then(setSettings);
    const a = subscribeToAllGames(setGames);
    const b = subscribeToSessionSettings(setSettings);
    return () => { a(); b(); };
  }, []);

  if (!games || !settings) {
    return <div className="flex min-h-[50vh] items-center justify-center"><Spinner className="h-8 w-8 text-gold-500" /></div>;
  }

  const champions   = games.filter(g => !isExpress(g));
  const readyToStart = champions.filter(g => inLobby(g) && humansOf(g).length >= 4).length;
  const incomplete   = champions.filter(g => inLobby(g) && humansOf(g).length < 4).length;
  const live         = games.filter(isLive).length;

  async function action(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); setMsg(ok); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  async function handleStartAll() {
    setBusy(true);
    try {
      const { started, incomplete: skipped } = await startAllGames();
      setMsg(`${started} Champions ${started === 1 ? 'team' : 'teams'} started.` + (skipped ? ` ${skipped} not started: they need 4 players.` : ''));
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-5xl text-lager-900">Facilitator Portal</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink-600">
            {settings.eventName}
            <span className="inline-flex items-center gap-1 rounded-full border border-lager-200 bg-lager-50 px-2 py-0.5 text-xs font-semibold text-lager-700"
              title="The server advances rounds on its own timers; you do not need to keep this page open.">
              <span className={`h-1.5 w-1.5 rounded-full bg-lager-500 ${live ? 'animate-pulse' : ''}`} />
              {live ? `Server clock running · ${live} live` : 'Server clock idle'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="gold" disabled={busy || readyToStart === 0} onClick={handleStartAll}
            title="Starts every Champions team that has all 4 players">
            ▶ Start ready teams{readyToStart ? ` (${readyToStart})` : ''}
          </Button>
          <Button variant="secondary" onClick={() => action(() => updateSessionSettings({ registrationOpen: !settings.registrationOpen }),
            settings.registrationOpen ? 'Champions registration closed.' : 'Champions registration opened.')}>
            {settings.registrationOpen ? 'Close registration' : 'Open registration'}
          </Button>
          <Button variant="danger" disabled={busy || !games.length}
            onClick={() => { if (confirm(`Delete ALL ${games.length} games? Download the results first if you need them. This cannot be undone.`)) action(() => deleteAllGames(), 'All games deleted.'); }}>
            Delete all
          </Button>
        </div>
      </div>

      {msg && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-coast-200 bg-coast-50 px-4 py-3 text-sm text-coast-800">
          {msg}
          <button onClick={() => setMsg('')} aria-label="Dismiss message" className="ml-4 text-coast-500 hover:text-coast-800">✕</button>
        </div>
      )}

      <SecurityCard />
      <StatCards games={games} />

      <div className={`rounded-xl border px-4 py-2 text-sm font-medium ${settings.registrationOpen ? 'border-lager-200 bg-lager-50 text-lager-800' : 'border-label-200 bg-label-50 text-label-800'}`}>
        Champions registration is <strong>{settings.registrationOpen ? 'OPEN' : 'CLOSED'}</strong>
        {settings.registrationOpen ? '.' : ': new Champions players cannot join.'}{' '}
        {incomplete > 0 && <span className="font-semibold">{incomplete} incomplete {incomplete === 1 ? 'team is' : 'teams are'} waiting for players.</span>}
        <span className="text-ink-500"> Express Mode is always open and needs no facilitator.</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3"><PortalLeaderboard games={games} /></div>
        <div className="flex flex-col gap-3 rounded-2xl border border-gold-200 bg-foam p-5 lg:col-span-2">
          <h2 className="text-2xl text-lager-900">Debrief data</h2>
          <p className="text-xs text-ink-500">Download results before deleting games or when a session ends (the server also keeps only the 25 newest finished games).</p>
          <Button variant="secondary" disabled={!games.length} onClick={() => downloadCsv(`beer-game-results-${stamp}.csv`, resultsCsv(games))}>Download team results (CSV)</Button>
          <Button variant="secondary" disabled={!games.some(g => (g.state?.currentRound ?? 0) > 0)} onClick={() => downloadCsv(`beer-game-rounds-${stamp}.csv`, roundsCsv(games))}>Download round-by-round data (CSV)</Button>
          <p className="text-xs text-ink-500">Round data lists orders, shipments, stock and cost per role per round: ready for a bullwhip chart.</p>
        </div>
      </div>

      <TeamsTable games={games} onMessage={setMsg} />
      <ConfigEditor settings={settings} onMessage={setMsg} />
    </main>
  );
}
