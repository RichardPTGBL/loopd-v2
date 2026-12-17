import preview from "../../.storybook/preview";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, AlertDialogTrigger } from "./alert-dialog";
import { Button } from "./button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "./dialog";
import { Input } from "./input";
import { Label } from "./label";

const meta = preview.meta({
  title: "Primitives/Dialog",
  component: Dialog,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const CreateEvent = meta.story({
  render: () => (
    <Dialog>
      <DialogTrigger render={<Button />}>Create event</DialogTrigger>
      <DialogContent>
        <DialogTitle>New event</DialogTitle>
        <DialogDescription>Give it a name. You can change everything later.</DialogDescription>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-name">Event name</Label>
          <Input id="ev-name" placeholder="Maya and Dev's wedding" />
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
          <DialogClose render={<Button />}>Create event</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
});

export const CreateEventOpen = meta.story({
  render: () => (
    <Dialog defaultOpen>
      <DialogContent>
        <DialogTitle>New event</DialogTitle>
        <DialogDescription>Give it a name. You can change everything later.</DialogDescription>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ev-name2">Event name</Label>
          <Input id="ev-name2" placeholder="Maya and Dev's wedding" />
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
          <DialogClose render={<Button />}>Create event</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
});

export const ConfirmDelete = meta.story({
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>Delete event</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Delete this event?</AlertDialogTitle>
        <AlertDialogDescription>All 248 photos and videos go with it. This cannot be undone.</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep event</AlertDialogCancel>
          <AlertDialogAction>Delete event</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
});

export const ConfirmDeleteOpen = meta.story({
  render: () => (
    <AlertDialog defaultOpen>
      <AlertDialogContent>
        <AlertDialogTitle>Delete this event?</AlertDialogTitle>
        <AlertDialogDescription>All 248 photos and videos go with it. This cannot be undone.</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep event</AlertDialogCancel>
          <AlertDialogAction>Delete event</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
});
