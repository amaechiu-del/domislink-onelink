import { validateAuthorizationCallback, pkceChallenge } from './oidc-contract.mjs';

// Server-side adapter: consume must atomically remove a transaction bound to the browser session.
// verifyIdToken must verify signature, issuer, audience, expiry and nonce using trusted JWKS.
export async function completeCallback({ callbackUrl, redirectUri, clientId, issuer, sessionId, consume, exchange, verifyIdToken, now = Date.now() }) {
 const expected = new URL(redirectUri), actual = new URL(callbackUrl);
 if (expected.protocol !== 'https:' || expected.username || expected.password || expected.search || expected.hash || actual.username || actual.password || actual.hash || actual.origin !== expected.origin || actual.pathname !== expected.pathname) throw new Error('Callback mismatch');
 if (!sessionId || actual.searchParams.getAll('state').length !== 1) throw new Error('Missing transaction binding');
 const state = actual.searchParams.get('state');
 if (!state) throw new Error('Missing state');
 const { code } = validateAuthorizationCallback(callbackUrl, state);
 const tx = await consume({ sessionId, state });
 if (!tx || tx.state !== state || tx.clientId !== clientId || tx.redirectUri !== redirectUri || tx.issuer !== issuer || !Number.isFinite(tx.expiresAt) || tx.expiresAt <= now || !tx.nonce) throw new Error('Invalid or expired transaction');
 await pkceChallenge(tx.verifier);
 const tokens = await exchange({ code, clientId, redirectUri, verifier: tx.verifier, issuer });
 if (typeof tokens?.id_token !== 'string') throw new Error('Missing ID token');
 const claims = await verifyIdToken(tokens.id_token, { issuer, audience: clientId, nonce: tx.nonce });
 if (!claims || claims.iss !== issuer || claims.nonce !== tx.nonce || typeof claims.sub !== 'string' || !claims.sub || !Number.isFinite(claims.exp) || claims.exp <= now / 1000 || !(claims.aud === clientId || (Array.isArray(claims.aud) && claims.aud.includes(clientId) && (claims.aud.length === 1 || claims.azp === clientId)))) throw new Error('Invalid identity claims');
 return { subject: claims.sub, tokens };
}
