import { BrowserRouter } from 'react-router'
import { AppRoutes } from '@/AppRoutes'
import { AuthProvider } from '@/components/features/AuthProvider'
import { Toaster } from '@/components/ui/toast'

function App() {
  // One toast area for the whole app: any screen can call toast.add() from '@/components/ui/toast'.
  // AuthProvider is the one place that follows the Supabase session; pages read it with useAuth().
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster>
          <AppRoutes />
        </Toaster>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
