import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import {
  GoogleAuthProvider,
  onIdTokenChanged,
  signInAnonymously,
  signInWithCustomToken,
  signInWithPopup,
  signOut as fbSignOut,
  type User
} from "firebase/auth";
import { auth } from "@/config/firebase";
import { parseUserRole, type UserRole } from "@shared/schemas";

interface AuthContextValue {
  user: User | null;
  role: UserRole;
  loading: boolean;
  busy: boolean;
  error: string | null;
  tryDemo: () => Promise<boolean>;
  tryDemoRole: (role: "officer" | "admin") => Promise<boolean>;
  resetDemo: () => Promise<void>;
  deleteMyData: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>("citizen");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const unsubscribe = onIdTokenChanged(auth, async (u) => {
      if (!u) {
        if (!cancelled) {
          setUser(null);
          setRole("citizen");
          setLoading(false);
        }
        return;
      }

      try {
        const tokenResult = await u.getIdTokenResult();
        if (!cancelled) {
          setUser(u);
          setRole(parseUserRole(tokenResult.claims.role));
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setUser(u);
          setRole("citizen");
          setLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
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

  async function tryDemo(): Promise<boolean> {
    if (!auth) {
      setError("Firebase is not configured.");
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      const cred = await signInAnonymously(auth);
      await seedForUser(cred.user, false);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign-in failed");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function tryDemoRole(targetRole: "officer" | "admin"): Promise<boolean> {
    if (!auth) {
      setError("Firebase is not configured.");
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/demo-role-signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole })
      });
      const data = (await res.json().catch(() => ({}))) as {
        customToken?: string;
        error?: string;
      };
      if (!res.ok || !data.customToken) {
        throw new Error(data.error || "Demo role sign-in failed");
      }

      const cred = await signInWithCustomToken(auth, data.customToken);
      const tokenResult = await cred.user.getIdTokenResult(true);
      setRole(parseUserRole(tokenResult.claims.role));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo role sign-in failed");
      return false;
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
      const tokenResult = await cred.user.getIdTokenResult();
      const signedInRole = parseUserRole(tokenResult.claims.role);
      setRole(signedInRole);
      if (signedInRole === "citizen") {
        await seedForUser(cred.user, false);
      }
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

  async function getIdToken(forceRefresh = false) {
    if (!user) return null;
    return user.getIdToken(forceRefresh);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        loading,
        busy,
        error,
        tryDemo,
        tryDemoRole,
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
