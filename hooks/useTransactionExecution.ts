"use client";

import { useSignAndExecuteTransaction, useCurrentAccount } from '@/hooks/useSuiDApp';
import { Transaction } from '@mysten/sui/transactions';
import { SUI_CONFIG } from '../lib/sui-config';
import type { ConfirmedSuiTransaction } from '../lib/sui-transaction';

export interface TransactionExecutionHook {
  executeTransaction(transaction: Transaction): Promise<ConfirmedSuiTransaction>;
  createCampaign(name: string, description: string, imageUrl: string, goalAmount: number, deadline: number, category: string): Promise<ConfirmedSuiTransaction>;
  donate(campaignId: string, amount: number, message?: string, isAnonymous?: boolean): Promise<ConfirmedSuiTransaction>;
  donateSgUSD(campaignId: string, coinObjectId: string, amount: number, message?: string, isAnonymous?: boolean): Promise<ConfirmedSuiTransaction>;
  withdrawFunds(campaignId: string, capabilityId: string): Promise<ConfirmedSuiTransaction>;
  isPending: boolean;
  error: Error | null;
  isWalletConnected: boolean;
}

export function useTransactionExecution(): TransactionExecutionHook {
  const account = useCurrentAccount();
  const { mutate, isPending, error } = useSignAndExecuteTransaction();

  const executeTransaction = (transaction: Transaction) => new Promise<ConfirmedSuiTransaction>((resolve, reject) => {
    if (!account) { reject(new Error('Wallet not connected')); return; }
    mutate({ transaction }, { onSuccess: resolve, onError: reject });
  });

  const createCampaign = async (name: string, description: string, imageUrl: string, goalAmount: number, deadline: number, category: string) => {
    const tx = new Transaction(); tx.setGasBudget(10_000_000);
    tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::create_campaign`, arguments: [
      tx.object(SUI_CONFIG.REGISTRY_ID), tx.pure.string(name), tx.pure.string(description), tx.pure.string(imageUrl),
      tx.pure.u64(goalAmount), tx.pure.u64(deadline), tx.pure.string(category),
    ] });
    return executeTransaction(tx);
  };

  const donate = async (campaignId: string, amount: number, message = '', isAnonymous = false) => {
    const tx = new Transaction(); const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);
    tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::donate`, arguments: [
      tx.object(campaignId), coin, tx.pure.string(message), tx.pure.bool(isAnonymous),
    ] });
    return executeTransaction(tx);
  };

  const donateSgUSD = async (campaignId: string, coinObjectId: string, amount: number, message = '', isAnonymous = false) => {
    const tx = new Transaction(); tx.setGasBudget(10_000_000);
    const [coin] = tx.splitCoins(tx.object(coinObjectId), [tx.pure.u64(amount)]);
    tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::donate_sgusd`, arguments: [
      tx.object(campaignId), coin, tx.pure.string(message), tx.pure.bool(isAnonymous),
    ] });
    return executeTransaction(tx);
  };

  const withdrawFunds = async (campaignId: string, capabilityId: string) => {
    const tx = new Transaction();
    tx.moveCall({ target: `${SUI_CONFIG.PACKAGE_ID}::crowdfunding::withdraw_funds`, arguments: [tx.object(campaignId), tx.object(capabilityId)] });
    return executeTransaction(tx);
  };

  return { executeTransaction, createCampaign, donate, donateSgUSD, withdrawFunds, isPending, error, isWalletConnected: account !== null };
}
