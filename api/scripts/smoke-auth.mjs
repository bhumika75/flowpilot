// End-to-end smoke test for the auth flow. Requires the API on :4000.
// Usage: node scripts/smoke-auth.mjs
const BASE = 'http://localhost:4000/api/auth';
const email = `smoke-${Date.now()}@example.com`;
const password = 'SecurePass123!';

let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✅ ${name}${extra ? ' — ' + extra : ''}`);
  } else {
    failed++;
    console.log(`  ❌ ${name}${extra ? ' — ' + extra : ''}`);
  }
}

async function call(path, { method = 'POST', body, token, refresh } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON response */
  }
  return { status: res.status, json, refresh };
}

async function main() {
  console.log(`\nAuth smoke test → ${email}\n`);

  // 1. signup
  const s = await call('/signup', { body: { email, password, name: 'Smoke Tester' } });
  check('signup returns 201 + tokens', s.status === 201 && s.json?.accessToken && s.json?.refreshToken, `HTTP ${s.status}`);
  const firstRefresh = s.json?.refreshToken;

  // 2. duplicate signup rejected
  const dup = await call('/signup', { body: { email, password } });
  check('duplicate signup → 409', dup.status === 409, `HTTP ${dup.status}`);

  // 3. login
  const l = await call('/login', { body: { email, password } });
  check('login returns tokens', l.status === 200 && l.json?.accessToken, `HTTP ${l.status}`);

  // 4. access token works
  const me = await call('/me', { method: 'GET', token: l.json.accessToken });
  check('GET /me with access token', me.status === 200 && me.json?.user?.email === email, `HTTP ${me.status}`);

  // 5. wrong password rejected
  const bad = await call('/login', { body: { email, password: 'wrong-password' } });
  check('wrong password → 401', bad.status === 401, `HTTP ${bad.status}`);

  // 6. refresh rotates the token
  const r = await call('/refresh', { body: { refreshToken: l.json.refreshToken } });
  check('refresh issues a NEW token pair', r.status === 200 && r.json.accessToken !== l.json.accessToken, `HTTP ${r.status}`);

  // 7. old token still valid for one more try? No — it was consumed.
  //    Replaying it must trigger reuse detection and revoke everything.
  const reuse = await call('/refresh', { body: { refreshToken: l.json.refreshToken } });
  check('replayed old token → 401 (reuse detection)', reuse.status === 401, `HTTP ${reuse.status}`);

  // 8. because of reuse detection, the ROTATED token must now be dead too
  const afterReuse = await call('/refresh', { body: { refreshToken: r.json.refreshToken } });
  check('rotated token revoked after reuse', afterReuse.status === 401, `HTTP ${afterReuse.status}`);

  // 9. new login → fresh session survives
  const l2 = await call('/login', { body: { email, password } });
  const r2 = await call('/refresh', { body: { refreshToken: l2.json.refreshToken } });
  check('fresh login + refresh works', r2.status === 200, `HTTP ${r2.status}`);

  // 10. logout revokes that session
  await call('/logout', { body: { refreshToken: r2.json.refreshToken } });
  const afterLogout = await call('/refresh', { body: { refreshToken: r2.json.refreshToken } });
  check('logout revokes the token', afterLogout.status === 401, `HTTP ${afterLogout.status}`);

  // 11. forgot password (mocked email → server console)
  const forgot = await call('/forgot-password', { body: { email } });
  check('forgot-password → 200 (no enumeration)', forgot.status === 200, `HTTP ${forgot.status}`);
  const forgotUnknown = await call('/forgot-password', { body: { email: 'nobody@example.com' } });
  check('forgot-password unknown email → same 200', forgotUnknown.status === 200, `HTTP ${forgotUnknown.status}`);

  // 12. bad reset token rejected
  const badReset = await call('/reset-password', { body: { token: 'deadbeef', password: 'NewPass12345!' } });
  check('invalid reset token → 400', badReset.status === 400, `HTTP ${badReset.status}`);

  // 13. validation: short password rejected
  const weak = await call('/signup', { body: { email: `weak-${Date.now()}@x.com`, password: 'short' } });
  check('short password → 400 validation', weak.status === 400, `HTTP ${weak.status}`);

  // 14. admin route blocked for normal user
  const admin = await call('/admin/users', { method: 'GET', token: r2.json.accessToken });
  check('admin route blocked for user → 403', admin.status === 403 || admin.status === 401, `HTTP ${admin.status}`);

  // 15. malformed JSON → 400 (not 500)
  const res = await fetch(`${BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  check('malformed JSON → 400', res.status === 400, `HTTP ${res.status}`);

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('smoke test crashed:', err);
  process.exit(1);
});
