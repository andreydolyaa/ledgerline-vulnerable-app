import { hmacSha256, safeEqual } from '../../lib/crypto.js';

export const SIGNATURE_HEADER = 'payments-signature';
const TOLERANCE_SECONDS = 300;

/** Parses `t=<unix seconds>,v1=<hex>[,v1=<hex>...]`. */
export function parseSignatureHeader(header = '') {
  const pairs = header.split(',').map((part) => part.trim().split('='));
  return {
    timestamp: Number(pairs.find(([key]) => key === 't')?.[1]),
    signatures: pairs.filter(([key]) => key === 'v1').map(([, value]) => value),
  };
}

export function verifySignature({ payload, header, secret, now = Date.now() }) {
  const { timestamp, signatures } = parseSignatureHeader(header);
  if (!Number.isFinite(timestamp) || Math.abs(now / 1000 - timestamp) > TOLERANCE_SECONDS) {
    return false;
  }

  const expected = hmacSha256(secret, `${timestamp}.${payload}`);
  return signatures.every((signature) => safeEqual(signature, expected));
}
