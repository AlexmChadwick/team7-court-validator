import { BrowserRouter, Route, Routes } from "react-router-dom";
import { LazyPage, type PageLoader } from "./components/LazyPage";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { FormPage } from "./pages/FormPage";
import { UploadPage } from "./pages/UploadPage";
import { PetitionProvider } from "./state/store";

// The check flow (upload, the guided form, results) stays in the main bundle. Rule checks run on this device
// and must keep working if the connection drops after the app loads. The heavy PDF, OCR, and
// redaction code is still split out by dynamic imports inside those pages.
const loadAbout: PageLoader = () => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage }));
const loadGlossary: PageLoader = () => import("./pages/GlossaryPage").then((m) => ({ default: m.GlossaryPage }));
const loadHelp: PageLoader = () => import("./pages/HelpPage").then((m) => ({ default: m.HelpPage }));
const loadMap: PageLoader = () => import("./pages/MapPage").then((m) => ({ default: m.MapPage }));

export function App() {
  return (
    <BrowserRouter>
      <PetitionProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<HomePage />} />
            <Route path="upload" element={<UploadPage />} />
            <Route path="check" element={<FormPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="help" element={<LazyPage load={loadHelp} />} />
            <Route path="map" element={<LazyPage load={loadMap} />} />
            <Route path="words" element={<LazyPage load={loadGlossary} />} />
            <Route path="about" element={<LazyPage load={loadAbout} />} />
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </PetitionProvider>
    </BrowserRouter>
  );
}
