"use client";

import { useEffect, useState } from "react";

// global-error.jsx catches errors thrown by the root layout itself.
// It cannot use layout children (Header, Footer, Providers) or the MUI theme,
// since the layout crashed. It renders its own <html> and <body>, with the
// theme's colours copied in (ThemeRegistry: light and dark palettes).
const styles = `
  :root {
    color-scheme: light dark;
    --bg: #F3F4F6;
    --paper: #FFFFFF;
    --text: #111827;
    --muted: #4B5563;
    --primary: #2563EB;
    --on-primary: #FFFFFF;
    --border: #E5E7EB;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0F172A;
      --paper: #1E293B;
      --text: #F9FAFB;
      --muted: #9CA3AF;
      --primary: #3B82F6;
      --on-primary: #FFFFFF;
      --border: #334155;
    }
  }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    box-sizing: border-box;
    background: var(--bg);
    color: var(--text);
    font-family: "Inter Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .card {
    background: var(--paper);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 2.5rem 2rem;
    max-width: 480px;
    width: 100%;
    text-align: center;
  }
  .wordmark { font-size: 1.25rem; font-weight: 700; color: var(--primary); margin: 0 0 1.5rem; }
  h1 { font-size: 1.5rem; font-weight: 700; margin: 0 0 0.5rem; }
  p { color: var(--muted); line-height: 1.6; margin: 0 0 2rem; }
  p a { color: var(--primary); }
  .actions { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; }
  .btn {
    font: inherit; font-size: 1rem; font-weight: 600;
    border-radius: 8px; padding: 0.75rem 1.5rem; cursor: pointer;
    text-decoration: none; border: 1px solid var(--primary);
  }
  .btn-primary { background: var(--primary); color: var(--on-primary); }
  .btn-secondary { background: transparent; color: var(--primary); }
`;

export default function GlobalError({ error, reset }) {
  // What they can quote to support; the same id is on the recorded error
  const [reference, setReference] = useState(error?.digest || "");

  useEffect(() => {
    console.error("Root layout error:", error);
    const id = error?.digest || Math.random().toString(36).slice(2, 10);
    setReference(id);
    // Loaded here, so a problem in it can't break this page too
    import("../core/services/crashlytics")
      .then(({ recordFatalError }) => recordFatalError("root_layout_error", {
        error_id: id,
        error_message: error?.message,
        error_stack: error?.stack,
      }))
      .catch(() => {});
  }, [error]);

  const supportUrl = `mailto:support@ccreward.app${reference ? `?subject=${encodeURIComponent(`ccreward error ${reference}`)}` : ""}`;

  return (
    <html lang="en">
      <head>
        <title>Something went wrong | ccreward</title>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>
        <main className="card">
          <div className="wordmark">ccreward</div>
          <h1>Something went wrong</h1>
          <p>
            This page couldn&apos;t load. Try again, or go back to the home page. If it keeps
            happening, email{" "}
            <a href={supportUrl}>support@ccreward.app</a>
            {reference && <> with the reference <strong>{reference}</strong></>}.
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={reset}>
              Try again
            </button>
            {/* A plain link, not next/link: the router may be what crashed */}
            <a className="btn btn-secondary" href="/">
              Go to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
