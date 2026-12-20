import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import { normalizeUiScalePreference } from "./core/models";
import "./index.css";

try {
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const raw = window.localStorage.getItem("flock:app_settings:v1");
    const parsed = raw ? (JSON.parse(raw) as { uiScale?: unknown }) : null;
    document.documentElement.dataset.uiScale = normalizeUiScalePreference(parsed?.uiScale);
  }
} catch {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.uiScale = "S";
  }
}

if (import.meta.env.PROD) {
  registerSW({ immediate: true });
} else if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => undefined);
  if ("caches" in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => undefined);
  }
}

createRoot(document.getElementById("root")!).render(<App />);
