import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getDictionary, LanguageCode } from "@/lib/i18n";

export interface SessionUser {
  id: string;
  email: string;
  phone: string;
  name: string;
  role: "PATIENT" | "DONOR" | "HOSPITAL" | "BLOOD_BANK" | "ADMIN";
  language: string;
  mobileVerified: boolean;
  isActive: boolean;
  donorProfile?: {
    id: string;
    bloodGroup: string;
    isAvailable: boolean;
    locationPermissionGranted: boolean;
    reliabilityScore: number;
    totalVerifiedDonations: number;
    communityGroup?: { id: string; name: string } | null;
  } | null;
  facility?: {
    id: string;
    name: string;
    facilityType: string;
    verificationStatus: string;
    city: string;
  } | null;
}

export interface NotificationItem {
  id: string;
  requestId: string | null;
  channel: string;
  title: string;
  body: string;
  deliveryStatus: string;
  radiusKm: number | null;
  createdAt: string;
}

interface AppContextValue {
  user: SessionUser | null;
  notifications: NotificationItem[];
  loading: boolean;
  language: LanguageCode;
  dict: ReturnType<typeof getDictionary>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState<LanguageCode>("en");

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setNotifications(data.notifications ?? []);
        if (data.user?.language && ["en", "hi", "gu"].includes(data.user.language)) {
          setLanguageState(data.user.language as LanguageCode);
        }
      }
    } catch (err) {
      console.error("Failed to fetch session:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("bc_lang") as LanguageCode | null;
    if (saved && ["en", "hi", "gu"].includes(saved)) {
      setLanguageState(saved);
    }
    void refreshSession();
  }, [refreshSession]);

  const setLanguage = async (lang: LanguageCode) => {
    setLanguageState(lang);
    window.localStorage.setItem("bc_lang", lang);
    if (user) {
      try {
        await fetch("/api/auth/session", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "language", language: lang }),
        });
      } catch (err) {
        console.error("Failed to persist language preference:", err);
      }
    }
  };

  const logout = async () => {
    await fetch("/api/auth/session", { method: "DELETE", credentials: "include" });
    setUser(null);
    setNotifications([]);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        notifications,
        loading,
        language,
        dict: getDictionary(language),
        setLanguage,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
