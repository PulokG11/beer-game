'use client';
import { useEffect, useState } from 'react';
import { getAdminStatus, updateAdminPassword } from '../../lib/api';
import { Button, Card } from '../ui';

/** Warns while the published default password is in use, and lets the facilitator change it. */
export default function SecurityCard() {
  const [usingDefault, setUsingDefault] = useState<boolean | null>(null);
  const [pw, setPw]       = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy]   = useState(false);
  const [msg, setMsg]     = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { getAdminStatus().then(s => setUsingDefault(s.usingDefaultPassword)).catch(() => setUsingDefault(null)); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw !== confirm) { setMsg({ ok: false, text: 'The two passwords do not match.' }); return; }
    setBusy(true); setMsg(null);
    try {
      await updateAdminPassword(pw);
      setUsingDefault(false); setPw(''); setConfirm('');
      setMsg({ ok: true, text: 'Facilitator password updated. Only a salted hash is stored.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not update the password.' });
    } finally { setBusy(false); }
  }

  return (
    <>
      {usingDefault && (
        <div role="alert" className="rounded-xl border-2 border-label-300 bg-label-50 px-4 py-3 text-sm text-label-800">
          <strong>You are still using the default facilitator password.</strong> It is published in the project README. Set your own below before sharing the player link.
        </div>
      )}
      <Card className="p-5">
        <h2 className="mb-1 text-2xl text-lager-900">Facilitator password</h2>
        <p className="mb-4 text-xs text-ink-500">Checked by the server and stored only as a salted hash. At least 8 characters.</p>
        <form onSubmit={save} className="grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="New password" autoComplete="new-password" aria-label="New password"
            className="h-11 rounded-xl border-2 border-gold-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400" />
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat it" autoComplete="new-password" aria-label="Repeat new password"
            className="h-11 rounded-xl border-2 border-gold-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400" />
          <Button type="submit" disabled={busy || pw.length < 8}>{busy ? 'Saving…' : 'Update'}</Button>
        </form>
        {msg && <p className={`mt-3 text-sm ${msg.ok ? 'text-lager-700' : 'text-label-600'}`} role="status">{msg.text}</p>}
      </Card>
    </>
  );
}
