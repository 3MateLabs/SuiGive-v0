"use client";
import { WalletProvider } from "@/hooks/useSuiDApp";

export default function WalletProviderClient({ children }: { children: React.ReactNode }) {
  return <WalletProvider>{children}</WalletProvider>;
}