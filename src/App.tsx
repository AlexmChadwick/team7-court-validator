import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { AboutPage } from "./pages/AboutPage";
import { GlossaryPage } from "./pages/GlossaryPage";
import { HelpPage } from "./pages/HelpPage";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { UploadPage } from "./pages/UploadPage";
import { ReviewPage } from "./pages/ReviewPage";
import { MapPage } from "./pages/MapPage";
import { PetitionProvider } from "./state/store";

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
