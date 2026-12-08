import { HelpPage } from "./pages/HelpPage";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { FormPage } from "./pages/FormPage";
import { AboutPage } from "./pages/AboutPage";
import { GlossaryPage } from "./pages/GlossaryPage";
import { TestPage } from "./pages/TestPage";
import { LazyPage } from "./components/LazyPage";
import { PetitionProvider } from "./state/store";

const loadMap = () => import("./pages/MapPage").then((mod) => ({ default: () => <mod.MapPage /> }));

function ToSection({ hash }: { hash: string }) {
  return <Navigate to={{ pathname: "/", hash }} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <PetitionProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<HomePage />} />
            <Route path="upload" element={<ToSection hash="#check-file" />} />
            <Route path="check" element={<FormPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="map" element={<LazyPage load={loadMap} />} />
            <Route path="words" element={<GlossaryPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="test" element={<TestPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </PetitionProvider>
    </BrowserRouter>
  );
}
