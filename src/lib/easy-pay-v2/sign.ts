import crypto from 'crypto';

const DEFAULT_TIMESTAMP_SKEW_SECONDS = 300;

function compareAscii(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function toPem(value: string, label: 'PRIVATE KEY' | 'PUBLIC KEY'): string {
  if (value.includes('BEGIN')) return value;
  const body = value.replace(/\s+/g, '');
  const lines = body.match(/.{1,64}/g)?.join('\n') ?? body;
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`;
}

function normalizePrivateKey(privateKey: string): string {
  return toPem(privateKey, 'PRIVATE KEY');
}

function normalizePublicKey(publicKey: string): string {
  return toPem(publicKey, 'PUBLIC KEY');
}

function isSignableValue(value: unknown): value is string | number | boolean {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return false;
  if (Buffer.isBuffer(value)) return false;
  const valueType = typeof value;
  return valueType === 'string' || valueType === 'number' || valueType === 'boolean';
}

export function buildSignContent(params: Record<string, unknown>): string {
  return Object.entries(params)
    .filter(([key, value]) => key !== 'sign' && key !== 'sign_type' && isSignableValue(value))
    .sort(([a], [b]) => compareAscii(a, b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');
}

export function signWithPrivateKey(content: string, privateKey: string): string {
  return crypto.sign('RSA-SHA256', Buffer.from(content, 'utf-8'), normalizePrivateKey(privateKey)).toString('base64');
}

export function verifyWithPublicKey(content: string, signature: string, publicKey: string): boolean {
  try {
    return crypto.verify(
      'RSA-SHA256',
      Buffer.from(content, 'utf-8'),
      normalizePublicKey(publicKey),
      Buffer.from(signature, 'base64'),
    );
  } catch {
    return false;
  }
}

export function assertTimestampValid(
  timestamp: string | undefined,
  label: string,
  maxSkewSeconds = DEFAULT_TIMESTAMP_SKEW_SECONDS,
): void {
  if (!timestamp) {
    throw new Error(`${label} missing timestamp`);
  }

  const ts = Number(timestamp);
  if (!Number.isInteger(ts) || ts <= 0) {
    throw new Error(`${label} invalid timestamp`);
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > maxSkewSeconds) {
    throw new Error(`${label} timestamp expired`);
  }
}
