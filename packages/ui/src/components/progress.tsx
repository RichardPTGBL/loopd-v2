import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cn } from "@loopd/ui/lib/utils"

function Progress({ className, ...props }: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root data-slot="progress" className={cn("w-full", className)} {...props}>
      <ProgressPrimitive.Track className="h-2.5 w-full overflow-hidden rounded-full bg-foreground/10">
        <ProgressPrimitive.Indicator className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none" />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  )
}

export { Progress }
