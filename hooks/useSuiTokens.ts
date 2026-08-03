"use client";

import { useCallback, useEffect, useState } from 'react';
import { useCurrentAccount, useCurrentWallet, useSuiClient } from '@/hooks/useSuiDApp';
import { toast } from 'react-hot-toast';
import { getDonationTokens, getSgSuiTokens, transferDonationToken, mintSgSuiTokens,
  redeemSgSuiTokens, transferSgSuiTokens, type DonationToken, type SgSuiToken } from '@/lib/sui-tokens';
import { useTransactionExecution } from './useTransactionExecution';

function message(error: unknown): string { return error instanceof Error ? error.message : String(error); }

export function useSuiTokens() {
  const client = useSuiClient();
  const wallet = useCurrentWallet();
  const account = useCurrentAccount();
  const { executeTransaction } = useTransactionExecution();
  const [donationTokens, setDonationTokens] = useState<DonationToken[]>([]);
  const [sgSuiTokens, setSgSuiTokens] = useState<SgSuiToken[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isWalletConnected = wallet.isConnected && account !== null;

  const fetchUserTokens = useCallback(async () => {
    if (!account) { setError('Wallet not connected'); return; }
    setLoading(true); setError(null);
    try {
      const [donations, sgSui] = await Promise.all([getDonationTokens(client, account.address), getSgSuiTokens(client, account.address)]);
      setDonationTokens(donations); setSgSuiTokens(sgSui);
    } catch (cause) { setError(message(cause)); } finally { setLoading(false); }
  }, [account, client]);

  useEffect(() => { if (isWalletConnected) void fetchUserTokens(); }, [fetchUserTokens, isWalletConnected]);

  const run = async (label: string, operation: () => Promise<boolean>): Promise<boolean> => {
    if (!isWalletConnected) { toast.error('Please connect your wallet first'); return false; }
    setLoading(true); toast.loading(`${label}...`, { id: label });
    try {
      await operation();
      toast.success(`${label} successful`, { id: label });
      await fetchUserTokens();
      return true;
    } catch (cause) { toast.error(message(cause), { id: label }); return false; } finally { setLoading(false); }
  };

  return {
    donationTokens, sgSuiTokens, loading, error, isWalletConnected, fetchUserTokens,
    transferDonationTokenToAddress: (tokenId: string, recipient: string) =>
      run('Token transfer', () => transferDonationToken(executeTransaction, tokenId, recipient)),
    mintSgSuiTokensFromCampaign: (campaignId: string, ownerCapId: string, treasuryId: string, minterCapId: string, amount: bigint, recipient: string) =>
      run('Token mint', () => mintSgSuiTokens(executeTransaction, campaignId, ownerCapId, treasuryId, minterCapId, amount, recipient)),
    redeemSgSuiTokensForSui: (treasuryId: string, tokenId: string, campaignId: string) =>
      run('Token redemption', () => redeemSgSuiTokens(executeTransaction, treasuryId, tokenId, campaignId)),
    transferSgSuiTokensToAddress: (tokenId: string, recipient: string) =>
      run('sgSUI transfer', () => transferSgSuiTokens(executeTransaction, tokenId, recipient)),
  };
}
