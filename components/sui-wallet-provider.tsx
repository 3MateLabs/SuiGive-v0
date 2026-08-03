import React from 'react';
import { WalletProvider } from '@/hooks/useSuiDApp';

interface SuiWalletProviderProps {
  children: React.ReactNode;
}

export function SuiWalletProvider({ children }: SuiWalletProviderProps) {
  return (
    <WalletProvider>
      {children}
    </WalletProvider>
  );
}
