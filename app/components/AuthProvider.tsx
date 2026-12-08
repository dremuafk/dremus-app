"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";

type AuthContextValue = {
  user: User | null;
  ready: boolean;
  isAdmin: boolean;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  ready: false,
  isAdmin: false,
  logout: async () => {},
});

function computeIsAdmin(user: User | null): boolean {
  return (
    !!user?.emailVerified &&
    (user.email || "").trim().toLowerCase() === "murtessaafework@gmail.com"
  );
}

/**
 * Defers Firebase until after first paint so public pages are not blocked
 * by the auth SDK on every visit. Admin nav appears once auth is ready.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const start = async () => {
      try {
        const [{ onAuthStateChanged }, { auth }] = await Promise.all([
          import("firebase/auth"),
          import("@/lib/firebase"),
        ]);
        if (cancelled) return;
        unsub = onAuthStateChanged(auth, (next) => {
          if (cancelled) return;
          setUser(next);
          setReady(true);
        });
      } catch {
        if (!cancelled) setReady(true);
      }
    };

    // Admin needs auth immediately; public pages wait so Firebase stays off the critical path.
    const onAdmin =
      typeof window !== "undefined" &&
      window.location.pathname.includes("/admin");

    if (onAdmin) {
      void start();
    } else if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(() => void start(), {
        timeout: 5000,
      });
    } else {
      timeoutId = setTimeout(() => void start(), 2500) as unknown as number;
    }

    return () => {
      cancelled = true;
      unsub?.();
      if (
        idleId != null &&
        typeof window !== "undefined" &&
        "cancelIdleCallback" in window
      ) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, []);

  const logout = useCallback(async () => {
    const [{ signOut }, { auth }] = await Promise.all([
      import("firebase/auth"),
      import("@/lib/firebase"),
    ]);
    await signOut(auth);
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      isAdmin: computeIsAdmin(user),
      logout,
    }),
    [user, ready, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
