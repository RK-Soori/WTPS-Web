"use client";

/**
 * SuppressBrowserExtensionWarnings
 *
 * Some browser extensions (Bitdefender, Kaspersky, Avast, etc.) inject custom
 * attributes such as `bis_skin_checked="1"` or `bis_size` into DOM elements
 * *before* React 19 hydrates the page. React 19 treats any attribute mismatch
 * as a console error ΓÇö even when the mismatch is caused by a third-party
 * extension that we cannot control.
 *
 * The patching is done at module-evaluation time (not inside useEffect) so
 * that it runs *before* React's hydration pass, which is when the warning fires.
 *
 * Only warnings that exclusively contain browser-extension fingerprints are
 * suppressed. Every other console.error is passed through unchanged.
 */

// Extension-injected attribute names to suppress
const EXTENSION_ATTRS = [
  "bis_skin_checked",
  "bis_size",
  "data-bis",
  "vt-injected", // Virus Total extension
  "data-lastpass", // LastPass
  "data-dashlane",  // Dashlane
];

function isBrowserExtensionHydrationWarning(args: unknown[]): boolean {
  const msg = args[0];
  if (typeof msg !== "string") return false;

  // React 19's hydration mismatch message template
  const isHydrationMsg =
    msg.includes("hydration") ||
    msg.includes("Hydration") ||
    msg.includes("did not match") ||
    msg.includes("tree hydrated");

  if (!isHydrationMsg) return false;

  // Check if any of the stringified args contain an extension attribute
  const fullText = args
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a) ?? ""))
    .join(" ");

  return EXTENSION_ATTRS.some((attr) => fullText.includes(attr));
}

if (typeof window !== "undefined") {
  const _consoleError = console.error.bind(console);
  // eslint-disable-next-line no-console
  console.error = (...args: Parameters<typeof console.error>) => {
    if (isBrowserExtensionHydrationWarning(args)) {
      // Silently suppress ΓÇö this is a browser extension, not a real bug
      return;
    }
    _consoleError(...args);
  };
}

export default function SuppressBrowserExtensionWarnings() {
  return null;
}
