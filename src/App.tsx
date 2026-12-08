import { Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LangProvider } from "@/context/LangContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { AppShell, PlaceholderPage } from "@/components/layout/AppShell";
import { WelcomeLanding } from "@/features/auth/WelcomeLanding";
import { ServicesHomePage } from "@/features/guide/ServicesHomePage";
import { ServicePage } from "@/features/guide/ServicePage";
import { JourneysListPage } from "@/features/journeys/JourneysListPage";
import { JourneyPage } from "@/features/journeys/JourneyPage";
import { WalletPage } from "@/features/wallet/WalletPage";
import { FormFillerPage } from "@/features/forms/FormFillerPage";

function AppRoutes() {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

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
        <Route
          path="/letter"
          element={
            <PlaceholderPage
              title={t("nav.letter")}
              message={t("comingSoon.letter")}
            />
          }
        />
        <Route
          path="/officer"
          element={
            <PlaceholderPage
              title={t("menu.officer")}
              message={t("comingSoon.officer")}
            />
          }
        />
        <Route
          path="/admin"
          element={
            <PlaceholderPage
              title={t("menu.admin")}
              message={t("comingSoon.admin")}
            />
          }
        />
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
          <AppRoutes />
        </ProfileProvider>
      </AuthProvider>
    </LangProvider>
  );
}
