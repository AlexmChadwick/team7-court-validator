import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { ReviewPage } from "./pages/ReviewPage";
import { UploadPage } from "./pages/UploadPage";
import { PetitionProvider } from "./state/store";

// The check flow (upload, review, results) stays in the main bundle. Rule checks run on this device
// and must keep working if the connection drops after the app loads. The heavy PDF, OCR, and
// redaction code is still split out by dynamic imports inside those pages.
const AboutPage = lazy(() => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const GlossaryPage = lazy(() => import("./pages/GlossaryPage").then((m) => ({ default: m.GlossaryPage })));
const HelpPage = lazy(() => import("./pages/HelpPage").then((m) => ({ default: m.HelpPage })));
const MapPage = lazy(() => import("./pages/MapPage").then((m) => ({ default: m.MapPage })));

export function App() {
  return (
    <BrowserRouter>
      <PetitionProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<HomePage />} />
            <Route path="upload" element={<UploadPage />} />
            <Route path="check" element={<ReviewPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="map" element={<MapPage />} />
            <Route path="words" element={<GlossaryPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </PetitionProvider>
    </BrowserRouter>
  );
}
