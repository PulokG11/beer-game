'use client';
import { useEffect, useState } from 'react';
import { DEFAULT_CONFIG, type GameConfig, type SessionSettings } from '../../lib/types';
import { updateSessionSettings } from '../../lib/api';
import { Button, Card, Input } from '../ui';

const num = (v: string) => (v.trim() === '' ? NaN : Number(v));

/** Event name and default game configuration. Applies to teams created after saving. */
export default function ConfigEditor({ settings, onMessage }: { settings: SessionSettings; onMessage: (m: string) => void }) {
  const cur = settings.gameConfig ?? DEFAULT_CONFIG;
  const [eventName, setEventName] = useState(settings.eventName);
  const [rounds, setRounds]   = useState(String(cur.totalRounds));
  const [orderT, setOrderT]   = useState(String(cur.orderTimerSeconds));
  const [sumT, setSumT]       = useState(String(cur.summaryTimerSeconds));
  const [hold, setHold]       = useState(String(cur.holdingCostPerUnit));
  const [back, setBack]       = useState(String(cur.backlogCostPerUnit));
  const [auto, setAuto]       = useState(cur.autoAdvanceSummary);
  const [demand, setDemand]   = useState(cur.demandSchedule.join(', '));
  const [saving, setSaving]   = useState(false);

  // Re-sync when settings change elsewhere (live update)
  useEffect(() => {
    const c = settings.gameConfig ?? DEFAULT_CONFIG;
    setEventName(settings.eventName); setRounds(String(c.totalRounds)); setOrderT(String(c.orderTimerSeconds));
    setSumT(String(c.summaryTimerSeconds)); setHold(String(c.holdingCostPerUnit)); setBack(String(c.backlogCostPerUnit));
    setAuto(c.autoAdvanceSummary); setDemand(c.demandSchedule.join(', '));
  }, [settings]);

  const schedule = demand.split(',').map(s => parseInt(s.trim(), 10));
  const nRounds  = num(rounds);
  const scheduleBad = schedule.some(n => Number.isNaN(n) || n < 0);
  const lenOk = !scheduleBad && schedule.length === nRounds;
  const valid = lenOk && Number.isInteger(nRounds) && nRounds >= 1 && nRounds <= 52
    && num(orderT) >= 5 && num(sumT) >= 1 && num(hold) >= 0 && num(back) >= 0;

  async function save() {
    setSaving(true);
    try {
      const gameConfig: GameConfig = {
        totalRounds: nRounds, holdingCostPerUnit: num(hold), backlogCostPerUnit: num(back),
        demandSchedule: schedule, orderTimerSeconds: num(orderT), summaryTimerSeconds: num(sumT), autoAdvanceSummary: auto,
      };
      await updateSessionSettings({ eventName: eventName.trim() || 'Beer Game', gameConfig });
      onMessage('Settings saved. They apply to teams created from now on.');
    } catch (e) { onMessage(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  }

  const field = (label: string, value: string, set: (v: string) => void, step = 1) => (
    <Input label={label} type="number" step={step} min={0} value={value} onChange={e => set(e.target.value)} />
  );

  return (
    <Card className="p-5">
      <details>
        <summary className="cursor-pointer list-none">
          <span className="flex items-center justify-between">
            <span className="text-2xl font-display tracking-wide text-lager-900">Event &amp; game settings</span>
            <span className="text-xs font-semibold text-ink-500">Show / hide</span>
          </span>
        </summary>
        <p className="mb-4 mt-1 text-xs text-ink-500">Applies to new teams only; games already running keep the settings they started with.</p>
        <div className="mb-4 max-w-sm"><Input label="Event name" value={eventName} maxLength={100} onChange={e => setEventName(e.target.value)} /></div>
        <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {field('Total rounds', rounds, setRounds)}
          {field('Order timer (s)', orderT, setOrderT)}
          {field('Summary timer (s)', sumT, setSumT)}
          {field('Holding cost / unit ($)', hold, setHold, 0.1)}
          {field('Backlog cost / unit ($)', back, setBack, 0.1)}
        </div>
        <label className="mb-1 block text-sm font-medium text-ink-700">Customer demand per round (comma-separated)</label>
        <textarea rows={2} value={demand} onChange={e => setDemand(e.target.value)} aria-label="Demand schedule"
          className={`w-full resize-none rounded-xl border-2 px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-gold-400 ${scheduleBad ? 'border-label-300' : lenOk ? 'border-gold-300' : 'border-gold-500'}`} />
        <p className={`mb-4 mt-1 text-xs ${scheduleBad ? 'text-label-600' : lenOk ? 'text-ink-500' : 'text-gold-700'}`}>
          {scheduleBad ? 'Use whole numbers separated by commas.'
            : lenOk ? `${schedule.length} rounds. Starting stock is ${3 * schedule[0]} (3 × the first demand).`
            : `${schedule.length} values entered; need exactly ${Number.isNaN(nRounds) ? '?' : nRounds} (one per round).`}
        </p>
        <label className="mb-4 flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} className="h-4 w-4 accent-lager-700" />
          Advance round summaries automatically (turning this off can stall a game)
        </label>
        <Button onClick={save} disabled={saving || !valid}>{saving ? 'Saving…' : 'Save settings'}</Button>
      </details>
    </Card>
  );
}
