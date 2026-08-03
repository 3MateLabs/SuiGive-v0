"use client";

import { useCallback, useRef } from 'react';
import { useCurrentWallet, useSuiClient } from '@/hooks/useSuiDApp';
import { getAllCampaigns, getCampaignDetails, isGoalReached, type Campaign } from '../lib/sui-campaigns';
import { useTransactionExecution } from './useTransactionExecution';
import { useGlobalCampaigns, useStore } from '../lib/store';

function errorMessage(error: unknown): string { return error instanceof Error ? error.message : String(error); }

export function useSuiCampaigns() {
  const wallet = useCurrentWallet();
  const client = useSuiClient();
  const global = useGlobalCampaigns();
  const transactions = useTransactionExecution();
  const pendingCampaigns = useRef<Record<string, Promise<Campaign | null>>>({});

  const refreshCampaigns = async (forceRefresh = false): Promise<Campaign[]> => {
    if (!forceRefresh && !global.shouldRefetch()) return global.campaigns;
    global.setLoading(true); global.setError(null);
    try {
      const campaigns = await getAllCampaigns(client);
      global.setCampaigns(campaigns);
      return campaigns;
    } catch (error) {
      global.setError(errorMessage(error));
      return [];
    } finally { global.setLoading(false); }
  };

  const afterMutation = <T,>(operation: Promise<T>): Promise<T> => operation.then((result) => {
    global.invalidateCache(); useStore.getState().setForceRefresh(true); return result;
  });

  const campaignDetails = useCallback((campaignId: string): Promise<Campaign | null> => {
    const existing = pendingCampaigns.current[campaignId];
    if (existing) return existing;
    const request = getCampaignDetails(client, campaignId).finally(() => { delete pendingCampaigns.current[campaignId]; });
    pendingCampaigns.current[campaignId] = request;
    return request;
  }, [client]);

  return {
    campaigns: global.campaigns,
    loading: global.isLoading || transactions.isPending,
    error: global.error,
    connected: wallet.isConnected,
    wallet,
    refreshCampaigns,
    createCampaign: (name: string, description: string, imageUrl: string, goalAmount: number, deadline: number, category: string) =>
      afterMutation(transactions.createCampaign(name, description, imageUrl, goalAmount, deadline, category)),
    donate: (campaignId: string, amount: number, message = '', anonymous = false) => afterMutation(transactions.donate(campaignId, amount, message, anonymous)),
    donateSgUSD: (campaignId: string, coinObjectId: string, amount: number, message = '', anonymous = false) =>
      afterMutation(transactions.donateSgUSD(campaignId, coinObjectId, amount, message, anonymous)),
    withdrawFunds: (campaignId: string, capabilityId: string) => afterMutation(transactions.withdrawFunds(campaignId, capabilityId)),
    getCampaignDetails: campaignDetails,
    isGoalReached: useCallback((campaignId: string) => isGoalReached(client, campaignId), [client]),
  };
}
