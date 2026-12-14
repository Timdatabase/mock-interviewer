import { useEffect } from "react";

export function useMicShortcut(enabled: boolean, toggle: () => void) {
  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      if (
        event.code !== "KeyM" ||
        !event.altKey ||
        !event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.isComposing ||
        !event.isTrusted
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) toggle();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [enabled, toggle]);
}
