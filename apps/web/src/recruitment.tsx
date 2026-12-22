import "@fontsource-variable/plus-jakarta-sans";
import "@mk/ui/tokens.css";
import "./style.css";
import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";

const ClerkApp = lazy(() => import("./clerk-app"));
const Planner = lazy(() => import("./planner"));
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Suspense fallback={<p role="status">Memuat akun…</p>}>
      {location.pathname === "/perangkat" ? (
        <>
          <header>
            <div className="wrap workspaceBar">
              <a href="/">Kembali ke Magangkuy</a>
            </div>
          </header>
          <Planner connected />
        </>
      ) : (
        <ClerkApp publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? ""} />
      )}
    </Suspense>,
  );
