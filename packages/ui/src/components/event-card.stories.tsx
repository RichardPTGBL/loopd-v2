import { CalendarPlus } from "lucide-react";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import { EmptyState } from "./empty-state";
import { EventCard, EventCardSkeleton } from "./event-card";

const meta = preview.meta({
  title: "Loopd/EventCard",
  component: EventCard,
  tags: ["autodocs"],
  args: {
    name: "Maya and Dev's wedding",
    level: "pro",
    planLabel: "Pro plan",
    dateLabel: "Event Date 2027-09-14",
    durationLabel: "Ends 14/09/2027",
    createdLabel: "Created on 02/03/2026",
    openLabel: "View Event",
    deleteLabel: "Delete Event",
    onOpen: () => {},
    onDelete: () => {},
  },
  decorators: [(Story) => <div className="w-96 max-w-full"><Story /></div>],
});

export const Owner = meta.story({});

export const EditorNoDelete = meta.story({ args: { onDelete: undefined, level: "free", planLabel: "Free plan" } });

export const LongName = meta.story({
  args: { name: "The Hendricks-Okonkwo family reunion and 50th anniversary garden party weekend" },
});

export const Loading = meta.story({ render: () => <EventCardSkeleton /> });

export const Mobile390 = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
});

export const ArabicRtl = meta.story({
  globals: { direction: "rtl" },
  args: {
    name: "حفل زفاف مايا وديف",
    planLabel: "خطة برو",
    dateLabel: "تاريخ الحدث 2027-09-14",
    durationLabel: "ينتهي 14/09/2027",
    createdLabel: "أُنشئ في 02/03/2026",
    openLabel: "عرض الحدث",
    deleteLabel: "حذف الحدث",
  },
});

export const Empty = meta.story({
  render: () => (
    <EmptyState
      icon={<CalendarPlus />}
      title="No events yet"
      description="Create your first event to start collecting photos and videos from guests."
      action={<Button>Create event</Button>}
    />
  ),
});

export const ErrorState = meta.story({
  render: () => (
    <EmptyState title="Could not load events" description="Check your connection and try again." action={<Button variant="secondary">Retry</Button>} />
  ),
});

export const DeleteConfirm = meta.story({
  render: () => (
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Delete Event"
      description="Delete Maya and Dev's wedding? This cannot be undone."
      confirmLabel="Delete"
      cancelLabel="Cancel"
      onConfirm={() => {}}
    />
  ),
});

export const InGrid = meta.story({
  decorators: [(Story) => <Story />],
  parameters: { layout: "padded" },
  render: (args) => (
    <div className="grid max-w-[1200px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      <EventCard {...args} />
      <EventCard {...args} name="Office summer party" level="free" planLabel="Free plan" onDelete={undefined} durationLabel="" />
      <EventCard {...args} name="The Hendricks-Okonkwo family reunion and 50th anniversary garden party weekend" level="plus" planLabel="Plus plan" />
    </div>
  ),
});

export const ApproveConfirm = meta.story({
  render: () => (
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Approve all waiting"
      description="Every item waiting for approval will be published."
      confirmLabel="Approve all"
      cancelLabel="Cancel"
      confirmVariant="default"
      onConfirm={() => {}}
    />
  ),
});
