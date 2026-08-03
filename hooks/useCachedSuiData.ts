"use client";

import useSWR from 'swr';
import { useSuiClient } from '@/hooks/useSuiDApp';

const CACHE_TIME = 5 * 60 * 1000;
const SHORT_CACHE_TIME = 30 * 1000;

export function useCachedCoins(owner: string | undefined, coinType: string) {
  const client = useSuiClient();
  const response = useSWR(owner ? ['coins', owner, coinType] : null,
    () => owner ? client.coins(owner, coinType) : [], { revalidateOnFocus: false, dedupingInterval: SHORT_CACHE_TIME });
  return { coins: response.data ?? [], isLoading: !response.error && !response.data, isError: response.error, refresh: response.mutate };
}

export function useCachedObject(objectId: string | undefined) {
  const client = useSuiClient();
  const response = useSWR(objectId ? ['object', objectId] : null,
    () => objectId ? client.object(objectId) : null, { revalidateOnFocus: false, dedupingInterval: CACHE_TIME });
  return { object: response.data, isLoading: !response.error && !response.data, isError: response.error, refresh: response.mutate };
}

export function useCachedObjects(objectIds: string[] | undefined) {
  const client = useSuiClient();
  const response = useSWR(objectIds?.length ? ['objects', objectIds.join(',')] : null,
    () => objectIds ? client.objects(objectIds) : [], { revalidateOnFocus: false, dedupingInterval: CACHE_TIME });
  return { objects: response.data ?? [], isLoading: !response.error && !response.data, isError: response.error, refresh: response.mutate };
}
