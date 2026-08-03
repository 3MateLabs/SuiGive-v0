import { SuiGrpcClient } from '@mysten/sui/grpc';

export const SUI_GRPC_URLS = {
  testnet: process.env.NEXT_PUBLIC_SUI_TESTNET_GRPC ?? 'https://fullnode.testnet.sui.io:443',
  mainnet: process.env.NEXT_PUBLIC_SUI_MAINNET_GRPC ?? 'https://fullnode.mainnet.sui.io:443',
} as const;

export type SuiNetwork = keyof typeof SUI_GRPC_URLS;
export type JsonFields = Record<string, unknown>;
export interface CoreObject { objectId: string; type: string; json: JsonFields | null }
export interface CoreCoin { coinObjectId: string; balance: string; coinType: string }
export interface CoreEvent { parsedJson: JsonFields | null; type: string; id: { txDigest: string; eventSeq: string } }

type OwnedPage = Awaited<ReturnType<SuiGrpcClient['core']['listOwnedObjects']>>;
type CoinPage = Awaited<ReturnType<SuiGrpcClient['core']['listCoins']>>;
type EventPage = Awaited<ReturnType<SuiGrpcClient['core']['listEvents']>>;

async function collectPages<T>(load: (cursor: string | null) => Promise<{ items: T[]; cursor: string | null; hasNextPage: boolean }>): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;
  while (true) {
    const page = await load(cursor);
    items.push(...page.items);
    if (!page.hasNextPage) return items;
    if (!page.cursor || seen.has(page.cursor)) throw new Error('Provider returned an invalid or repeated cursor');
    seen.add(page.cursor);
    cursor = page.cursor;
  }
}

export class SuiCoreClient {
  readonly grpc: SuiGrpcClient;
  constructor(networkOrClient: SuiNetwork | SuiGrpcClient = 'testnet') {
    this.grpc = typeof networkOrClient === 'string'
      ? new SuiGrpcClient({ network: networkOrClient, baseUrl: SUI_GRPC_URLS[networkOrClient] })
      : networkOrClient;
  }

  async object(id: string): Promise<CoreObject | null> {
    try {
      const { object } = await this.grpc.core.getObject({ objectId: id, include: { json: true } });
      return { objectId: object.objectId, type: object.type, json: object.json ?? null };
    } catch (error) {
      if (error instanceof Error && /not found/i.test(error.message)) return null;
      throw error;
    }
  }

  async objects(ids: string[]): Promise<Array<CoreObject | null>> {
    const { objects } = await this.grpc.core.getObjects({ objectIds: ids, include: { json: true } });
    return objects.map((object) => object instanceof Error ? null : ({ objectId: object.objectId, type: object.type, json: object.json ?? null }));
  }

  async ownedObjects(owner: string, type?: string): Promise<CoreObject[]> {
    return collectPages(async (cursor) => {
      const page: OwnedPage = await this.grpc.core.listOwnedObjects({ owner, type, cursor, include: { json: true } });
      return { items: page.objects.map((object) => ({ objectId: object.objectId, type: object.type, json: object.json ?? null })), cursor: page.cursor, hasNextPage: page.hasNextPage };
    });
  }

  async coins(owner: string, coinType?: string): Promise<CoreCoin[]> {
    return collectPages(async (cursor) => {
      const page: CoinPage = await this.grpc.core.listCoins({ owner, coinType, cursor });
      return { items: page.objects.map((coin) => ({ coinObjectId: coin.objectId, balance: coin.balance, coinType: coin.type })), cursor: page.cursor, hasNextPage: page.hasNextPage };
    });
  }

  async events(eventType: string): Promise<CoreEvent[]> {
    return collectPages(async (cursor) => {
      const page: EventPage = await this.grpc.core.listEvents({ filter: { eventType }, after: cursor });
      return { items: page.events.map((event) => ({ parsedJson: event.json, type: event.eventType,
        id: { txDigest: event.transactionDigest, eventSeq: String(event.eventIndex) } })), cursor: page.endCursor, hasNextPage: page.hasNextPage };
    });
  }
}

export const suiCoreClient = new SuiCoreClient('testnet');
