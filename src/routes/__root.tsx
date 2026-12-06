import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import { useEffect, useState } from "react";
import type { ErrorComponentProps } from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { seo, SITE_NAME } from "@/lib/seo";
import { LangProvider } from "@/i18n/lang-provider";
import { useSmoothAnchorScroll } from "@/hooks/use-smooth-anchor-scroll";
import { useRevealPage } from "@/hooks/use-reveal-page";
import { useRouterState } from "@tanstack/react-router";
import { FloatingLangSwitcher } from "@/components/floating-lang-switcher";
import { PromotionsDrawer } from "@/components/promotions-drawer";
import { MaintenancePage } from "@/components/maintenance-page";
import { ChatWidget } from "@/components/ai-agent/chat-widget";
import { isSnowSeason, Snowfall } from "@/components/snowfall";
import { ChristmasCorner } from "@/components/christmas-corner";
import { APPLE_TOUCH_ICON, FAVICON_ICO, FAVICON_SVG } from "@/lib/logos";

// Public site is hidden behind a "coming soon" page when this env var is true.
// /admin/* and /api/* always bypass so Andrea can keep working and the iCal
// feed for Airbnb stays live. Flip to "false" (or remove) in Vercel to release.
const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE === "true";
// AI concierge — hidden until we flip it on. /admin/* + /api/* + the
// maintenance page never show it.
const AI_AGENT_ENABLED = import.meta.env.VITE_AI_AGENT === "true";
// "Aktuelle Angebote" button + drawer — off until Jose flips it on in Vercel.
const PROMOTIONS_ENABLED = import.meta.env.VITE_PROMOTIONS === "true";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen flex-col bg-linen">
      <div className="flex flex-1 items-center justify-center px-5 py-24 md:px-10">
        <div className="mx-auto max-w-xl text-center">
          <p className="eyebrow">1782 · Vorpommern</p>
          <h1 className="mt-6 font-display text-[3.5rem] font-light leading-[0.95] text-foreground md:text-[6rem]">
            <span className="italic text-sage-deep">Verlaufen</span>
            <br />
            im Gutshaus.
          </h1>
          <p className="mx-auto mt-8 max-w-md text-base leading-relaxed text-muted-foreground md:text-[1.05rem]">
            Diese Seite kennen wir nicht. Vielleicht wurde sie verschoben, umbenannt — oder es war
            ein Tippfehler. Kein Grund zur Sorge.
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm italic leading-relaxed text-muted-foreground/80">
            This page doesn't exist. · Esta página no existe.
          </p>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="min-h-11 border border-foreground bg-foreground px-6 py-3 text-[11px] uppercase tracking-[0.22em] text-background transition-colors hover:bg-sage-deep hover:border-sage-deep md:px-8 md:py-3.5 md:tracking-[0.28em]"
            >
              Zurück zur Startseite
            </Link>
            <Link
              to="/reservations"
              className="min-h-11 border border-foreground/60 px-6 py-3 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:bg-foreground/5 md:px-8 md:py-3.5 md:tracking-[0.28em]"
            >
              Reservieren
            </Link>
          </div>

          <p className="mt-16 font-display text-4xl italic text-sage-deep opacity-40">404</p>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Fallback for routes that set no head of their own (admin, 404).
      ...seo({ title: SITE_NAME }).meta,
      { name: "author", content: SITE_NAME },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: FAVICON_SVG, type: "image/svg+xml" },
      { rel: "icon", href: FAVICON_ICO, sizes: "any" },
      { rel: "apple-touch-icon", href: APPLE_TOUCH_ICON },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Bulletproof reveal fallback — runs before React hydrates so that
// .reveal sections always become visible, even when:
//   - hydration is slow (Safari with ITP)
//   - the maintenance gate swaps to real content client-side AFTER
//     the initial script already ran (new .reveal nodes appear later)
//   - the user hits back/forward (BFCache)
// Strategy: fire show() multiple times + watch for newly inserted
// .reveal nodes via MutationObserver for the first 6 seconds.
const REVEAL_FALLBACK_SCRIPT = `(function(){
  function show(){
    var els=document.querySelectorAll('.reveal:not(.is-visible)');
    for(var i=0;i<els.length;i++)els[i].classList.add('is-visible');
  }
  function start(){
    show();
    setTimeout(show,150);
    setTimeout(show,600);
    setTimeout(show,1500);
    if(typeof MutationObserver!=='undefined'&&document.body){
      var mo=new MutationObserver(function(){show();});
      mo.observe(document.body,{childList:true,subtree:true});
      setTimeout(function(){mo.disconnect();show();},6000);
    }
    window.addEventListener('pageshow',show);
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',start);
  } else {
    start();
  }
})();`;

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        {/* Reveal: .reveal is visible by default now (see styles.css). The
         * inline script + React-side observer still add .is-visible when
         * possible, but it's purely a progressive enhancement — content
         * never depends on JS to appear. */}
        <script dangerouslySetInnerHTML={{ __html: REVEAL_FALLBACK_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Preview key — when the URL has ?key=PREVIEW_KEY or the easter-egg
// (5 logo clicks on the maintenance page) was triggered, a flag in
// localStorage lets the visitor through the gate on every subsequent
// page load. The flag is per-device.
const PREVIEW_KEY = "1782";
const PREVIEW_STORAGE = "andreashof.preview";

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const bypass = pathname.startsWith("/admin") || pathname.startsWith("/api");

  // Server-side check: if the URL already carries ?key=PREVIEW_KEY, treat
  // the visit as authorised before any JS hydrates. Safari ITP can
  // randomly drop localStorage; this guarantees a working bypass.
  const hasPreviewKey = typeof searchStr === "string" && searchStr.includes(`key=${PREVIEW_KEY}`);

  // SSR sees no localStorage — render the maintenance page first to match
  // the server, then flip after mount if the visitor is whitelisted.
  const [previewUnlocked, setPreviewUnlocked] = useState(false);
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("key") === PREVIEW_KEY) {
        localStorage.setItem(PREVIEW_STORAGE, "1");
        // Strip the param so the URL stays clean and shareable.
        params.delete("key");
        const qs = params.toString();
        const next = window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
        window.history.replaceState({}, "", next);
      }
      if (localStorage.getItem(PREVIEW_STORAGE) === "1") setPreviewUnlocked(true);
    } catch {
      // localStorage unavailable (Safari private mode etc.) — stay gated.
    }
  }, []);

  const showMaintenance = MAINTENANCE_MODE && !bypass && !previewUnlocked && !hasPreviewKey;

  return (
    <QueryClientProvider client={queryClient}>
      <LangProvider>
        <PageVisitTracker />
        {!bypass ? <SeasonalSnow /> : null}
        {showMaintenance ? (
          <MaintenancePage />
        ) : (
          <>
            <GlobalScrollEffects />
            <FloatingLangSwitcher />
            {PROMOTIONS_ENABLED && !bypass ? <PromotionsDrawer /> : null}
            <Outlet />
            {AI_AGENT_ENABLED && !pathname.startsWith("/admin") && !pathname.startsWith("/api") ? (
              <ChatWidget />
            ) : null}
          </>
        )}
      </LangProvider>
    </QueryClientProvider>
  );
}

const ANALYTICS_SESSION_STORAGE = "andreashof.analyticsSession";

function PageVisitTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/api")) return;
    if (navigator.doNotTrack === "1") return;

    let sessionId = "";
    try {
      sessionId = localStorage.getItem(ANALYTICS_SESSION_STORAGE) ?? "";
      if (!sessionId) {
        sessionId =
          globalThis.crypto?.randomUUID?.() ??
          `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(ANALYTICS_SESSION_STORAGE, sessionId);
      }
    } catch {
      // Storage can be unavailable in private browsing. Counting the visit is
      // still useful; it simply won't contribute to the unique-session metric.
    }

    const payload = JSON.stringify({
      path: window.location.pathname,
      referrer: document.referrer,
      language: navigator.language,
      sessionId,
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/track-visit", blob);
      return;
    }

    fetch("/api/track-visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}

function SeasonalSnow() {
  // Client-only: the season depends on the visitor's clock, and a canvas has
  // nothing to render on the server.
  const [show, setShow] = useState(false);
  useEffect(() => setShow(isSnowSeason()), []);
  if (!show) return null;
  return (
    <>
      <ChristmasCorner />
      <Snowfall />
    </>
  );
}

function GlobalScrollEffects() {
  // Render nothing during SSR — everything in this subtree is browser-only
  // (event listeners, IntersectionObserver). Keeping it out of the SSR tree
  // means it can't contribute to any hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return <ClientScrollEffects />;
}

function ClientScrollEffects() {
  useSmoothAnchorScroll();
  // Re-run reveal observers when the route changes so new sections fade in too.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return <RevealScanner key={pathname} />;
}

function RevealScanner() {
  useRevealPage();
  return null;
}
