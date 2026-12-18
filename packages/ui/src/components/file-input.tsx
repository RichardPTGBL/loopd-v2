"use client"

import * as React from "react"
import { cn } from "@loopd/ui/lib/utils"
import { buttonVariants } from "./button"

type FileInputProps = {
  id?: string
  /** Accessible name when no visible label points at the input. */
  label?: string
  accept?: string
  disabled?: boolean
  /** Button text, translated by the caller. */
  chooseLabel: string
  /** Shown while no file is chosen, translated by the caller. */
  emptyLabel: string
  onFile: (file: File) => void
  className?: string
}

/** File picker whose button and status text come from props, so they follow the UI language. */
function FileInput({ id, label, accept, disabled, chooseLabel, emptyLabel, onFile, className }: FileInputProps) {
  const [name, setName] = React.useState("")
  const generated = React.useId()
  const inputId = id ?? generated
  return (
    <div data-slot="file-input" className={cn("flex items-center gap-3", className)}>
      <input
        id={inputId}
        aria-label={label}
        type="file"
        accept={accept}
        disabled={disabled}
        className="peer sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) {
            return
          }
          setName(file.name)
          onFile(file)
        }}
      />
      <label
        htmlFor={inputId}
        className={cn(
          buttonVariants({ variant: "secondary", size: "sm" }),
          "cursor-pointer peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:pointer-events-none peer-disabled:opacity-50"
        )}
      >
        {chooseLabel}
      </label>
      <span className="min-w-0 truncate text-sm text-muted-foreground">{name || emptyLabel}</span>
    </div>
  )
}

export { FileInput }
