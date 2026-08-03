"use client";

import { Transaction } from '@mysten/sui/transactions';
import { SUI_CONFIG } from './sui-config';
import type { SuiCoreClient } from './sui-client';
import { parseDonationReceipt, parseTokenFields, type DonationReceipt } from './move-data';

export interface TokenRecord { id: string; campaignId: string; amount: bigint; owner: string }
export type DonationToken = TokenRecord;
export type SgSuiToken = TokenRecord;
export type TransactionExecutor<TResult = unknown> = (transaction: Transaction) => Promise<TResult>;

async function tokensForOwner(client: SuiCoreClient, owner: string, type: string): Promise<TokenRecord[]> {
  const objects = await client.ownedObjects(owner, type);
  return objects.filter((object) => object.json !== null).map((object) => {
    const fields = parseTokenFields(object.json);
    return { id: object.objectId, campaignId: fields.campaignId, amount: fields.amount, owner };
  });
}

export function getDonationTokens(client: SuiCoreClient, address: string): Promise<DonationToken[]> {
  return tokensForOwner(client, address, `${SUI_CONFIG.PACKAGE_ID}::donation_token::DONATION_TOKEN`);
}
export function getSgSuiTokens(client: SuiCoreClient, address: string): Promise<SgSuiToken[]> {
  return tokensForOwner(client, address, `${SUI_CONFIG.PACKAGE_ID}::sg_sui_token::SG_SUI`);
}
export async function getDonationReceipts(client: SuiCoreClient, address: string): Promise<DonationReceipt[]> {
  const objects = await client.ownedObjects(address, `${SUI_CONFIG.PACKAGE_ID}::donation_receipt::DonationReceipt`);
  return objects.filter((object) => object.json !== null).map((object) => parseDonationReceipt(object.objectId, object.json));
}

export async function mintSgSuiTokens(execute: TransactionExecutor, campaignId: string, _ownerCapId: string,
  treasuryId: string, minterCapId: string, amount: bigint, recipient: string): Promise<boolean> {
  const tx = new Transaction();
  const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);
  tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::sg_sui_token::add_funds_and_mint`, arguments: [
    tx.object(treasuryId), tx.object(minterCapId), coin, tx.pure.address(recipient), tx.pure.address(campaignId),
  ] });
  await execute(tx); return true;
}

export async function redeemSgSuiTokens(execute: TransactionExecutor, treasuryId: string, tokenId: string, campaignId: string): Promise<boolean> {
  const tx = new Transaction();
  tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::sg_sui_token::redeem_sg_sui`, arguments: [tx.object(treasuryId), tx.object(tokenId), tx.pure.address(campaignId)] });
  await execute(tx); return true;
}

export async function transferSgSuiTokens(execute: TransactionExecutor, tokenId: string, recipient: string): Promise<boolean> {
  const tx = new Transaction();
  tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::sg_sui_token::transfer_sg_sui`, arguments: [tx.object(tokenId), tx.pure.address(recipient)] });
  await execute(tx); return true;
}

export async function transferDonationToken(execute: TransactionExecutor, tokenId: string, recipient: string): Promise<boolean> {
  const tx = new Transaction();
  tx.setGasBudget(10_000_000);
  tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::donation_token::transfer`, arguments: [tx.object(tokenId), tx.pure.address(recipient)] });
  await execute(tx); return true;
}
