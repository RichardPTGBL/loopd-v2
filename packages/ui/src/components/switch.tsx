import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "@loopd/ui/lib/utils"

/** Two-position slider. Checked is the right-hand (inline-end) position. */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-field-edge bg-input transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 data-checked:border-transparent data-checked:bg-primary",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none absolute start-1 size-5 rounded-full bg-foreground shadow-sm transition-transform data-checked:bg-primary-foreground data-checked:ltr:translate-x-5 data-checked:rtl:-translate-x-5 motion-reduce:transition-none"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
