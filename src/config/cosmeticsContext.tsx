import React, { createContext, useContext } from 'react';
import { DEFAULT_EQUIPPED_COSMETICS } from './cosmetics';
import { EquippedCosmetics } from './types';

export const CosmeticsContext = createContext<EquippedCosmetics>(
  DEFAULT_EQUIPPED_COSMETICS
);

export const CosmeticsProvider: React.FC<{
  value: EquippedCosmetics;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <CosmeticsContext.Provider value={value}>{children}</CosmeticsContext.Provider>
);

export function useEquippedCosmetics(): EquippedCosmetics {
  return useContext(CosmeticsContext);
}
