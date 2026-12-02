/**
 * What it does: Top-level application container for DIU Energy Telemetry Monitor.
 * Who uses it: Mounted by `frontend/src/main.jsx`.
 * What it talks to: Renders `LandingPage.jsx`.
 */

import LandingPage from "./pages/LandingPage";

export default function App() {
  return <LandingPage />;
}
