import { lazy, Suspense, useMemo, useState } from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar/Navbar.jsx";
import { useScrollToTop } from "./utilities/useScrollToTop.jsx";
import { SpaceModeContext } from "./utilities/useSpaceMode.jsx";
import { HomeView } from "./views/Home/Home.jsx";
import { PhotographyView } from "./views/Photography/Photography.jsx";

// Lazy-loaded so three/R3F/drei land in their own chunk and Home and
// Photography never download them. React.lazy expects a default export.
const AroundTheWorldView = lazy(() =>
  import(
    /* webpackChunkName: "around-the-world" */ "./views/AroundTheWorld/AroundTheWorld.jsx"
  ).then((module) => ({ default: module.AroundTheWorldView }))
);

function App() {
  useScrollToTop();

  // Set by /around-the-world (useSpaceMode), read by the navbar.
  const [spaceMode, setSpaceMode] = useState(false);
  const spaceModeValue = useMemo(() => [spaceMode, setSpaceMode], [spaceMode]);

  return (
    <div className="App">
      <header>
        <Navbar spaceMode={spaceMode} />
      </header>
      <SpaceModeContext.Provider value={spaceModeValue}>
        <Routes>
          <Route path="/" element={<HomeView />} />
          <Route path="/photography" element={<PhotographyView />} />
          <Route path="/photography/:slug" element={<PhotographyView />} />
          <Route
            path="/around-the-world"
            element={
              <Suspense fallback={null}>
                <AroundTheWorldView />
              </Suspense>
            }
          />
        </Routes>
      </SpaceModeContext.Provider>
    </div>
  );
}

export default App;
