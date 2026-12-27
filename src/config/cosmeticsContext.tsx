import React, { createContext, useContext } from 'react';
import { DEFAULT_EQUIPPED_COSMETICS } from './cosmetics';
import { DEFAULT_THEME_ID } from './themes';
import { EquippedCosmetics, ThemeId } from './types';

export interface CosmeticsContextValue extends EquippedCosmetics {
  activeTheme?: ThemeId;
  turretUpgradeRanks?: Record<string, number>;
}

export const CosmeticsContext = createContext<CosmeticsContextValue>({
  ...DEFAULT_EQUIPPED_COSMETICS,
  activeTheme: DEFAULT_THEME_ID,
});

export const CosmeticsProvider: React.FC<{
  value: CosmeticsContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <CosmeticsContext.Provider value={value}>{children}</CosmeticsContext.Provider>
);

export function useEquippedCosmetics(): CosmeticsContextValue {
  return useContext(CosmeticsContext);
}
