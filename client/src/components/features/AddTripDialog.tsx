import { zodResolver } from '@hookform/resolvers/zod'
import { PlusIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiError, messageFor } from '@/lib/api'
import { emptyTripForm, TRIP_FORM_FIELDS, tripFormSchema, type TripFormInput, type TripFormOutput } from '@/lib/tripForm'
import { createTrip, listRoutes } from '@/services/trips'
import { TRIP_STATUSES, type Route, type Trip } from '@/types/trip'

type RoutesState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; routes: Route[] }

/**
 * The routes for the Route dropdown. `reload()` asks again: the dialog calls it each time it opens, and
 * Retry calls it after a failure. Each answer is kept with the request it belongs to (the same pattern
 * as useTrips), so while a new request is out the dropdown says "Loading routes…" rather than showing
 * an old error.
 */
function useRoutes(open: boolean) {
  const [request, setRequest] = useState(0)
  const [result, setResult] = useState<{ request: number; state: RoutesState } | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    listRoutes().then(
      (routes) => {
        if (!cancelled) setResult({ request, state: { kind: 'ready', routes } })
      },
      (error: unknown) => {
        if (!cancelled) setResult({ request, state: { kind: 'error', message: messageFor(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [open, request])

  const reload = () => setRequest((n) => n + 1)
  const state: RoutesState = result?.request === request ? result.state : { kind: 'loading' }
  return { state, reload }
}

const statusItems = Object.fromEntries(TRIP_STATUSES.map((status) => [status, status]))

/**
 * Add trip (Admin only; the page leaves it out for a Viewer, and the API refuses a Viewer anyway).
 * react-hook-form holds the fields and checks them with the client's copy of the trip rules
 * (lib/tripForm.ts) before anything is sent. What the server still refuses is shown next to the
 * field it names, or above the buttons if it names no field of this form.
 */
export function AddTripDialog({ onAdded }: { onAdded: (trip: Trip) => void }) {
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState('')
  const routes = useRoutes(open)
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TripFormInput, unknown, TripFormOutput>({
    resolver: zodResolver(tripFormSchema),
    defaultValues: emptyTripForm,
  })

  function changeOpen(next: boolean) {
    // While a save is in flight the dialog stays, so its result (and any error) has somewhere to show.
    if (isSubmitting) return
    // Each opening starts from an empty form and fresh routes.
    if (next) {
      reset(emptyTripForm)
      setFormError('')
      routes.reload()
    }
    setOpen(next)
  }

  const save = handleSubmit(async (trip) => {
    setFormError('')
    try {
      const created = await createTrip(trip)
      setOpen(false)
      onAdded(created)
    } catch (error) {
      showRefusal(error)
    }
  })

  /** Puts each field the server names next to that field; anything else goes in the form message. */
  function showRefusal(error: unknown) {
    const fields = error instanceof ApiError ? (error.fields ?? {}) : {}
    const others: string[] = []
    let named = 0
    for (const [field, message] of Object.entries(fields)) {
      if (isFormField(field)) {
        setError(field, { type: 'server', message }, { shouldFocus: named === 0 })
        named += 1
      } else {
        others.push(message)
      }
    }
    if (others.length > 0) setFormError(others.join(' '))
    else if (named === 0) setFormError(messageFor(error))
  }

  /** Links a control to its label and, when there is one, its error message. */
  function a11y(name: keyof TripFormInput) {
    return {
      id: `trip-${name}`,
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `trip-${name}-error` : undefined,
    }
  }

  const routeList = routes.state.kind === 'ready' ? routes.state.routes : []
  const routeItems = Object.fromEntries(routeList.map((route) => [route.id, route.name]))

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon aria-hidden />
        Add trip
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add trip</DialogTitle>
          <DialogDescription>The trip gets its TRP code when it is saved.</DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={save} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <Field data-invalid={errors.tripDate ? true : undefined}>
              <FieldLabel htmlFor="trip-tripDate">Date</FieldLabel>
              {/* A date input's value is already YYYY-MM-DD: no time zone is involved. */}
              <Input type="date" {...a11y('tripDate')} {...register('tripDate')} />
              <FieldError id="trip-tripDate-error">{errors.tripDate?.message}</FieldError>
            </Field>

            <Field data-invalid={errors.routeId ? true : undefined}>
              <FieldLabel htmlFor="trip-routeId">Route</FieldLabel>
              <Controller
                name="routeId"
                control={control}
                render={({ field }) => (
                  <Select
                    items={routeItems}
                    value={field.value === '' ? null : field.value}
                    onValueChange={(value) => field.onChange(value ?? '')}
                    disabled={routes.state.kind !== 'ready'}
                  >
                    <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full" {...a11y('routeId')}>
                      <SelectValue placeholder={routes.state.kind === 'loading' ? 'Loading routes…' : 'Choose a route'} />
                    </SelectTrigger>
                    <SelectContent>
                      {routeList.map((route) => (
                        <SelectItem key={route.id} value={route.id}>
                          {route.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError id="trip-routeId-error">{errors.routeId?.message}</FieldError>
              {routes.state.kind === 'error' && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <p className="text-destructive">{routes.state.message}</p>
                  <Button type="button" variant="outline" size="sm" onClick={routes.reload}>
                    Retry
                  </Button>
                </div>
              )}
            </Field>

            <Field data-invalid={errors.driverName ? true : undefined}>
              <FieldLabel htmlFor="trip-driverName">Driver name</FieldLabel>
              <Input autoComplete="off" maxLength={100} {...a11y('driverName')} {...register('driverName')} />
              <FieldError id="trip-driverName-error">{errors.driverName?.message}</FieldError>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={errors.passengers ? true : undefined}>
                <FieldLabel htmlFor="trip-passengers">Passengers</FieldLabel>
                <Input inputMode="numeric" autoComplete="off" {...a11y('passengers')} {...register('passengers')} />
                <FieldError id="trip-passengers-error">{errors.passengers?.message}</FieldError>
              </Field>

              <Field data-invalid={errors.status ? true : undefined}>
                <FieldLabel htmlFor="trip-status">Status</FieldLabel>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <Select items={statusItems} value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger ref={field.ref} onBlur={field.onBlur} className="w-full" {...a11y('status')}>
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
                  )}
                />
                <FieldError id="trip-status-error">{errors.status?.message}</FieldError>
              </Field>

              <Field data-invalid={errors.revenue ? true : undefined}>
                <FieldLabel htmlFor="trip-revenue">Revenue (USD)</FieldLabel>
                <Input inputMode="decimal" autoComplete="off" placeholder="0.00" {...a11y('revenue')} {...register('revenue')} />
                <FieldError id="trip-revenue-error">{errors.revenue?.message}</FieldError>
              </Field>

              <Field data-invalid={errors.operatingCost ? true : undefined}>
                <FieldLabel htmlFor="trip-operatingCost">Operating cost (USD)</FieldLabel>
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  {...a11y('operatingCost')}
                  {...register('operatingCost')}
                />
                <FieldError id="trip-operatingCost-error">{errors.operatingCost?.message}</FieldError>
              </Field>
            </div>
          </FieldGroup>

          {/* The message for the whole form. Its height is kept so the buttons don't jump when it appears. */}
          <div role="alert" className="min-h-5 text-sm text-destructive">
            {formError}
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={isSubmitting}>
              Cancel
            </DialogClose>
            {/* Disabled while saving: that is what stops a second trip being sent, by click or by Enter. */}
            <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting || undefined}>
              {isSubmitting ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function isFormField(field: string): field is keyof TripFormInput {
  return (TRIP_FORM_FIELDS as string[]).includes(field)
}
