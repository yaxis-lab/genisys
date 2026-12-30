import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { mutate } from "swr";
import { resetPortalToken } from "@/lib/api";

interface AuthState {
  user: AuthUser | null;
  ready: boolean;
  pending: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  cancel: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!window.getUser) {
      setReady(true);

      return;
    }

    let active = true;

    window
      .getUser()
      .then((next) => {
        if (active) setUser(next);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true);
      });

    const offAuthenticated = window.onAuthenticated?.((next) => {
      resetPortalToken();
      void mutate(() => true);
      setUser(next);
      setPending(false);
      setError(null);
    });

    const offUpdated = window.onUserUpdated?.((next) => setUser(next));

    const offError = window.onAuthError?.((context) => {
      setPending(false);
      setError(context.message);
    });

    return () => {
      active = false;
      offAuthenticated?.();
      offUpdated?.();
      offError?.();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      pending,
      error,
      signIn: async () => {
        setError(null);
        setPending(true);

        try {
          await window.requestAuth?.();
        } catch (cause) {
          setPending(false);
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      },
      cancel: async () => {
        setPending(false);
        setError(null);

        await window.keppler?.cancelAuth?.();
      },
      signOut: async () => {
        setUser(null);
        resetPortalToken();

        await window.signOut?.();

        void mutate(() => true);
      },
    }),
    [user, ready, pending, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
