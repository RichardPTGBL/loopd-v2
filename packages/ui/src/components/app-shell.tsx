"use client"

import { useRender } from "@base-ui/react/use-render"
import { Menu, X } from "lucide-react"
import * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

type AppShellProps = {
  brand: React.ReactNode
  /** Navigation content, shown in the sidebar on desktop and a drawer on mobile. */
  sidebar: React.ReactNode
  openMenuLabel: string
  closeMenuLabel: string
  children: React.ReactNode
}

/** Page frame: glass sidebar from md up, top bar plus drawer below. Clicking a link in the drawer closes it. */
function AppShell({ brand, sidebar, openMenuLabel, closeMenuLabel, children }: AppShellProps) {
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false)
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <div data-slot="app-shell" className="min-h-screen text-foreground md:flex">
      <header className="glass sticky top-0 z-30 flex items-center gap-3 rounded-none border-x-0 border-t-0 px-4 py-3 md:hidden">
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-lg border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-expanded={open}
          aria-controls="app-shell-nav"
          aria-label={open ? closeMenuLabel : openMenuLabel}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <div className="font-display text-lg font-extrabold">{brand}</div>
      </header>
      {open ? (
        <button type="button" aria-label={closeMenuLabel} className="fixed inset-0 z-20 bg-primary/10 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)} />
      ) : null}
      <aside
        id="app-shell-nav"
        className={cn(
          "glass-strong fixed start-0 top-[4.25rem] bottom-0 z-30 w-72 overflow-y-auto rounded-none border-y-0 border-s-0 md:sticky md:top-0 md:block md:h-screen md:shrink-0",
          open ? "block" : "hidden"
        )}
        onClick={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}
      >
        <div className="hidden px-6 pt-8 font-display text-xl font-extrabold md:block">{brand}</div>
        <div className="px-6 pt-6 pb-8">{sidebar}</div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function NavSection({ heading, className, children }: { heading: React.ReactNode; className?: string; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <nav aria-labelledby={id} className={cn("mt-6 flex flex-col gap-1 first:mt-0", className)}>
      <p id={id} className="mb-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">{heading}</p>
      {children}
    </nav>
  )
}

type NavItemProps = useRender.ComponentProps<"a"> & { active?: boolean }

/** Sidebar link. Pass a router link through `render`, for example render={<Link href="/events" />}. */
function NavItem({ active, className, render, ...props }: NavItemProps) {
  return useRender({
    defaultTagName: "a",
    render,
    props: {
      "aria-current": active ? "page" : undefined,
      "data-active": active ? "" : undefined,
      className: cn(
        "flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold outline-none transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring/50 data-active:bg-primary data-active:text-primary-foreground",
        className
      ),
      ...props,
    },
  })
}

export { AppShell, NavSection, NavItem }
