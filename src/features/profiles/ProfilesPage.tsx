import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Edit3,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { useProfiles } from "@/context/ProfileContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Profile, WalletFacts } from "@shared/schemas";

interface ProfileFormState {
  displayName: string;
  relation: string;
  fullNameEn: string;
  nicNumber: string;
  dob: string;
  address: string;
  gnDivision: string;
  district: string;
  maritalStatus: "" | "unmarried" | "married" | "widowed" | "divorced";
  phone: string;
  pensionId: string;
}

const EMPTY_FORM: ProfileFormState = {
  displayName: "",
  relation: "",
  fullNameEn: "",
  nicNumber: "",
  dob: "",
  address: "",
  gnDivision: "",
  district: "",
  maritalStatus: "",
  phone: "",
  pensionId: ""
};

function profileToForm(p: Profile): ProfileFormState {
  const f = p.walletFacts ?? {};
  return {
    displayName: p.displayName,
    relation: p.relation,
    fullNameEn: f.fullNameEn ?? "",
    nicNumber: f.nicNumber ?? "",
    dob: f.dob ?? "",
    address: f.address ?? "",
    gnDivision: f.gnDivision ?? "",
    district: f.district ?? "",
    maritalStatus: f.maritalStatus ?? "",
    phone: f.phone ?? "",
    pensionId: f.pensionId ?? ""
  };
}

function formToFacts(state: ProfileFormState): Partial<WalletFacts> {
  return {
    fullNameEn: state.fullNameEn,
    nicNumber: state.nicNumber,
    dob: state.dob,
    address: state.address,
    gnDivision: state.gnDivision,
    district: state.district,
    ...(state.maritalStatus ? { maritalStatus: state.maritalStatus } : {}),
    phone: state.phone,
    pensionId: state.pensionId
  };
}

export function ProfilesPage() {
  const {
    profiles,
    activeProfile,
    setActiveProfileId,
    addProfile,
    updateProfile,
    deleteProfile
  } = useProfiles();

  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!addForm.displayName.trim()) return;
    setSaving(true);
    try {
      await addProfile(addForm.displayName, addForm.relation, formToFacts(addForm));
      setAddForm(EMPTY_FORM);
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(e: FormEvent, profileId: string) {
    e.preventDefault();
    if (!editForm.displayName.trim()) return;
    setSaving(true);
    try {
      await updateProfile(profileId, {
        displayName: editForm.displayName,
        relation: editForm.relation,
        walletFacts: formToFacts(editForm)
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Profile) {
    if (profiles.length <= 1) {
      window.alert("You need at least one profile in your account.");
      return;
    }
    if (window.confirm(`Remove "${p.displayName}" from your family profiles?`)) {
      await deleteProfile(p.id);
    }
  }

  function renderFormFields(
    state: ProfileFormState,
    setState: (next: ProfileFormState) => void
  ) {
    return (
      <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="font-semibold">Display Name *</span>
          <input
            required
            value={state.displayName}
            placeholder="e.g. Amma, Thaththa, Kasun"
            onChange={(e) => setState({ ...state, displayName: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Relation</span>
          <input
            value={state.relation}
            placeholder="e.g. Mother, Father, Self"
            onChange={(e) => setState({ ...state, relation: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="font-semibold">Full Name (English Block Letters)</span>
          <input
            value={state.fullNameEn}
            placeholder="e.g. KUMARI BANDARA PERERA"
            onChange={(e) => setState({ ...state, fullNameEn: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">NIC Number</span>
          <input
            value={state.nicNumber}
            placeholder="e.g. 621234567V or 199714502831"
            onChange={(e) => setState({ ...state, nicNumber: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Date of Birth</span>
          <input
            value={state.dob}
            placeholder="YYYY-MM-DD"
            onChange={(e) => setState({ ...state, dob: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="font-semibold">Residential Address</span>
          <input
            value={state.address}
            placeholder="e.g. No. 14, Lake Round, Kurunegala"
            onChange={(e) => setState({ ...state, address: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">District</span>
          <input
            value={state.district}
            placeholder="e.g. Kurunegala, Colombo"
            onChange={(e) => setState({ ...state, district: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">GN Division</span>
          <input
            value={state.gnDivision}
            placeholder="e.g. Kurunegala Town North"
            onChange={(e) => setState({ ...state, gnDivision: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Marital Status</span>
          <select
            value={state.maritalStatus}
            onChange={(e) =>
              setState({
                ...state,
                maritalStatus: e.target.value as ProfileFormState["maritalStatus"]
              })
            }
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          >
            <option value="">Not specified</option>
            <option value="unmarried">Unmarried</option>
            <option value="married">Married</option>
            <option value="widowed">Widowed</option>
            <option value="divorced">Divorced</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-semibold">Phone Number</span>
          <input
            value={state.phone}
            placeholder="e.g. 0770001122"
            onChange={(e) => setState({ ...state, phone: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="font-semibold">Pension ID (if applicable)</span>
          <input
            value={state.pensionId}
            placeholder="e.g. PEN-2018-44102"
            onChange={(e) => setState({ ...state, pensionId: e.target.value })}
            className="h-9 w-full rounded border border-input bg-card px-2.5 text-sm"
          />
        </label>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Users className="h-5 w-5 text-primary" />
            Family Profiles
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage details for yourself and family members. Saved facts auto-fill forms and match local office notes.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAddForm((s) => !s)}>
          {showAddForm ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          {showAddForm ? "Close" : "Add Member"}
        </Button>
      </div>

      {showAddForm && (
        <Card className="border-primary/40 shadow-md">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-primary" />
              New Family Member
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              {renderFormFields(addForm, setAddForm)}
              <div className="flex gap-2 pt-1">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" /> Save Member
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {profiles.map((p) => {
          const isActive = activeProfile?.id === p.id;
          const isEditing = editingId === p.id;
          const f = p.walletFacts ?? {};
          const detailRows: [string, string | undefined][] = [
            ["Full Name", f.fullNameEn],
            ["NIC", f.nicNumber],
            ["DOB", f.dob],
            ["Address", f.address],
            ["District", f.district],
            ["GN Division", f.gnDivision],
            ["Marital Status", f.maritalStatus],
            ["Phone", f.phone],
            ["Pension ID", f.pensionId]
          ];
          const filledRows = detailRows.filter(([, val]) => Boolean(val));

          return (
            <Card
              key={p.id}
              className={isActive ? "border-primary shadow-sm" : undefined}
            >
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-foreground">
                        {p.displayName}
                      </h2>
                      <Badge variant="outline">{p.relation}</Badge>
                      {isActive && (
                        <Badge variant="verified">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {!isActive && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveProfileId(p.id)}
                      >
                        Switch
                      </Button>
                    )}
                    {!isEditing && (
                      <button
                        type="button"
                        aria-label="Edit profile"
                        onClick={() => {
                          setEditForm(profileToForm(p));
                          setEditingId(p.id);
                        }}
                        className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Delete profile"
                      onClick={() => handleDelete(p)}
                      className="rounded p-1.5 text-muted-foreground hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => handleUpdate(e, p.id)}
                    className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
                  >
                    {renderFormFields(editForm, setEditForm)}
                    <div className="flex gap-2 pt-1">
                      <Button type="submit" size="sm" disabled={saving}>
                        <Save className="h-3.5 w-3.5" /> Save Changes
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : filledRows.length > 0 ? (
                  <dl className="grid grid-cols-1 gap-1.5 rounded-md bg-muted/40 p-3 text-xs sm:grid-cols-2">
                    {filledRows.map(([label, val]) => (
                      <div key={label}>
                        <dt className="font-semibold text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="font-medium text-foreground">{val}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No details saved yet. Click edit or scan documents in the Wallet to populate.
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
