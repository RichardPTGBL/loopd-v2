import type * as React from "react"
import { Button } from "./button"
import { Card, CardContent, CardHeader, CardTitle } from "./card"
import { PlanBadge, type PlanLevel } from "./plan-badge"
import { Skeleton } from "./skeleton"

type EventCardProps = {
  name: string
  level: PlanLevel
  planLabel: string
  dateLabel: string
  durationLabel?: string
  createdLabel: string
  openLabel: string
  onOpen: () => void
  deleteLabel?: string
  onDelete?: () => void
}

/** One event in the event list. Delete is shown only when the caller passes onDelete (owners). */
function EventCard(props: EventCardProps) {
  const { name, level, planLabel, dateLabel, durationLabel, createdLabel, openLabel, onOpen, deleteLabel, onDelete } = props
  return (
    <Card interactive data-slot="event-card">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="min-w-0 break-words">{name}</CardTitle>
          {onDelete ? (
            <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}>
              {deleteLabel}
            </Button>
          ) : null}
        </div>
        <PlanBadge level={level}>{planLabel}</PlanBadge>
      </CardHeader>
      <CardContent className="gap-1 text-sm">
        <p>{dateLabel}</p>
        {durationLabel ? <p className="text-muted-foreground">{durationLabel}</p> : null}
        <p>{createdLabel}</p>
      </CardContent>
      <Button variant="secondary" size="sm" className="self-start" onClick={onOpen}>
        {openLabel}
      </Button>
    </Card>
  )
}

function EventCardSkeleton(props: React.ComponentProps<typeof Card>) {
  return (
    <Card aria-hidden="true" {...props}>
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-6 w-16" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
    </Card>
  )
}

export { EventCard, EventCardSkeleton }
