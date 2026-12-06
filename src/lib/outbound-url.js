import dns from 'node:dns/promises';
import net from 'node:net';
import { BadRequestError } from './errors.js';

const BLOCKED_IPV4 = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
];

const BLOCKED_IPV6 = [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
];

// IPv4 rules also match IPv4-mapped IPv6 addresses (::ffff:a.b.c.d).
const blockList = new net.BlockList();
BLOCKED_IPV4.forEach(([address, prefix]) => blockList.addSubnet(address, prefix, 'ipv4'));
BLOCKED_IPV6.forEach(([address, prefix]) => blockList.addSubnet(address, prefix, 'ipv6'));

function isBlocked({ address, family }) {
  return blockList.check(address, family === 6 ? 'ipv6' : 'ipv4');
}

/**
 * Validates that a user-supplied URL is plain HTTP(S) and points at a public address.
 * Returns the parsed URL.
 */
export async function assertPublicHttpUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BadRequestError('Enter a valid URL');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BadRequestError('Only http and https URLs are supported');
  }
  if (url.username || url.password) {
    throw new BadRequestError('URLs with credentials are not supported');
  }

  const hostname = url.hostname.replace(/^\[(.*)\]$/, '$1');
  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new BadRequestError(`Could not resolve ${hostname}`);
  }

  if (addresses.length === 0 || addresses.some(isBlocked)) {
    throw new BadRequestError('URL must point to a public address');
  }
  return url;
}
