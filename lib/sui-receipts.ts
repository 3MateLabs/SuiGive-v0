"use client";

import { SUI_CONFIG } from './sui-config';
import type { SuiCoreClient } from './sui-client';
import { parseDonationReceipt, parseDonationReceiptEvent, type DonationReceipt } from './move-data';

export type { DonationReceipt } from './move-data';

const receiptType = `${SUI_CONFIG.PACKAGE_ID}::donation_receipt::DonationReceipt`;
const receiptEventType = `${SUI_CONFIG.PACKAGE_ID}::donation_receipt::DonationReceiptCreated`;

export async function getUserDonationReceipts(client: SuiCoreClient, userAddress: string): Promise<DonationReceipt[]> {
  const objects = await client.ownedObjects(userAddress, receiptType);
  return objects.filter((object) => object.json !== null).map((object) => parseDonationReceipt(object.objectId, object.json));
}

export async function getDonationReceiptDetails(client: SuiCoreClient, receiptId: string): Promise<DonationReceipt | null> {
  const object = await client.object(receiptId);
  return object?.json ? parseDonationReceipt(object.objectId, object.json) : null;
}

export async function getCampaignDonationReceipts(client: SuiCoreClient, campaignId: string): Promise<DonationReceipt[]> {
  const events = await client.events(receiptEventType);
  return events
    .filter((event) => event.parsedJson !== null)
    .map((event) => parseDonationReceiptEvent(event.parsedJson))
    .filter((receipt) => receipt.campaignId === campaignId);
}
