"use client"

import * as React from "react"
import { cn } from "@loopd/ui/lib/utils"
import { Checkbox } from "./checkbox"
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

type CheckFieldProps = {
  label: React.ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
  labelClassName?: string
  checkboxClassName?: string
}

/** Checkbox with its label, wired together by id. */
function CheckField({ label, checked, onChange, disabled, className, labelClassName, checkboxClassName }: CheckFieldProps) {
  const id = React.useId()
  return (
    <div data-slot="check-field" className={cn("flex items-center gap-3", className)}>
      <Checkbox id={id} checked={checked} disabled={disabled}
        onCheckedChange={(value) => onChange(value)}
        className={checkboxClassName}
      />
      <Label htmlFor={id} className={cn("font-semibold", labelClassName)}>
        {label}
      </Label>
    </div>
  )
}

export { Field, CheckField }
