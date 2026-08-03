import type { DAppKit } from '@mysten/dapp-kit-core';
import type { SuiClientTypes } from '@mysten/sui/client';
import type { GrpcTransactionResult, SuiGrpcClient } from '@mysten/sui/grpc';
import type { Transaction } from '@mysten/sui/transactions';
import { createdObjectsFromConfirmation, type CreatedSuiObject } from './confirmed-objects';
import { executeWithFinality } from './transaction-finality';

type ConfirmationInclude = { effects: true; objectTypes: true };
type ConfirmedTransactionResult = GrpcTransactionResult<ConfirmationInclude>;

export interface ConfirmedSuiTransaction {
  digest: string;
  success: boolean;
  transaction: ConfirmedTransactionResult;
  createdObjects: CreatedSuiObject<SuiClientTypes.ObjectOwner>[];
}

function transactionStatus(result: ConfirmedTransactionResult) {
  const transaction = result.Transaction ?? result.FailedTransaction;
  return { digest: transaction.digest, success: transaction.status.success, error: transaction.status.error?.message };
}

export async function executeSuiTransaction<TNetworks extends string[]>(
  dAppKit: DAppKit<TNetworks, SuiGrpcClient>,
  client: SuiGrpcClient,
  sender: string,
  transaction: Transaction,
  onConfirmed?: (confirmation: ConfirmedSuiTransaction) => Promise<void> | void,
): Promise<ConfirmedSuiTransaction> {
  return executeWithFinality({
    sender,
    transaction,
    simulate: async (tx) => {
      const result = await client.core.simulateTransaction({ transaction: tx, checksEnabled: true });
      const simulated = result.Transaction ?? result.FailedTransaction;
      return { success: result.$kind === 'Transaction' && simulated.status.success, error: simulated.status.error?.message };
    },
    execute: async (tx) => {
      const result = await dAppKit.signAndExecuteTransaction({ transaction: tx });
      const submitted = result.Transaction ?? result.FailedTransaction;
      return { digest: submitted.digest, success: result.$kind === 'Transaction' && submitted.status.success, error: submitted.status.error?.message };
    },
    wait: async (digest) => {
      const transactionResult = await client.waitForTransaction({
        digest,
        include: { effects: true, objectTypes: true },
      });
      const status = transactionStatus(transactionResult);
      return {
        ...status,
        transaction: transactionResult,
        createdObjects: createdObjectsFromConfirmation(transactionResult),
      } as const;
    },
    onConfirmed,
  });
}
