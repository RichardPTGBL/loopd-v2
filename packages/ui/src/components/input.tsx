import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@loopd/ui/lib/utils"

function Input({ className, type, ...props }: InputPrimitive.Props) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-lg border border-field-edge bg-input px-4 text-base text-foreground shadow-inner transition-all outline-none placeholder:text-muted-foreground [&[type=file]]:cursor-pointer [&[type=file]]:py-2.5 file:me-4 file:cursor-pointer file:border-0 file:bg-transparent file:text-sm file:font-bold file:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/30",
        className
      )}
      {...props}
    />
  )
}

export { Input }
