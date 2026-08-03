import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCampaign, parseDonationReceipt, parseDonationReceiptEvent } from '../lib/move-data.ts';

test('parses typed campaign Move JSON including nested balances', () => {
  const campaign = parseCampaign('0x1', {
    name: 'Water', description: 'Clean water', image_url: '/water.png', goal_amount: '100',
    raised: { value: '40' }, raised_sgusd: { fields: { value: '2' } }, deadline: '9',
    category: 'Community', creator: '0x2', created_at: '3', backer_count: '4',
  });
  assert.deepEqual(campaign, {
    id: '0x1', name: 'Water', description: 'Clean water', imageUrl: '/water.png', goalAmount: '100',
    currentAmount: '40', currentAmountSgUSD: '2', raisedSUI: '40', raisedSgUSD: '2',
    deadline: '9', category: 'Community', creator: '0x2', createdAt: '3', backerCount: 4,
  });
});

test('rejects malformed Move JSON instead of fabricating values', () => {
  assert.throws(() => parseCampaign('0x1', { name: 'missing fields' }), /campaign/i);
  assert.throws(() => parseDonationReceipt('0x1', { amount: {} }), /receipt/i);
});

test('parses receipt objects and events with exact public shape', () => {
  const fields = { campaign_id: '0xc', donor: '0xd', amount: '7', timestamp: '8', message: '', is_anonymous: false };
  assert.equal(parseDonationReceipt('0xr', fields).id, '0xr');
  assert.equal(parseDonationReceiptEvent({ ...fields, receipt_id: '0xr' }).campaignId, '0xc');
});
