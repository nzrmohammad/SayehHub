import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

function deriveMasterKey(): Buffer {
  // Prefer dedicated TENANT_ENCRYPTION_KEY in production; fall back deterministically from BOT_TOKEN in dev.
  const source = env.TENANT_ENCRYPTION_KEY ?? env.BOT_TOKEN;
  return createHash('sha256').update(source).digest();
}

/**
 * Encrypts sensitive bot tokens using AES-256-GCM (random 12-byte IV + auth tag).
 * Format: `ivHex:tagHex:cipherHex`.
 */
export function encryptSecret(plainText: string): string {
  const key = deriveMasterKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('INVALID_ENCRYPTED_PAYLOAD');
  }
  const [ivHex, tagHex, cipherHex] = parts;
  if (!ivHex || !tagHex || !cipherHex) {
    throw new Error('INVALID_ENCRYPTED_PAYLOAD');
  }
  const key = deriveMasterKey();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskBotToken(token: string): string {
  const colon = token.indexOf(':');
  if (colon <= 0) return '***';
  const idPart = token.slice(0, colon);
  const tail = token.slice(-4);
  return `${idPart}:***${tail}`;
}
