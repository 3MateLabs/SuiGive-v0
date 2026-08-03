import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { decodeEd25519PrivateKey } from '../lib/initialize-registry.ts';
import { createdObjectsFromConfirmation } from '../lib/confirmed-objects.ts';

const root = new URL('..', import.meta.url);

function confirmedTransaction() {
  return {
    $kind: 'Transaction',
    Transaction: {
      digest: 'confirmed-digest',
      status: { success: true, error: null },
      effects: {
        changedObjects: [
          { objectId: '0xcreated', idOperation: 'Created', outputOwner: { $kind: 'AddressOwner', AddressOwner: '0xowner' } },
          { objectId: '0xmutated', idOperation: 'None', outputOwner: { $kind: 'AddressOwner', AddressOwner: '0xowner' } },
        ],
      },
      objectTypes: {
        '0xcreated': '0xpackage::donation_receipt::DonationReceipt',
        '0xmutated': '0xpackage::campaign::Campaign',
      },
    },
  };
}

test('confirmation DTO exposes only typed created objects from confirmed effects', () => {
  assert.deepEqual(createdObjectsFromConfirmation(confirmedTransaction()), [
    {
      objectId: '0xcreated',
      type: '0xpackage::donation_receipt::DonationReceipt',
      owner: { $kind: 'AddressOwner', AddressOwner: '0xowner' },
    },
  ]);
});

test('initialization key decoder accepts SDK2 bech32 and legacy base64 Ed25519 formats', () => {
  const raw = Uint8Array.from({ length: 32 }, (_, index) => index + 1);
  assert.deepEqual(decodeEd25519PrivateKey(Buffer.from(raw).toString('base64')), raw);
  assert.deepEqual(decodeEd25519PrivateKey(Buffer.from(Uint8Array.of(0, ...raw)).toString('base64')), raw);
  assert.throws(
    () => decodeEd25519PrivateKey(Buffer.from(Uint8Array.of(1, ...raw)).toString('base64')),
    /Ed25519/,
  );
});

test('wallet setup, registry initialization, DAppKit generic, and script use SDK2 contracts', async () => {
  const [setup, registry, hook, script] = await Promise.all([
    readFile(new URL('app/setup/page.tsx', root), 'utf8'),
    readFile(new URL('lib/sui-campaigns.ts', root), 'utf8'),
    readFile(new URL('hooks/useSuiDApp.tsx', root), 'utf8'),
    readFile(new URL('scripts/initialize-contract.ts', root), 'utf8'),
  ]);

  assert.match(setup, /connection\.account\.address/);
  assert.doesNotMatch(setup, /\bcurrentWallet\b/);
  assert.match(registry, /export async function initializeRegistry/);
  assert.match(registry, /createdObjects/);
  assert.match(hook, /useWalletConnection\(\)/);
  assert.doesNotMatch(registry, /DAppKit<any/);
  assert.match(registry, /DAppKit<Array<'testnet' \| 'mainnet'>, SuiGrpcClient>/);
  assert.match(script, /signAndExecuteTransaction/);
  assert.match(script, /include:\s*\{\s*effects:\s*true,\s*objectTypes:\s*true\s*\}/);
  assert.doesNotMatch(script, /fromB64|effects\.created|\.reference\?\.objectId/);
});
