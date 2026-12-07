import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react";
import { collection, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/config/firebase";
import { useAuth } from "@/context/AuthContext";
import type { Profile } from "@shared/schemas";

interface ProfileContextValue {
  profiles: Profile[];
  activeProfile: Profile | null;
  setActiveProfileId: (id: string) => void;
  addProfile: (displayName: string, relation: string, district: string) => Promise<void>;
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

  async function addProfile(displayName: string, relation: string, district: string) {
    if (!db || !user) return;
    const id = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now().toString().slice(-4);
    await setDoc(doc(db, "users", user.uid, "profiles", id), {
      id,
      displayName: displayName.trim(),
      relation: relation.trim() || "Family",
      walletFacts: { district: district.trim() || "Colombo" },
      crossDocMismatches: []
    });
    setActiveId(id);
  }

  return (
    <ProfileContext.Provider
      value={{
        profiles,
        activeProfile,
        setActiveProfileId: setActiveId,
        addProfile,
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
