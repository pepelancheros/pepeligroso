import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Every link opens its page at the top. Back, forward and reload (POP) are
// left to the browser.
export function useScrollToTop() {
  const { key, hash } = useLocation();
  const navigationType = useNavigationType();

  // Layout effect: runs before paint, so the old position never shows.
  useLayoutEffect(() => {
    if (navigationType === "POP" || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [key, hash, navigationType]);
}
