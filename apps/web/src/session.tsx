// Signed-in account is remembered in this browser only. Sign-out clears it.
import { createContext, useContext, useState, type ReactNode } from "react";

interface Session {
  accountId: string | null;
  signIn: (accountId: string) => void;
  signOut: () => void;
}

const KEY = "quillmere.accountId";
const SessionContext = createContext<Session | null>(null);

function readStored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [accountId, setAccountId] = useState<string | null>(readStored);
  const value: Session = {
    accountId,
    signIn(id) {
      try {
        localStorage.setItem(KEY, id);
      } catch {
        /* storage unavailable: the session lasts for this page view only */
      }
      setAccountId(id);
    },
    signOut() {
      try {
        localStorage.removeItem(KEY);
      } catch {
        /* ignore */
      }
      setAccountId(null);
    },
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
