import { Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LangProvider } from "@/context/LangContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { LetterProvider } from "@/context/LetterContext";
import { AppShell } from "@/components/layout/AppShell";
import { WelcomeLanding } from "@/features/auth/WelcomeLanding";
import { ServicesHomePage } from "@/features/guide/ServicesHomePage";
import { ServicePage } from "@/features/guide/ServicePage";
import { JourneysListPage } from "@/features/journeys/JourneysListPage";
import { JourneyPage } from "@/features/journeys/JourneyPage";
import { WalletPage } from "@/features/wallet/WalletPage";
import { FormFillerPage } from "@/features/forms/FormFillerPage";
import { LetterPage } from "@/features/letter/LetterPage";
import { OfficerPage } from "@/features/officer/OfficerPage";
import { AdminPage } from "@/features/admin/AdminPage";
import { ProfilesPage } from "@/features/profiles/ProfilesPage";

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <WelcomeLanding />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/journeys" replace />} />
        <Route path="/journeys" element={<JourneysListPage />} />
        <Route path="/journey/:profileId/:id" element={<JourneyPage />} />
        <Route path="/journey/:id" element={<JourneyPage />} />
        <Route path="/services" element={<ServicesHomePage />} />
        <Route path="/service/:serviceId" element={<ServicePage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/form/:profileId/:journeyId" element={<FormFillerPage />} />
        <Route path="/letter" element={<LetterPage />} />
        <Route path="/officer" element={<OfficerPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/profiles" element={<ProfilesPage />} />
        <Route path="*" element={<Navigate to="/journeys" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <ProfileProvider>
          <LetterProvider>
            <AppRoutes />
          </LetterProvider>
        </ProfileProvider>
      </AuthProvider>
    </LangProvider>
  );
}
