import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@loopd/ui/lib/utils"

const badgeVariants = cva(
  "inline-flex w-fit items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-bold whitespace-nowrap text-foreground [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-secondary",
        live: "bg-status-live",
        attention: "bg-status-attention",
        info: "bg-status-info",
        pro: "bg-plan-pro",
        scheduled: "border-dashed bg-transparent",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
