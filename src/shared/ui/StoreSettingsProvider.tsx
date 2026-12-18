"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_STORE_SETTINGS,
  type StoreSettingsData,
} from "@/src/shared/lib/store-settings";

interface StoreSettingsContextValue {
  settings: StoreSettingsData;
  loaded: boolean;
  refreshSettings: () => Promise<void>;
  setSettingsData: (next: StoreSettingsData) => void;
}

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  settings: DEFAULT_STORE_SETTINGS,
  loaded: false,
  refreshSettings: async () => {},
  setSettingsData: () => {},
});

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StoreSettingsData>(
    DEFAULT_STORE_SETTINGS
  );
  const [loaded, setLoaded] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json?.data) {
        setSettings(json.data);
      }
    } catch {
      // Keep default/current settings on network error
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) {
          setSettings(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const title = settings.storeTagline
      ? `${settings.storeName} - ${settings.storeTagline}`
      : settings.storeName;
    if (title && document.title !== title) {
      document.title = title;
    }
  }, [loaded, settings.storeName, settings.storeTagline]);

  const setSettingsData = useCallback((next: StoreSettingsData) => {
    setSettings(next);
    setLoaded(true);
  }, []);

  return (
    <StoreSettingsContext.Provider
      value={{ settings, loaded, refreshSettings, setSettingsData }}
    >
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
