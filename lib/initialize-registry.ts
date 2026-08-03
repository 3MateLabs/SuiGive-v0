import { decodeSuiPrivateKey } from '@mysten/sui/cryptography';
import { fromBase64 } from '@mysten/sui/utils';

const ED25519_FLAG = 0;
const ED25519_SECRET_KEY_LENGTH = 32;

/** Decode current suiprivkey Bech32 values and legacy Sui CLI base64 key exports. */
export function decodeEd25519PrivateKey(value: string): Uint8Array {
  const privateKey = value.trim();
  if (privateKey.startsWith('suiprivkey')) {
    const decoded = decodeSuiPrivateKey(privateKey);
    if (decoded.scheme !== 'ED25519') throw new Error(`Expected an Ed25519 private key, got ${decoded.scheme}`);
    return decoded.secretKey;
  }

  const decoded = fromBase64(privateKey);
  if (decoded.length === ED25519_SECRET_KEY_LENGTH) return decoded;
  if (decoded.length === ED25519_SECRET_KEY_LENGTH + 1) {
    if (decoded[0] !== ED25519_FLAG) throw new Error('Legacy private key is not an Ed25519 key');
    return decoded.slice(1);
  }
  throw new Error(`Invalid Ed25519 private key length: ${decoded.length} bytes`);
}
