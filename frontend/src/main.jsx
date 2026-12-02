/**
 * What it does: Mounts the React application into `#root` inside `index.html` and loads the global design stylesheet.
 * Who uses it: Loaded by `frontend/index.html`.
 * What it talks to: Renders `App.jsx` and loads `index.css`.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
