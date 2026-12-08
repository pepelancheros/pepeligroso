import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar/Navbar.jsx";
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
  return (
    <div className="App">
      <header>
        <Navbar />
      </header>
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
    </div>
  );
}

export default App;
