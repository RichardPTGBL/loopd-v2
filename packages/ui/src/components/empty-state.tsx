import type * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

type EmptyStateProps = Omit<React.ComponentProps<"div">, "title"> & {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}

/** Centred message for lists with nothing to show, with an optional next action. */
function EmptyState({ icon, title, description, action, className, ...props }: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn("glass flex flex-col items-center gap-3 rounded-2xl px-6 py-12 text-center", className)}
      {...props}
    >
      {icon ? <div className="text-primary [&_svg]:size-10">{icon}</div> : null}
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export { EmptyState }
