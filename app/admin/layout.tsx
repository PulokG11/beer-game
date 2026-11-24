'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clearAdminSession, hasAdminSession, loginAdmin, setAdminSession } from '../../lib/api';
import { withBase } from '../../lib/config';
import { Button, Spinner } from '../../components/ui';
import { CapEmblem, Logo } from '../../components/Brand';

// The facilitator password is checked by the game server (only a hash is stored), kept for this
// browser tab only, and sent as a header. This layout gates every /admin page.

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const [checked, setChecked] = useState(false);
  const [authed, setAuthed]   = useState(false);
  const [input, setInput]     = useState('');
  const [error, setError]     = useState('');
  const [busy, setBusy]       = useState(false);

  useEffect(() => { setAuthed(hasAdminSession()); setChecked(true); }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await loginAdmin(input);
    if (res.ok) { setAdminSession(input.trim()); setAuthed(true); setError(''); }
    else { setError(res.error === 'Incorrect admin password' ? 'Incorrect password. Please try again.' : res.error); setInput(''); }
    setBusy(false);
  }

  if (!checked) return null;

  if (!authed) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="label-card w-full max-w-sm p-8">
          <div className="mb-6 text-center">
            <div className="mb-3 flex justify-center"><CapEmblem size={64} /></div>
            <h1 className="text-4xl text-lager-900">Facilitator Portal</h1>
            <p className="mt-1 text-sm text-ink-600">Enter the facilitator password to continue.</p>
          </div>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <input
              type="password" value={input} onChange={e => setInput(e.target.value)}
              placeholder="Password" autoFocus autoComplete="current-password" aria-label="Facilitator password"
              className="h-11 rounded-xl border-2 border-gold-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400"
            />
            {error && <p className="text-center text-sm text-label-600" role="alert">{error}</p>}
            <Button type="submit" variant="gold" size="lg" disabled={busy || !input.trim()} className="w-full">
              {busy ? <><Spinner className="h-4 w-4" /> Checking…</> : 'Enter portal'}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-ink-500">
            <a href={withBase('/')} className="underline hover:text-lager-800">← Back to the player site</a>
          </p>
        </div>
      </main>
    );
  }

  const nav = [
    { href: '/admin/', label: 'Dashboard', active: pathname.replace(/\/$/, '') === '/admin' || pathname.includes('/admin/game') },
    { href: '/observer/', label: 'Live board', active: false },
  ];

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-20 border-b-4 border-gold-400 bg-lager-900 text-foam shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin/" className="flex items-center gap-3">
            <Logo size={34} tone="light" />
            <span className="chip hidden sm:inline-flex">Facilitator Portal</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold" aria-label="Portal">
            {nav.map(n => (
              <Link key={n.href} href={n.href}
                className={`rounded-lg px-3 py-1.5 transition-colors ${n.active ? 'bg-gold-400 text-lager-950' : 'text-lager-100 hover:bg-lager-700'}`}>
                {n.label}
              </Link>
            ))}
            <a href={withBase('/')} className="rounded-lg px-3 py-1.5 text-lager-100 hover:bg-lager-700">Player site</a>
          </nav>
          <button
            onClick={() => { clearAdminSession(); setAuthed(false); setInput(''); }}
            className="ml-auto rounded-lg px-3 py-1.5 text-sm font-semibold text-gold-200 hover:bg-lager-700"
          >
            Lock portal
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}
