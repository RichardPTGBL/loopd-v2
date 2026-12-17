"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster"
      toastOptions={{
        classNames: {
          toast: "glass-strong! rounded-xl! text-foreground! border-border! font-sans!",
          description: "text-muted-foreground!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
