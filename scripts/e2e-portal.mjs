// Tests for the Facilitator Portal's server features: hashed password, default-password flag,
// login throttle, remove-player. Usage:
//   BASE=https://<function-url> node scripts/e2e-portal.mjs
// WARNING: deletes all games and CHANGES THE FACILITATOR PASSWORD on the target (to 'portal-test-pass-1').
// Run it against a Neon dev branch, never against production.
const BASE = process.env.BASE ?? 'http://localhost:8787';
let PW = process.env.ADMIN_PASSWORD ?? 'beergame2026';
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); };

async function rpc(cmd, args = {}, { pw = null, ip = null } = {}) {
  const r = await fetch(`${BASE}/rpc`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(pw ? { 'x-admin-password': pw } : {}), ...(ip ? { 'x-forwarded-for': ip } : {}) },
    body: JSON.stringify({ cmd, args }),
  });
  return { status: r.status, ...(await r.json()) };
}
const admin = (cmd, args) => rpc(cmd, args, { pw: PW });

await admin('deleteAllGames');

// 1. Login works and the status endpoint reports the default password
ok((await admin('verifyAdmin')).ok, 'facilitator can sign in');
ok((await rpc('adminStatus')).status === 401, 'adminStatus needs the password');
const st = await admin('adminStatus');
ok(st.ok && st.data.usingDefaultPassword === (PW === 'beergame2026'), `default-password flag = ${st.data?.usingDefaultPassword}`);

// 2. Password rules
ok((await admin('updateAdminPassword', { password: 'short' })).status === 400, 'password under 8 characters rejected');
ok((await admin('updateAdminPassword', { password: 'beergame2026' })).status === 400, 'default password cannot be re-chosen');
const NEW = 'portal-test-pass-1';
ok((await admin('updateAdminPassword', { password: NEW })).ok, 'password updated');
ok((await rpc('verifyAdmin', {}, { pw: PW })).status === 401, 'old password no longer works');
PW = NEW;
ok((await admin('verifyAdmin')).ok, 'new password works');
ok((await admin('adminStatus')).data.usingDefaultPassword === false, 'default-password flag cleared');
ok(!JSON.stringify((await rpc('getSessionSettings')).data).includes('portal-test'), 'password never returned to clients');

// 3. Throttle: 8 failures per minute per client, then 429 even for that client's correct password
const ip = '203.0.113.' + Math.floor(Math.random() * 200 + 1);
let last;
for (let i = 0; i < 9; i++) last = await rpc('verifyAdmin', {}, { pw: 'wrong-' + i, ip });
ok(last.status === 429, `9th wrong attempt from one client is throttled (${last.status})`);
ok((await rpc('verifyAdmin', {}, { pw: NEW, ip })).status === 429, 'throttled client is blocked even with the right password');
ok((await admin('verifyAdmin')).ok, 'other clients are unaffected');

// 4. removePlayer: lobby only
const j = await rpc('autoAssignPlayer', { email: 'rp1@x.dev' });
await rpc('autoAssignPlayer', { email: 'rp2@x.dev' });
const gid = j.data.gameId;
const before = (await rpc('getGame', { gameId: gid })).data;
ok(Object.keys(before.players).length === 2, 'two players in the lobby');
ok((await rpc('removePlayer', { gameId: gid, playerId: j.data.playerId })).status === 401, 'removePlayer needs the password');
ok((await admin('removePlayer', { gameId: gid, playerId: j.data.playerId })).ok, 'facilitator removes a player');
const after = (await rpc('getGame', { gameId: gid })).data;
ok(Object.keys(after.players).length === 1, 'player removed from the team');
const again = await rpc('autoAssignPlayer', { email: 'rp1@x.dev' });
ok(again.ok && again.data.gameId === gid, 'removed player can rejoin the same open team');
// add the missing players, start, then removal must be refused
for (const e of ['rp3@x.dev', 'rp4@x.dev']) await rpc('autoAssignPlayer', { email: e });
ok((await admin('startSingleGame', { gameId: gid })).ok, 'full team starts');
const late = await admin('removePlayer', { gameId: gid, playerId: j.data.playerId });
ok(late.status === 409, `cannot remove a player after the game starts (${late.status})`);

// 5. Facilitator adds a player to an incomplete team
const g2 = await rpc('autoAssignPlayer', { email: 'add1@x.dev' });
const first = (await rpc('getGame', { gameId: g2.data.gameId })).data;
const add = await admin('addPlayerToTeam', { gameId: g2.data.gameId, email: 'added@x.dev', role: 'retailer', teamName: Object.values(first.players)[0].teamName, teamNumber: Object.values(first.players)[0].teamNumber });
ok(add.ok, 'facilitator adds a player by email and role');
const g2b = (await rpc('getGame', { gameId: g2.data.gameId })).data;
ok(Object.values(g2b.players).some(p => p.email === 'added@x.dev' && p.role === 'retailer'), 'added player holds the chosen role');

await admin('deleteAllGames');
console.log(`\n${pass} passed, ${fail} failed`);
console.log(`NOTE: the facilitator password on ${BASE} is now '${PW}'.`);
process.exit(fail ? 1 : 0);
