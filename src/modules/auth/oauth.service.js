import crypto from 'node:crypto';
import { config } from '../../config/index.js';
import { randomToken, safeEqual } from '../../lib/crypto.js';
import { UnauthorizedError } from '../../lib/errors.js';
import { User } from '../../models/user.model.js';
import { signAccessToken } from './tokens.js';

const { oauth } = config;

/**
 * Starts an authorization-code + PKCE flow. The returned `transaction` must be stored
 * client-side (signed cookie) and handed back to `completeAuthorization`.
 */
export function createAuthorizationRequest(returnTo) {
  const state = randomToken(16);
  const codeVerifier = randomToken(32);
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  const url = new URL(oauth.authorizeUrl);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: oauth.clientId,
    redirect_uri: oauth.redirectUri,
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  }).toString();

  return { url: url.href, transaction: JSON.stringify({ state, codeVerifier, returnTo }) };
}

function parseTransaction(raw) {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function exchangeCode(code, codeVerifier) {
  const response = await fetch(oauth.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: oauth.redirectUri,
      client_id: oauth.clientId,
      client_secret: oauth.clientSecret,
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new UnauthorizedError('Could not complete sign-in with the identity provider');
  }
  return response.json();
}

async function fetchProfile(accessToken) {
  const response = await fetch(oauth.userInfoUrl, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new UnauthorizedError('Could not load your profile from the identity provider');
  }
  return response.json();
}

async function findOrLinkUser(profile) {
  const linked = await User.findOne({
    'oauth.provider': oauth.provider,
    'oauth.subject': profile.sub,
  });
  if (linked) return linked;

  const user = await User.findOne({ email: String(profile.email).toLowerCase() });
  if (!user) {
    throw new UnauthorizedError(
      'No Ledgerline account matches this identity. Ask your admin for an invite.',
    );
  }

  user.oauth = { provider: oauth.provider, subject: profile.sub };
  await user.save();
  return user;
}

export async function completeAuthorization({ code, state, transaction }) {
  const tx = parseTransaction(transaction);
  if (!tx || !safeEqual(tx.state, state)) {
    throw new UnauthorizedError('Sign-in session expired. Please try again.');
  }

  const tokens = await exchangeCode(code, tx.codeVerifier);
  const profile = await fetchProfile(tokens.access_token);
  const user = await findOrLinkUser(profile);

  user.lastLoginAt = new Date();
  await user.save();
  return { accessToken: signAccessToken(user), returnTo: tx.returnTo };
}
