import type messages from '../../public/_locales/hr/messages.json';

export type MessageKey = keyof typeof messages;

export function localize(
  key: MessageKey,
  substitutions?: string | string[]
): string {
  return chrome.i18n.getMessage(key, substitutions);
}

export function getMessageLocale(): string {
  return localize('locale');
}
