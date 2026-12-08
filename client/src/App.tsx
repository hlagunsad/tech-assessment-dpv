import { Toaster } from '@/components/ui/toast'
import { HomePage } from '@/pages/HomePage'

function App() {
  // One toast area for the whole app: any screen can call toast.add() from '@/components/ui/toast'.
  return (
    <Toaster>
      <HomePage />
    </Toaster>
  )
}

export default App
