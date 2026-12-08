import { Navigate, Route, Routes } from 'react-router'
import { DashboardPage } from '@/pages/DashboardPage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'

/** Every address the app knows. Kept apart from App.tsx so tests can mount it at any address. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      {/* No sign-in guard yet: TAH-17 sends a signed-out visitor to /login. Until then the API refuses them. */}
      <Route path="/dashboard" element={<DashboardPage />} />
      {/* Unknown addresses go home for now; TAH-17 points them at the Dashboard. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
