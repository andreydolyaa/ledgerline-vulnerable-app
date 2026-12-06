// Minimal OAuth 2.0 / OIDC-style identity provider for local development.
// Anyone can sign in with any email address, like a public consumer IdP.
// Supports the authorization-code flow with PKCE (S256).

import crypto from 'node:crypto';
import http from 'node:http';

const {
  PORT = 4001,
  CLIENT_ID = 'ledgerline',
  CLIENT_SECRET = 'ledgerline-oauth-secret',
  REDIRECT_URI = 'http://localhost:3000/api/v1/auth/oauth/callback',
} = process.env;

const CODE_TTL_MS = 60_000;
const TOKEN_TTL_MS = 60 * 60_000;

const codes = new Map();
const accessTokens = new Map();
const accounts = new Map();

const randomId = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string';
  res.writeHead(status, {
    'content-type': isJson ? 'application/json' : 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function readForm(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

function getAccount(email, name, emailVerified) {
  const key = email.toLowerCase();
  if (!accounts.has(key)) {
    accounts.set(key, {
      sub: `mockid|${crypto.createHash('sha256').update(key).digest('hex').slice(0, 20)}`,
      email: key,
      name,
      email_verified: emailVerified,
    });
  }
  return accounts.get(key);
}

function validateAuthorizeParams(params) {
  if (params.get('client_id') !== CLIENT_ID) return 'Unknown client_id';
  if (params.get('redirect_uri') !== REDIRECT_URI) return 'redirect_uri is not registered';
  if (params.get('response_type') !== 'code') return 'Only response_type=code is supported';
  if (params.get('code_challenge_method') !== 'S256' || !params.get('code_challenge')) {
    return 'PKCE with S256 is required';
  }
  return null;
}

function renderLogin(params) {
  const hidden = [...params]
    .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}">`)
    .join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>MockID · Sign in</title>
<style>
  body { font-family: system-ui, sans-serif; background: #f5f3ff; display: grid; place-items: center; min-height: 100vh; margin: 0; }
  form { background: #fff; padding: 32px; border-radius: 12px; box-shadow: 0 8px 30px #0001; width: 320px; display: grid; gap: 12px; }
  input[type=email], input[type=text] { padding: 8px; border: 1px solid #ccc; border-radius: 6px; }
  button { padding: 10px; border: 0; border-radius: 6px; background: #7c3aed; color: #fff; font-weight: 600; cursor: pointer; }
  small { color: #666; }
</style></head>
<body>
  <form method="post" action="/authorize">
    <h2>Sign in with MockID</h2>
    <small>Any email works. New emails create a MockID account.</small>
    <label>Email <input type="email" name="email" required></label>
    <label>Name <input type="text" name="name" value="MockID User"></label>
    <label><input type="checkbox" name="email_verified" value="true"> I confirmed this email</label>
    ${hidden}
    <button type="submit">Continue</button>
  </form>
</body></html>`;
}

async function handleAuthorizeSubmit(req, res) {
  const form = await readForm(req);
  const error = validateAuthorizeParams(form);
  if (error) return send(res, 400, { error: 'invalid_request', error_description: error });

  const email = form.get('email')?.trim();
  if (!email)
    return send(res, 400, { error: 'invalid_request', error_description: 'email is required' });

  const account = getAccount(
    email,
    form.get('name') || email,
    form.get('email_verified') === 'true',
  );
  const code = randomId();
  codes.set(code, {
    sub: account.sub,
    challenge: form.get('code_challenge'),
    redirectUri: form.get('redirect_uri'),
    expiresAt: Date.now() + CODE_TTL_MS,
  });

  const redirect = new URL(form.get('redirect_uri'));
  redirect.searchParams.set('code', code);
  if (form.get('state')) redirect.searchParams.set('state', form.get('state'));
  send(res, 302, '', { location: redirect.href });
}

async function handleToken(req, res) {
  const form = await readForm(req);
  if (form.get('client_id') !== CLIENT_ID || form.get('client_secret') !== CLIENT_SECRET) {
    return send(res, 401, { error: 'invalid_client' });
  }
  if (form.get('grant_type') !== 'authorization_code') {
    return send(res, 400, { error: 'unsupported_grant_type' });
  }

  const grant = codes.get(form.get('code'));
  codes.delete(form.get('code'));
  if (!grant || grant.expiresAt < Date.now() || grant.redirectUri !== form.get('redirect_uri')) {
    return send(res, 400, { error: 'invalid_grant' });
  }

  const verifier = form.get('code_verifier') ?? '';
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  if (challenge !== grant.challenge) {
    return send(res, 400, {
      error: 'invalid_grant',
      error_description: 'PKCE verification failed',
    });
  }

  const accessToken = randomId(32);
  accessTokens.set(accessToken, { sub: grant.sub, expiresAt: Date.now() + TOKEN_TTL_MS });
  send(res, 200, {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: TOKEN_TTL_MS / 1000,
    scope: 'openid email profile',
  });
}

function handleUserInfo(req, res) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  const session = accessTokens.get(token);
  if (!session || session.expiresAt < Date.now()) {
    return send(res, 401, { error: 'invalid_token' });
  }
  const account = [...accounts.values()].find((a) => a.sub === session.sub);
  send(res, 200, account);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (req.method === 'GET' && url.pathname === '/healthz')
      return send(res, 200, { status: 'ok' });
    if (req.method === 'GET' && url.pathname === '/authorize') {
      const error = validateAuthorizeParams(url.searchParams);
      if (error) return send(res, 400, { error: 'invalid_request', error_description: error });
      return send(res, 200, renderLogin(url.searchParams));
    }
    if (req.method === 'POST' && url.pathname === '/authorize')
      return await handleAuthorizeSubmit(req, res);
    if (req.method === 'POST' && url.pathname === '/token') return await handleToken(req, res);
    if (req.method === 'GET' && url.pathname === '/userinfo') return handleUserInfo(req, res);
    send(res, 404, { error: 'not_found' });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: 'server_error' });
  }
});

server.listen(PORT, () => console.log(`MockID listening on :${PORT}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
