import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./app/AppShell";
import { LegacyPage } from "./app/LegacyPage";
import { MotionRouter } from "./app/MotionRouter";
import { FillFlow } from "./app/fill/FillFlow";
import { UploadFlow } from "./app/upload/UploadFlow";
import { About } from "./app/screens/About";
import { Help } from "./app/screens/Help";
import { HomeOrIntro } from "./app/screens/Home";
import { WelcomeStart, WelcomeWhat } from "./app/screens/Welcome";
import { Words } from "./app/screens/Words";
import { LazyPage } from "./components/LazyPage";
import { ResultsPage } from "./pages/ResultsPage";
import { TestPage } from "./pages/TestPage";
import { PetitionProvider } from "./state/store";

// Development-only preview of the redesign's building blocks (src/app/kit). Not in production builds.
const KitPage = import.meta.env.DEV ? lazy(() => import("./app/kit/KitPage")) : null;

const loadMap = () => import("./pages/MapPage").then((mod) => ({ default: () => <mod.MapPage /> }));

export function App() {
  return (
    <MotionRouter>
      <PetitionProvider>
        <Routes>
          {KitPage ? (
            <Route
              path="kit/*"
              element={
                <Suspense fallback={null}>
                  <KitPage />
                </Suspense>
              }
            />
          ) : null}
          {/* The redesign (src/app). */}
          <Route element={<AppShell />}>
            <Route index element={<HomeOrIntro />} />
            <Route path="welcome" element={<WelcomeWhat />} />
            <Route path="welcome/safety" element={<Navigate to="/welcome" replace />} />
            <Route path="welcome/start" element={<WelcomeStart />} />
            <Route path="help" element={<Help />} />
            <Route path="words" element={<Words />} />
            <Route path="about" element={<About />} />
            <Route path="fill/*" element={<FillFlow />} />
            <Route path="upload/*" element={<UploadFlow />} />
            {/* Not redesigned yet: printable results (with hiding personal details), the map, and the testers' page. */}
            <Route path="results" element={<LegacyPage><ResultsPage /></LegacyPage>} />
            <Route path="map" element={<LegacyPage><LazyPage load={loadMap} /></LegacyPage>} />
            <Route path="test" element={<LegacyPage><TestPage /></LegacyPage>} />
            <Route path="check" element={<Navigate to="/fill" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PetitionProvider>
    </MotionRouter>
  );
}
