import type * as React from "react"
import { Badge } from "./badge"

type PlanLevel = "free" | "plus" | "pro"

const variantByLevel = { free: "default", plus: "info", pro: "pro" } as const

/** Plan chip. The caller passes the translated label. */
function PlanBadge({ level, ...props }: Omit<React.ComponentProps<typeof Badge>, "variant"> & { level: PlanLevel }) {
  return <Badge data-slot="plan-badge" variant={variantByLevel[level]} {...props} />
}

export { PlanBadge, type PlanLevel }
