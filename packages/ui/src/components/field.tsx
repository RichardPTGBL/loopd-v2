"use client"

import * as React from "react"
import { Label } from "./label"

type FieldProps = {
  label: React.ReactNode
  hint?: React.ReactNode
  /** One control (Input, NativeSelect, Textarea). It receives the generated id. */
  children: React.ReactElement<{ id?: string }>
}

/** Label, optional hint and one control, wired together by id. */
function Field({ label, hint, children }: FieldProps) {
  const id = React.useId()
  return (
    <div data-slot="field" className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {React.cloneElement(children, { id })}
    </div>
  )
}

export { Field }
