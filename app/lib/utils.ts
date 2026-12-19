import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merges Tailwind class names; later classes win. Used by the ui/ components. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
