import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TRIP_STATUSES, type TripStatus } from '@/types/trip'

// "all" stands for no filter. It never reaches the address or the API.
const ALL = 'all'
const items: Record<string, string> = { [ALL]: 'All statuses', ...Object.fromEntries(TRIP_STATUSES.map((s) => [s, s])) }

type StatusFilterProps = {
  /** The status shown, or undefined for all. */
  value: TripStatus | undefined
  onChange: (status: TripStatus | undefined) => void
}

/** The status filter above the Trips table. The page keeps the choice in the address (?status=). */
export function StatusFilter({ value, onChange }: StatusFilterProps) {
  return (
    <Field className="w-auto gap-1.5">
      <FieldLabel htmlFor="status-filter">Status</FieldLabel>
      <Select
        items={items}
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : (next as TripStatus))}
      >
        <SelectTrigger id="status-filter" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([itemValue, label]) => (
            <SelectItem key={itemValue} value={itemValue}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
