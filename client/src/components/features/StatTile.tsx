import { cn } from 'cn'

/**
 * One figure on the Dashboard: a label and its value, as a term and its description inside the
 * page's <dl>, so a screen reader reads them as a pair.
 */
export function StatTile({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-lg border bg-card p-4', className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
    </div>
  )
}
