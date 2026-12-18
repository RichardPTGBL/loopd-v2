import { toast } from "@loopd/ui/components/sonner";
import type { MessageKey } from "@loopd/i18n";
import { errorText, isErrorCode } from "./error-text";

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Shows the result of an action as a toast, so it is visible wherever the page is scrolled. */
export function notify(translate: Translate, message: string): void {
  const text = errorText(translate, message);
  if (isErrorCode(message)) {
    toast.error(text);
  } else {
    toast.success(text);
  }
}
