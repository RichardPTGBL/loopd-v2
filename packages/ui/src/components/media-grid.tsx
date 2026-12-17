import type * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

/** Responsive grid of MediaTile: 3 columns on mobile, 6 from md. */
function MediaGrid({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="media-grid" className={cn("grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3", className)} {...props} />
}

export { MediaGrid }
