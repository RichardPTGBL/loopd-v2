"use client"

import { UploadCloud } from "lucide-react"
import * as React from "react"
import { cn } from "@loopd/ui/lib/utils"
import { Progress } from "./progress"

type UploadDropzoneProps = {
  title: string
  hint?: string
  accept?: string
  multiple?: boolean
  disabled?: boolean
  /** 0 to 100 while an upload runs; leave undefined when idle. */
  progress?: number
  /** Shown under the zone as an alert. */
  error?: string
  onFiles: (files: File[]) => void
  className?: string
}

/** Click or drop target for picking media. The real file input stays focusable inside the label. */
function UploadDropzone({ title, hint, accept, multiple, disabled, progress, error, onFiles, className }: UploadDropzoneProps) {
  const [dragging, setDragging] = React.useState(false)
  const take = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <label
        data-slot="upload-dropzone"
        data-dragging={dragging ? "" : undefined}
        aria-disabled={disabled}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (!disabled) take(event.dataTransfer.files)
        }}
        className={cn(
          "glass flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/50 px-6 py-10 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary data-dragging:border-primary data-dragging:bg-primary/10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 motion-reduce:transition-none"
        )}
      >
        <UploadCloud className="size-10 text-primary" aria-hidden="true" />
        <span className="font-display text-lg font-bold">{title}</span>
        {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => {
            take(event.target.files)
            event.target.value = ""
          }}
        />
      </label>
      {progress !== undefined ? <Progress value={progress} aria-label={title} /> : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export { UploadDropzone }
