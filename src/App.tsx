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
        <Route path="/" element={<Navigate to="/services" replace />} />
        <Route path="/services" element={<ServicesHomePage />} />
        <Route path="/service/:serviceId" element={<ServicePage />} />
        <Route
          path="/journeys"
          element={
            <PlaceholderPage
              title={t("nav.journeys")}
              message={t("comingSoon.journeys")}
            />
          }
        />
        <Route
          path="/wallet"
          element={
            <PlaceholderPage
              title={t("nav.wallet")}
              message={t("comingSoon.wallet")}
            />
          }
        />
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
        <Route path="*" element={<Navigate to="/services" replace />} />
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
