import type * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("text-sm font-bold text-foreground select-none", className)}
      {...props}
    />
  )
}

export { Label }
