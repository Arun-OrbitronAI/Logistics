let fallbackCount = 0;

/**
 * A new ID for a Tab or a Placement: `crypto.randomUUID` where the browser
 * offers it (only on secure origins), and otherwise one made from the time,
 * a count and a random number.
 */
export function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  fallbackCount += 1;
  return [Date.now(), fallbackCount, Math.random()]
    .map((part) => part.toString(36).replace("0.", ""))
    .join("-");
}
