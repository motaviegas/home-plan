import { afterEach } from "vitest";

if (typeof window !== "undefined" && typeof window.PointerEvent === "undefined") {
  (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = MouseEvent;
}

afterEach(() => {
  if (typeof document !== "undefined") {
    document.body.innerHTML = "";
  }
  // Remembered viewer positions (localStorage) must not leak between tests.
  try {
    if (typeof localStorage !== "undefined") localStorage.clear();
  } catch {
    /* storage unavailable */
  }
});
