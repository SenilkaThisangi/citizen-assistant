import type { ReactNode } from "react";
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
import type { UserRole } from "@shared/schemas";

function RequireRole({
  allow,
  fallback,
  children
}: {
  allow: readonly UserRole[];
  fallback: string;
  children: ReactNode;
}) {
  const { role } = useAuth();
  if (!allow.includes(role)) {
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, role, loading } = useAuth();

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

  const homePath =
    role === "admin" ? "/admin" : role === "officer" ? "/officer" : "/journeys";

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to={homePath} replace />} />
        <Route
          path="/journeys"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <JourneysListPage />
            </RequireRole>
          }
        />
        <Route
          path="/journey/:profileId/:id"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <JourneyPage />
            </RequireRole>
          }
        />
        <Route
          path="/journey/:id"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <JourneyPage />
            </RequireRole>
          }
        />
        <Route
          path="/services"
          element={
            <RequireRole allow={["citizen", "admin"]} fallback={homePath}>
              <ServicesHomePage />
            </RequireRole>
          }
        />
        <Route
          path="/service/:serviceId"
          element={
            <RequireRole allow={["citizen", "admin"]} fallback={homePath}>
              <ServicePage />
            </RequireRole>
          }
        />
        <Route
          path="/wallet"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <WalletPage />
            </RequireRole>
          }
        />
        <Route
          path="/form/:profileId/:journeyId"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <FormFillerPage />
            </RequireRole>
          }
        />
        <Route
          path="/letter"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <LetterPage />
            </RequireRole>
          }
        />
        <Route
          path="/officer"
          element={
            <RequireRole allow={["officer", "admin"]} fallback={homePath}>
              <OfficerPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole allow={["admin"]} fallback={homePath}>
              <AdminPage />
            </RequireRole>
          }
        />
        <Route
          path="/profiles"
          element={
            <RequireRole allow={["citizen"]} fallback={homePath}>
              <ProfilesPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to={homePath} replace />} />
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
