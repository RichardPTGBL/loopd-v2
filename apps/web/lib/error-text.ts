import { hasMessage, type MessageKey } from "@loopd/i18n";

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

const codePattern = /^[a-z][a-z0-9_]*$/;

/**
 * Turns an API error code (snake_case) into a translated sentence.
 * Text that is not a code passes through, so already-translated messages are safe to wrap.
 */
export function isErrorCode(message: string): boolean {
  return codePattern.test(message);
}

export function errorText(translate: Translate, message: string): string {
  if (!isErrorCode(message)) {
    return message;
  }
  const key = `error.${message}`;
  return hasMessage(key) ? translate(key) : translate("error.generic", { code: message });
}
