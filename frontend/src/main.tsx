import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, createRoutesFromElements } from "react-router";
import { RouterProvider } from "react-router/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { appRoutes } from "./app/App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ToastProvider } from "./components/ui/Toast";
import { initFocusModality } from "./lib/focus";
import { initTheme } from "./lib/theme";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./styles.css";
import "./social.css";
import "./academic.css";
import "./phase4.css";
import "./rewards.css";
import "./workspace.css";
import "./editorial.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/components.css";
import "./styles/feed.css";
import "./styles/chat.css";
import "./styles/profile.css";
import "./styles/academic.css";
import "./styles/teaching.css";
import "./styles/moderation.css";
initTheme();
initFocusModality();
const router = createBrowserRouter(createRoutesFromElements(appRoutes));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: false, refetchOnWindowFocus: false },
    // An offline user action should fail now and keep its draft, not queue a write.
    mutations: { retry: false, networkMode: "always" },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ErrorBoundary><RouterProvider router={router} /></ErrorBoundary>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
