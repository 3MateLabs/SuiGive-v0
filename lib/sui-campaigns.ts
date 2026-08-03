"use client";

import type { DAppKit } from '@mysten/dapp-kit-core';
import type { SuiGrpcClient } from '@mysten/sui/grpc';
import { Transaction } from '@mysten/sui/transactions';
import type { SuiCoreClient } from './sui-client';
import { parseCampaign, parseRegistryCampaignIds, type Campaign } from './move-data';
import { SUI_CONFIG } from './sui-config';
import { executeSuiTransaction } from './sui-transaction';

export type { Campaign } from './move-data';

export async function getAllCampaigns(client: SuiCoreClient): Promise<Campaign[]> {
  const registry = await client.object(SUI_CONFIG.REGISTRY_ID);
  if (!registry?.json) return [];
  const ids = parseRegistryCampaignIds(registry.json);
  const objects = await client.objects(ids);
  const campaigns: Campaign[] = [];
  for (let index = 0; index < objects.length; index += 1) {
    const object = objects[index];
    if (!object?.json) continue;
    campaigns.push(parseCampaign(object.objectId, object.json));
  }
  return campaigns;
}

export async function getCampaignDetails(client: SuiCoreClient, campaignId: string): Promise<Campaign | null> {
  const object = await client.object(campaignId);
  return object?.json ? parseCampaign(object.objectId, object.json) : null;
}

export async function isGoalReached(client: SuiCoreClient, campaignId: string): Promise<boolean> {
  const campaign = await getCampaignDetails(client, campaignId);
  return campaign ? BigInt(campaign.currentAmount) >= BigInt(campaign.goalAmount) : false;
}

export async function initializeRegistry(
  dAppKit: DAppKit<Array<'testnet' | 'mainnet'>, SuiGrpcClient>,
  client: SuiCoreClient,
  sender: string,
): Promise<string> {
  const transaction = new Transaction();
  transaction.moveCall({
    target: `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::initialize_registry`,
  });

  const confirmation = await executeSuiTransaction(dAppKit, client.grpc, sender, transaction);
  const registryType = `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::Registry`;
  const registry = confirmation.createdObjects.find((object) => object.type === registryType);
  if (!registry) throw new Error(`Confirmed transaction ${confirmation.digest} did not create a ${registryType}`);
  return registry.objectId;
}
