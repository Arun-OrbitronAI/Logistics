import { createContext, useContext } from "react";
import { type Messages, withFallback } from "./messages";

/** The framework's text and the locale it formats times in. */
export type Language = {
  messages: Messages;
  formatTime: (time: number) => string;
};

/** A Language for a `locale`, or the runtime's default without one. */
export function language(
  messages: Partial<Messages> | undefined,
  locale: string | undefined
): Language {
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  return { messages: withFallback(messages), formatTime: time.format };
}

const LanguageContext = createContext<Language>(language(undefined, undefined));

export const LanguageProvider = LanguageContext.Provider;

/** The framework's text, as the Dashboard above was given it. */
export function useMessages(): Messages {
  return useContext(LanguageContext).messages;
}

/** Formats a time in the Dashboard's `locale`. */
export function useFormatTime(): (time: number) => string {
  return useContext(LanguageContext).formatTime;
}
