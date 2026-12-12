import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

// True while the OS asks for reduced motion. Follows the setting live, so
// toggling it with the page open takes effect without a reload.
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia(QUERY).matches
  );

  useEffect(() => {
    const query = window.matchMedia(QUERY);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}
