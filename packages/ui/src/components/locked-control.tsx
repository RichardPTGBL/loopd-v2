import { useRender } from "@base-ui/react/use-render"
import { Lock } from "lucide-react"
import type * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

type LockedControlProps = {
  locked: boolean
  /** Translated text naming the required plan, for example "Requires Pro". */
  lockedLabel: string
  /** Router link, for example render={<Link href="/events/1/upgrade" />}. Defaults to a plain anchor. */
  render?: React.ReactElement
  href?: string
  className?: string
  children: React.ReactNode
}

/** Wraps a control the plan does not include (docs rule U-4): dimmed and inert, with a link to upgrade. */
function LockedControl({ locked, lockedLabel, render, href, className, children }: LockedControlProps) {
  const link = useRender({
    defaultTagName: "a",
    render,
    props: {
      href,
      className:
        "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
      children: (
        <>
          <Lock className="size-4" aria-hidden="true" />
          {lockedLabel}
        </>
      ),
    },
  })
  return (
    <div data-slot="locked-control" data-locked={locked ? "" : undefined} className={cn("flex flex-col gap-1", className)}>
      <div inert={locked} className={cn(locked && "opacity-60")}>
        {children}
      </div>
      {locked ? link : null}
    </div>
  )
}

export { LockedControl }
