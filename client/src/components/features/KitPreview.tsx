import type { ReactNode } from 'react'
import { StatusBadge } from '@/components/features/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from '@/components/ui/toast'
import { TRIP_STATUSES, type TripStatus } from '@/types/trip'

// Placeholder content for TAH-12: one sample of each shared component, so the kit can be seen and
// reviewed before the real screens exist. Fictional data only. Real screens replace this.
const sampleTrips: Array<{ code: string; date: string; route: string; status: TripStatus }> = [
  { code: 'TRP-0101', date: '2026-12-01', route: 'Harbour Loop', status: 'Completed' },
  { code: 'TRP-0102', date: '2026-12-03', route: 'Airport Express', status: 'Scheduled' },
  { code: 'TRP-0103', date: '2026-12-04', route: 'Hillside Shuttle', status: 'Cancelled' },
]

function Sample({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function KitPreview() {
  return (
    <div className="flex flex-col gap-8">
      <Sample title="Trips table">
        <div className="rounded-lg border bg-card">
          <Table className="tabular-nums">
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>Trip</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sampleTrips.map((trip) => (
                <TableRow key={trip.code}>
                  <TableCell className="font-medium">{trip.code}</TableCell>
                  <TableCell>{trip.date}</TableCell>
                  <TableCell>{trip.route}</TableCell>
                  <TableCell>
                    <StatusBadge status={trip.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Sample>

      <div className="grid gap-8 sm:grid-cols-2">
        <Sample title="Dialog">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" className="w-fit" />}>Open dialog</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Sample dialog</DialogTitle>
                <DialogDescription>Add Trip opens in a dialog like this one.</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </Sample>

        <Sample title="Toast">
          <Button
            className="w-fit"
            onClick={() =>
              toast.add({ title: 'Trip saved', description: 'TRP-0104 is on the schedule.', type: 'success' })
            }
          >
            Show toast
          </Button>
        </Sample>

        <Sample title="Status select">
          <Field className="max-w-xs">
            <FieldLabel htmlFor="sample-status">Status</FieldLabel>
            <Select defaultValue="Scheduled">
              <SelectTrigger id="sample-status" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRIP_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </Sample>

        <Sample title="Form field with an error">
          <Field data-invalid className="max-w-xs">
            <FieldLabel htmlFor="sample-driver">Driver name</FieldLabel>
            <Input id="sample-driver" aria-invalid aria-describedby="sample-driver-error" />
            <FieldError id="sample-driver-error">Enter the driver’s name.</FieldError>
          </Field>
        </Sample>
      </div>
    </div>
  )
}
