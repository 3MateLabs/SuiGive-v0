import { z } from 'zod';

const decimal = z.union([z.string(), z.number(), z.bigint()]).transform(String).refine((value) => /^\d+$/.test(value), 'expected an unsigned decimal');
const balance = z.union([
  decimal,
  z.object({ value: decimal }),
  z.object({ fields: z.object({ value: decimal }) }),
]).transform((value) => typeof value === 'string' ? value : 'fields' in value ? value.fields.value : value.value);

const campaignFields = z.object({
  name: z.string(),
  description: z.string(),
  image_url: z.string(),
  goal_amount: decimal,
  raised: balance.optional(),
  current_amount: decimal.optional(),
  raised_sgusd: balance.optional(),
  current_amount_sgusd: decimal.optional(),
  deadline: decimal,
  category: z.string(),
  creator: z.string(),
  created_at: decimal,
  backer_count: decimal.optional(),
});

export interface Campaign {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  goalAmount: string;
  currentAmount: string;
  currentAmountSgUSD: string;
  raisedSUI?: string;
  raisedSgUSD?: string;
  backerCount?: number;
  deadline: string;
  category: string;
  creator: string;
  createdAt: string;
}

export function parseCampaign(id: string, json: unknown): Campaign {
  const parsed = campaignFields.safeParse(json);
  if (!parsed.success) throw new Error(`Invalid campaign Move JSON: ${parsed.error.message}`);
  const fields = parsed.data;
  const currentAmount = fields.current_amount ?? fields.raised ?? '0';
  const currentAmountSgUSD = fields.current_amount_sgusd ?? fields.raised_sgusd ?? '0';
  return {
    id,
    name: fields.name,
    description: fields.description,
    imageUrl: fields.image_url,
    goalAmount: fields.goal_amount,
    currentAmount,
    currentAmountSgUSD,
    raisedSUI: currentAmount,
    raisedSgUSD: currentAmountSgUSD,
    deadline: fields.deadline,
    category: fields.category,
    creator: fields.creator,
    createdAt: fields.created_at,
    backerCount: Number(fields.backer_count ?? '0'),
  };
}

const receiptFields = z.object({
  campaign_id: z.string(), donor: z.string(), amount: decimal, timestamp: decimal,
  message: z.string().default(''), is_anonymous: z.boolean(), name: z.string().optional(),
  description: z.string().optional(), url: z.string().optional(), image_url: z.string().optional(),
});

export interface DonationReceipt {
  id: string;
  campaignId: string;
  donor: string;
  amount: string;
  timestamp: string;
  message: string;
  isAnonymous: boolean;
  name?: string;
  description?: string;
  url?: string;
  imageUrl?: string;
}

export function parseDonationReceipt(id: string, json: unknown): DonationReceipt {
  const parsed = receiptFields.safeParse(json);
  if (!parsed.success) throw new Error(`Invalid donation receipt Move JSON: ${parsed.error.message}`);
  const fields = parsed.data;
  return { id, campaignId: fields.campaign_id, donor: fields.donor, amount: fields.amount,
    timestamp: fields.timestamp, message: fields.message, isAnonymous: fields.is_anonymous,
    name: fields.name, description: fields.description, url: fields.url, imageUrl: fields.image_url };
}

const receiptEvent = receiptFields.extend({ receipt_id: z.string() });
export function parseDonationReceiptEvent(json: unknown): DonationReceipt {
  const parsed = receiptEvent.safeParse(json);
  if (!parsed.success) throw new Error(`Invalid donation receipt event JSON: ${parsed.error.message}`);
  return parseDonationReceipt(parsed.data.receipt_id, parsed.data);
}

const tokenFields = z.object({ campaign_id: z.string().default(''), value: decimal });
export function parseTokenFields(json: unknown): { campaignId: string; amount: bigint } {
  const parsed = tokenFields.safeParse(json);
  if (!parsed.success) throw new Error(`Invalid token Move JSON: ${parsed.error.message}`);
  return { campaignId: parsed.data.campaign_id, amount: BigInt(parsed.data.value) };
}

const registryFields = z.object({ campaigns: z.union([
  z.array(z.string()),
  z.object({ fields: z.object({ items: z.array(z.string()) }) }),
]) });
export function parseRegistryCampaignIds(json: unknown): string[] {
  const parsed = registryFields.safeParse(json);
  if (!parsed.success) throw new Error(`Invalid registry Move JSON: ${parsed.error.message}`);
  return Array.isArray(parsed.data.campaigns) ? parsed.data.campaigns : parsed.data.campaigns.fields.items;
}
