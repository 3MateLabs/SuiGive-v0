'use client';

import type { ReactNode } from 'react';
import { WalletProvider } from '@/hooks/useSuiDApp';

export function SuiWalletContextProvider({ children }: { children: ReactNode }) {
  return <WalletProvider>{children}</WalletProvider>;
}
