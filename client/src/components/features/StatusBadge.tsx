import { Badge } from '@/components/ui/badge'
import type { TripStatus } from '@/types/trip'

// Each status has its own fill and text colour in tokens.css; the word itself is always shown,
// so the status never depends on colour alone.
const statusClasses: Record<TripStatus, string> = {
  Scheduled: 'bg-status-scheduled text-status-scheduled-foreground',
  Completed: 'bg-status-completed text-status-completed-foreground',
  Cancelled: 'bg-status-cancelled text-status-cancelled-foreground',
}

export function StatusBadge({ status }: { status: TripStatus }) {
  return (
    <Badge className={statusClasses[status]} data-status={status}>
      {status}
    </Badge>
  )
}
