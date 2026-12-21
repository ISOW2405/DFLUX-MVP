import crypto from 'node:crypto';
import type { ConnectorCredentials } from './connector.interface';

const ALGORITHM = 'aes-256-gcm';

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function getEncryptionKey(): Buffer {
  const raw = process.env.HUB_ENCRYPTION_KEY;
  if (!raw || raw.length !== 64) {
    throw new Error(
      'HUB_ENCRYPTION_KEY doit contenir exactement 64 caractères hexadécimaux (32 octets).'
    );
  }
  return Buffer.from(raw, 'hex');
}

export function encryptCredentials(
  credentials: ConnectorCredentials
): EncryptedPayload {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const plaintext = JSON.stringify(credentials);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
  };
}

export function decryptCredentials(
  payload: EncryptedPayload
): ConnectorCredentials {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64')),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString('utf8')) as ConnectorCredentials;
}
