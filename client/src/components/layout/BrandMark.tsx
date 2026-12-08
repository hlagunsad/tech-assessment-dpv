import { RouteIcon } from 'lucide-react'

/** The app's name with its route icon: in the top bar, and above the Sign In form. */
export function BrandMark() {
  return (
    <span className="flex items-center gap-2 font-semibold">
      <RouteIcon className="size-5 text-primary" aria-hidden="true" />
      Transport Ops
    </span>
  )
}
