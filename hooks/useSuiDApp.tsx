'use client';

import { ConnectButton } from '@mysten/dapp-kit-react/ui';
import {
  DAppKitProvider,
  useCurrentAccount as useAccount,
  useCurrentClient,
  useDAppKit,
  useWalletConnection,
  useWallets as useAvailableWallets,
} from '@mysten/dapp-kit-react';
import type { Transaction } from '@mysten/sui/transactions';
import { useMemo, useState, type ReactNode } from 'react';
import { dAppKit } from '@/lib/dapp-kit';
import { SuiCoreClient } from '@/lib/sui-client';
import { executeSuiTransaction } from '@/lib/sui-transaction';

export { ConnectButton };

export function WalletProvider({ children }: { children: ReactNode }) {
  return <DAppKitProvider dAppKit={dAppKit}>{children}</DAppKitProvider>;
}

export function useCurrentAccount() {
  return useAccount({ dAppKit });
}

export function useCurrentWallet() {
  return useWalletConnection();
}

export function useSuiDAppKit() {
  return useDAppKit<typeof dAppKit>(dAppKit);
}

export function useWallets() {
  return useAvailableWallets({ dAppKit });
}

export function useSuiClient() {
  const grpc = useCurrentClient({ dAppKit });
  return useMemo(() => new SuiCoreClient(grpc), [grpc]);
}

type MutationCallbacks<T> = {
  onSuccess?(result: T): void;
  onError?(error: Error): void;
};

export function useSignAndExecuteTransaction() {
  const kit = useDAppKit(dAppKit);
  const account = useCurrentAccount();
  const client = useCurrentClient({ dAppKit });
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = ({ transaction }: { transaction: Transaction }, callbacks: MutationCallbacks<Awaited<ReturnType<typeof executeSuiTransaction>>> = {}) => {
    if (!account) {
      const connectionError = new Error('No wallet account is connected');
      setError(connectionError);
      callbacks.onError?.(connectionError);
      return;
    }
    setPending(true);
    setError(null);
    void executeSuiTransaction(kit, client, account.address, transaction)
      .then((result) => callbacks.onSuccess?.(result))
      .catch((cause: unknown) => {
        const executionError = cause instanceof Error ? cause : new Error(String(cause));
        setError(executionError);
        callbacks.onError?.(executionError);
      })
      .finally(() => setPending(false));
  };

  return { mutate, isPending, error };
}

export function useSignTransaction() {
  const kit = useDAppKit(dAppKit);
  const mutate = ({ transaction }: { transaction: Transaction }, callbacks: MutationCallbacks<Awaited<ReturnType<typeof kit.signTransaction>>> = {}) => {
    void kit.signTransaction({ transaction })
      .then((result) => callbacks.onSuccess?.(result))
      .catch((cause: unknown) => callbacks.onError?.(cause instanceof Error ? cause : new Error(String(cause))));
  };
  return { mutate };
}
