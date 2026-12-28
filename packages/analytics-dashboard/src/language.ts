import { createContext, useContext } from "react";
import { type Messages, withFallback } from "./messages";

/** The framework's text, and how it writes and orders in the `locale`. */
export type Language = {
  /** The framework's text: the Product's `messages`, English where none. */
  messages: Messages;
  /** Writes a time, in milliseconds since the epoch, in the `locale`. */
  formatTime: (time: number) => string;
  /** Writes a number in the `locale`. */
  formatNumber: (value: number) => string;
  /** Orders two texts, with the numbers in them by value. */
  compareText: (a: string, b: string) => number;
};

/** A Language for a `locale`, or the runtime's default without one. */
export function language(
  messages: Partial<Messages> | undefined,
  locale: string | undefined
): Language {
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  return {
    messages: withFallback(messages),
    formatTime: time.format,
    formatNumber: new Intl.NumberFormat(locale).format,
    compareText: new Intl.Collator(locale, { numeric: true }).compare,
  };
}

const LanguageContext = createContext<Language>(language(undefined, undefined));

export const LanguageProvider = LanguageContext.Provider;

/**
 * The language of the Dashboard a Widget is shown in: its `messages`, and
 * formats for its `locale` (ADR 0020). For a Widget's component: outside a
 * Dashboard it is English, in the runtime's format.
 */
export function useLanguage(): Language {
  return useContext(LanguageContext);
}

/** The framework's text, as the Dashboard above was given it. */
export function useMessages(): Messages {
  return useLanguage().messages;
}

/** Formats a time in the Dashboard's `locale`. */
export function useFormatTime(): (time: number) => string {
  return useLanguage().formatTime;
}
