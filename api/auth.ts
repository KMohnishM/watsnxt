import crypto from 'node:crypto';

const THIRTY_DAYS_SEC = 30 * 24 * 60 * 60;

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEON_REALTIME_SECRET ||
    'watsnxt-default-dev-secret-change-in-prod'
  );
}

export function getExpectedPassword(): string {
  return process.env.ACCESS_PASSWORD || 'watsnxt123';
}

export function verifyPassword(input: string): boolean {
  const expected = getExpectedPassword();
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function base64UrlEncode(buf: Buffer | string): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str: string): Buffer {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

export function signToken(): { token: string; expiresAt: string } {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + THIRTY_DAYS_SEC;
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({ sub: 'owner', iat: now, exp }));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', getSecret()).update(`${header}.${payload}`).digest()
  );
  return {
    token: `${header}.${payload}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [header, payload, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getSecret()).update(`${header}.${payload}`).digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const decoded = JSON.parse(base64UrlDecode(payload).toString('utf8')) as { exp?: number };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}
