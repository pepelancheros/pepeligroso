import { createContext, useContext, useLayoutEffect } from "react";

// [spaceMode, setSpaceMode]. App.jsx owns the state: it's the only common
// parent of the navbar and the routes, which are siblings.
export const SpaceModeContext = createContext([false, () => {}]);

// For the page that owns space mode (/around-the-world). Returns
// [spaceMode, setSpaceMode] and switches it off when the page unmounts.
export function useSpaceMode() {
  const [spaceMode, setSpaceMode] = useContext(SpaceModeContext);

  // Layout effect: its cleanup and the re-render it triggers both happen
  // before the browser paints, so the next page never shows a dark frame.
  useLayoutEffect(() => () => setSpaceMode(false), [setSpaceMode]);

  return [spaceMode, setSpaceMode];
}
