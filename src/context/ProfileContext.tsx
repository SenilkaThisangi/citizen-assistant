import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc
} from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import { normaliseNic } from "@shared/lk";
import type { Profile, WalletFacts } from "@shared/schemas";

interface ProfileContextValue {
  profiles: Profile[];
  activeProfile: Profile | null;
  setActiveProfileId: (id: string) => void;
  addProfile: (
    displayName: string,
    relation: string,
    walletFacts?: Partial<WalletFacts>
  ) => Promise<void>;
  updateProfile: (
    profileId: string,
    updates: {
      displayName: string;
      relation: string;
      walletFacts: Partial<WalletFacts>;
    }
  ) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  loading: boolean;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState<string>("me");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db || !user) {
      setProfiles([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, "users", user.uid, "profiles");
    return onSnapshot(colRef, (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Profile, "id">)
      }));
      setProfiles(list);
      if (list.length > 0 && !list.some((p) => p.id === activeId)) {
        setActiveId(list[0].id);
      }
      setLoading(false);
    });
  }, [user, activeId]);

  const activeProfile =
    profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  function cleanFacts(raw: Partial<WalletFacts>): WalletFacts {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === "string" && v.trim()) {
        cleaned[k] = v.trim();
      }
    }
    if (cleaned.nicNumber) {
      const norm = normaliseNic(cleaned.nicNumber);
      if (norm) cleaned.nicNumberNormalised = norm;
    }
    return cleaned as WalletFacts;
  }

  async function addProfile(
    displayName: string,
    relation: string,
    walletFacts: Partial<WalletFacts> = {}
  ) {
    if (!db || !user) return;
    const id =
      displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") +
      "_" +
      Date.now().toString().slice(-4);

    await setDoc(doc(db, "users", user.uid, "profiles", id), {
      id,
      displayName: displayName.trim(),
      relation: relation.trim() || "Family",
      walletFacts: cleanFacts(walletFacts),
      crossDocMismatches: []
    });
    setActiveId(id);
  }

  async function updateProfile(
    profileId: string,
    updates: {
      displayName: string;
      relation: string;
      walletFacts: Partial<WalletFacts>;
    }
  ) {
    if (!db || !user) return;
    await updateDoc(doc(db, "users", user.uid, "profiles", profileId), {
      displayName: updates.displayName.trim(),
      relation: updates.relation.trim() || "Family",
      walletFacts: cleanFacts(updates.walletFacts)
    });
  }

  async function deleteProfile(profileId: string) {
    if (!db || !user) return;
    await deleteDoc(doc(db, "users", user.uid, "profiles", profileId));
    if (activeId === profileId) {
      const remaining = profiles.find((p) => p.id !== profileId);
      if (remaining) setActiveId(remaining.id);
    }
  }

  return (
    <ProfileContext.Provider
      value={{
        profiles,
        activeProfile,
        setActiveProfileId: setActiveId,
        addProfile,
        updateProfile,
        deleteProfile,
        loading
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfiles() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfiles must be used inside ProfileProvider");
  return ctx;
}
