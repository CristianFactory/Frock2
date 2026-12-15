import React, { createContext, useCallback, useContext, useState } from "react";

export type AppRoute =
  | "/"
  | "/coops"
  | "/eggs"
  | "/health"
  | "/feed"
  | "/economy"
  | "/stats"
  | "/reminders"
  | "/modules"
  | "/collection"
  | "/settings"
  | `/coops/${string}`
  | `/hens/${string}`
  | `/buyers/${string}`;

interface RouteEntry {
  route: AppRoute;
  params: URLSearchParams;
  hash: string;
}

interface RouterContextValue {
  route: AppRoute;
  params: URLSearchParams;
  hash: string;
  history: AppRoute[];
  navigate: (to: string) => void;
  goBack: () => void;
}

function parseDestination(input: string): RouteEntry {
  let raw = input.trim();
  let hash = "";
  const hashIdx = raw.indexOf("#");
  if (hashIdx !== -1) {
    hash = raw.slice(hashIdx + 1);
    raw = raw.slice(0, hashIdx);
  }
  let query = "";
  const qIdx = raw.indexOf("?");
  if (qIdx !== -1) {
    query = raw.slice(qIdx + 1);
    raw = raw.slice(0, qIdx);
  }
  if (raw.startsWith("/(tabs)")) {
    raw = raw.slice("/(tabs)".length) || "/";
  }
  if (raw === "/index" || raw === "") {
    raw = "/";
  }
  return {
    route: raw as AppRoute,
    params: new URLSearchParams(query),
    hash,
  };
}

const RouterContext = createContext<RouterContextValue>({
  route: "/",
  params: new URLSearchParams(),
  hash: "",
  history: ["/"],
  navigate: () => {},
  goBack: () => {},
});

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<RouteEntry[]>([
    { route: "/", params: new URLSearchParams(), hash: "" },
  ]);
  const current = entries[entries.length - 1] ?? {
    route: "/",
    params: new URLSearchParams(),
    hash: "",
  };

  const navigate = useCallback((to: string) => {
    const parsed = parseDestination(to);
    setEntries((prev) => {
      const top = prev[prev.length - 1];
      if (
        top &&
        top.route === parsed.route &&
        top.params.toString() === parsed.params.toString() &&
        top.hash === parsed.hash
      ) {
        return prev;
      }
      return [...prev, parsed];
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const goBack = useCallback(() => {
    setEntries((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <RouterContext.Provider
      value={{
        route: current.route,
        params: current.params,
        hash: current.hash,
        history: entries.map((e) => e.route),
        navigate,
        goBack,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useAppRouter(): RouterContextValue {
  return useContext(RouterContext);
}
