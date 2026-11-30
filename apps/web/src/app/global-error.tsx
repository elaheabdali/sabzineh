"use client";

/**
 * Last-resort error page (Phase 11) for failures in the root layout
 * itself, where no i18n provider exists — static bilingual copy and
 * inline styles only, mirroring the brand palette.
 */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FAF6EE",
          fontFamily: "system-ui, sans-serif",
          color: "#1C2420",
        }}
      >
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 900 }}>مشکلی پیش آمد</h1>
          <p style={{ color: "#5A6660", fontSize: "0.9rem" }}>
            Something went wrong. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1rem",
              border: "none",
              cursor: "pointer",
              borderRadius: "999px",
              background: "#2F5D33",
              color: "#fff",
              padding: "0.75rem 1.75rem",
              fontWeight: 800,
              fontSize: "0.9rem",
            }}
          >
            تلاش دوباره · Retry
          </button>
        </div>
      </body>
    </html>
  );
}
