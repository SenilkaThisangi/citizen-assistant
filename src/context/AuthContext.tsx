import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as fbSignOut,
  type User
} from "firebase/auth";
import { auth } from "@/config/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  tryDemo: () => Promise<void>;
  resetDemo: () => Promise<void>;
  deleteMyData: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  async function seedForUser(u: User, reset: boolean) {
    const token = await u.getIdToken();
    const res = await fetch("/api/seed-demo-user", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ reset })
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || "Failed to initialize demo profiles");
    }
  }

  async function tryDemo() {
    if (!auth) {
      setError("Firebase is not configured.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cred = user ? { user } : await signInAnonymously(auth);
      await seedForUser(cred.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await seedForUser(user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMyData() {
    if (!user || !auth) return;
    setBusy(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/delete-my-data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Could not delete data");
      }
      await fbSignOut(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (!auth) return;
    setBusy(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await seedForUser(cred.user, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!auth) return;
    await fbSignOut(auth);
  }

  async function getIdToken() {
    if (!user) return null;
    return user.getIdToken();
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        busy,
        error,
        tryDemo,
        resetDemo,
        deleteMyData,
        signInWithGoogle,
        signOut,
        getIdToken
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
