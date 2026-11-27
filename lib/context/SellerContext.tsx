"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export interface Seller {
  id: string;
  full_name: string;
  seller_code: string;
}

export interface Agency {
  id: string;
  code: string;
  name: string;
}

export interface SellerContextValue {
  seller: Seller | null;
  agency: Agency | null;
  permissions: Record<string, boolean>;
  hasPermission: (key: string, defaultValue?: boolean) => boolean;
  isAuthenticated: boolean;
  login: (seller: Seller, agency: Agency, permissions?: Record<string, boolean>) => void;
  logout: () => void;
  switchSeller: (sellerId: string) => void;
}

const SellerContext = createContext<SellerContextValue | undefined>(undefined);

const SELLER_COOKIE_NAME = "seller_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)};path=/;max-age=${COOKIE_MAX_AGE};SameSite=Lax`;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=;path=/;max-age=0;SameSite=Lax`;
}

function getInitialState(): {
  seller: Seller | null;
  agency: Agency | null;
  permissions: Record<string, boolean>;
} {
  if (typeof window === "undefined") return { seller: null, agency: null, permissions: {} };
  try {
    const stored = localStorage.getItem("seller_session");
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        seller: parsed.seller ?? null,
        agency: parsed.agency ?? null,
        permissions: parsed.permissions ?? {},
      };
    }
  } catch {
    localStorage.removeItem("seller_session");
  }
  return { seller: null, agency: null, permissions: {} };
}

export function SellerProvider({ children }: { children: React.ReactNode }) {
  const [{ seller, agency, permissions }, setSession] = useState(getInitialState);

  const hasPermission = (key: string, defaultValue = true): boolean => {
    if (!permissions || Object.keys(permissions).length === 0) return defaultValue;
    if (key in permissions) return Boolean(permissions[key]);
    return defaultValue;
  };

  const login = (newSeller: Seller, newAgency: Agency, newPermissions?: Record<string, boolean>) => {
    const perms = newPermissions || permissions || {};
    setSession({ seller: newSeller, agency: newAgency, permissions: perms });
    const session = { seller: newSeller, agency: newAgency, permissions: perms };
    safeLocalStorageSetItem("seller_session", JSON.stringify(session));
    setCookie(SELLER_COOKIE_NAME, JSON.stringify(session));
  };

  const logout = () => {
    setSession({ seller: null, agency: null, permissions: {} });
    localStorage.removeItem("seller_session");
    deleteCookie(SELLER_COOKIE_NAME);
  };

  const switchSeller = (sellerId: string) => {
    const stored = localStorage.getItem("seller_session");
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored);
      const sellerList = parsed.sellerList as Seller[];
      const found = sellerList?.find((s) => s.id === sellerId);
      if (found) {
        let perms = parsed.permissions ?? {};
        const storedSellerPerms = localStorage.getItem(`salges_pda_permissions_${sellerId}`);
        if (storedSellerPerms) {
          try {
            perms = JSON.parse(storedSellerPerms);
          } catch {}
        }
        const newSession = { seller: found, agency: parsed.agency, permissions: perms, sellerList };
        setSession({ seller: found, agency: parsed.agency, permissions: perms });
        safeLocalStorageSetItem("seller_session", JSON.stringify(newSession));
        setCookie(SELLER_COOKIE_NAME, JSON.stringify(newSession));
      }
    } catch {
      // ignore
    }
  };

  const value = useMemo(
    () => ({
      seller,
      agency,
      permissions,
      hasPermission,
      isAuthenticated: !!seller,
      login,
      logout,
      switchSeller,
    }),
    [seller, agency, permissions]
  );

  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}

export function useSeller() {
  const context = useContext(SellerContext);
  if (context === undefined) {
    throw new Error("useSeller must be used within a SellerProvider");
  }
  return context;
}
