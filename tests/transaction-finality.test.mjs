import assert from 'node:assert/strict';
import test from 'node:test';
import { executeWithFinality } from '../lib/transaction-finality.ts';

function fixture(overrides = {}) {
  const calls = [];
  const dependencies = {
    sender: '0xabc',
    transaction: { setSender: (sender) => calls.push(`sender:${sender}`) },
    simulate: async () => { calls.push('simulate'); return { success: true }; },
    execute: async () => { calls.push('execute'); return { digest: 'digest-1', success: true }; },
    wait: async (digest) => { calls.push(`wait:${digest}`); return { digest, success: true }; },
    onConfirmed: async () => { calls.push('confirmed'); },
    ...overrides,
  };
  return { calls, dependencies };
}

test('orders sender, simulation, execution, wait, then durable success', async () => {
  const { calls, dependencies } = fixture();
  const result = await executeWithFinality(dependencies);
  assert.equal(result.digest, 'digest-1');
  assert.deepEqual(calls, ['sender:0xabc', 'simulate', 'execute', 'wait:digest-1', 'confirmed']);
});

test('rejects failed simulation before submission', async () => {
  const { calls, dependencies } = fixture({ simulate: async () => { calls.push('simulate'); return { success: false, error: 'abort' }; } });
  await assert.rejects(executeWithFinality(dependencies), /simulation.*abort/i);
  assert.deepEqual(calls, ['sender:0xabc', 'simulate']);
});

test('rejects unsuccessful submission before waiting', async () => {
  const { calls, dependencies } = fixture({ execute: async () => { calls.push('execute'); return { digest: 'digest-1', success: false, error: 'rejected' }; } });
  await assert.rejects(executeWithFinality(dependencies), /submission.*rejected/i);
  assert.deepEqual(calls, ['sender:0xabc', 'simulate', 'execute']);
});

test('rejects failed confirmation and digest mismatch before durable success', async () => {
  const failed = fixture({ wait: async (digest) => { failed.calls.push(`wait:${digest}`); return { digest, success: false, error: 'failed effects' }; } });
  await assert.rejects(executeWithFinality(failed.dependencies), /confirmation.*failed effects/i);
  assert.equal(failed.calls.includes('confirmed'), false);

  const mismatch = fixture({ wait: async (digest) => { mismatch.calls.push(`wait:${digest}`); return { digest: 'other', success: true }; } });
  await assert.rejects(executeWithFinality(mismatch.dependencies), /digest mismatch/i);
  assert.equal(mismatch.calls.includes('confirmed'), false);
});
