import { createDAppKit } from '@mysten/dapp-kit-react';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { SUI_GRPC_URLS } from './sui-client';

export const dAppKit = createDAppKit({
  networks: ['testnet', 'mainnet'],
  defaultNetwork: 'testnet',
  autoConnect: true,
  storageKey: 'suigive-wallet-connection',
  createClient: (network) => new SuiGrpcClient({ network, baseUrl: SUI_GRPC_URLS[network] }),
});

declare module '@mysten/dapp-kit-core' {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}


