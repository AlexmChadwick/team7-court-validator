import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./app/AppShell";
import { FillFlow } from "./app/fill/FillFlow";
import { UploadFlow } from "./app/upload/UploadFlow";
import { About } from "./app/screens/About";
import { Help } from "./app/screens/Help";
import { HomeOrIntro } from "./app/screens/Home";
import { WelcomeSafety, WelcomeStart, WelcomeWhat } from "./app/screens/Welcome";
import { Words } from "./app/screens/Words";
import { LazyPage } from "./components/LazyPage";
import { Shell } from "./components/Shell";
import { FormPage } from "./pages/FormPage";
import { ResultsPage } from "./pages/ResultsPage";
import { TestPage } from "./pages/TestPage";
import { PetitionProvider } from "./state/store";

// Development-only preview of the redesign's building blocks (src/app/kit). Not in production builds.
const KitPage = import.meta.env.DEV ? lazy(() => import("./app/kit/KitPage")) : null;

const loadMap = () => import("./pages/MapPage").then((mod) => ({ default: () => <mod.MapPage /> }));

export function App() {
  return (
    <BrowserRouter>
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
            <Route path="welcome/safety" element={<WelcomeSafety />} />
            <Route path="welcome/start" element={<WelcomeStart />} />
            <Route path="help" element={<Help />} />
            <Route path="words" element={<Words />} />
            <Route path="about" element={<About />} />
            <Route path="fill/*" element={<FillFlow />} />
            <Route path="upload/*" element={<UploadFlow />} />
          </Route>
          {/* Old pages still in use: printable results (linked from upload results and About), the old guided form it links to, and the map. */}
          <Route element={<Shell />}>
            <Route path="check" element={<FormPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="map" element={<LazyPage load={loadMap} />} />
            <Route path="test" element={<TestPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PetitionProvider>
    </BrowserRouter>
  );
}
