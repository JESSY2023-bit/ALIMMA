// src/main.jsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { AuthProvider } from "./contexts/AuthContext"; // 
import App from "./App.jsx";
import "./index.css";
import "./styles/tunnel-search.css";
import "./styles/achat.css";
import "./styles/aide.css";
import "./styles/vendeur.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0, // ⚠️ Recommandé : ne jamais retenter une mutation automatiquement
    },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
      {/* Outil de développement (icône ronde en bas à droite) : il montre les
          données chargées depuis l'API. Seulement en développement : ni en
          démo (--mode demo), ni dans le build de production. */}
      {import.meta.env.MODE === "development" && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  </StrictMode>
);