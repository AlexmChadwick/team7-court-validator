import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { HomePage } from "./pages/HomePage";
import { ResultsPage } from "./pages/ResultsPage";
import { FormPage } from "./pages/FormPage";
import { PetitionProvider } from "./state/store";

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
            <Route path="help" element={<ToSection hash="#get-help" />} />
            <Route path="map" element={<ToSection hash="#resource-map" />} />
            <Route path="words" element={<ToSection hash="#word-list" />} />
            <Route path="about" element={<ToSection hash="#about" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </PetitionProvider>
    </BrowserRouter>
  );
}
