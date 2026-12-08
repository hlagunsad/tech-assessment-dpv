import { Navigate, Route, Routes } from 'react-router'
import { SignedInLayout } from '@/components/layout/SignedInLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { KitPage } from '@/pages/KitPage'
import { LoginPage } from '@/pages/LoginPage'
import { TripsPage } from '@/pages/TripsPage'

/** Every address the app knows. Kept apart from App.tsx so tests can mount it at any address. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Signed-in pages: a signed-out visitor is sent to /login. */}
      <Route element={<SignedInLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/trips" element={<TripsPage />} />
      </Route>

      {/* The component preview, only while developing; production builds leave the page out. */}
      {import.meta.env.DEV && <Route path="/kit" element={<KitPage />} />}

      {/* "/" and any unknown address go to the Dashboard (and from there to /login if signed out). */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
