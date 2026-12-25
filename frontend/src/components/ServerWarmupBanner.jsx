import { useEffect, useState } from "react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "";

export default function ServerWarmupBanner() {
  const [status, setStatus] = useState("idle"); // idle | waking | ready | timeout
  const [attemptKey, setAttemptKey] = useState(0);

  useEffect(() => {
    const baseUrl = RAW_API_URL.replace(/\/+$/, "");
    if (!baseUrl) return;

    const isLocalUrl =
      baseUrl.includes("127.0.0.1") || baseUrl.includes("localhost");
    const isBrowserLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    if (isLocalUrl && !isBrowserLocal) {
      return;
    }

    let cancelled = false;
    let showTimer = null;
    let retryTimer = null;
    let hideTimer = null;
    const startedAt = Date.now();
    const maxWaitMs = 90000;

    showTimer = setTimeout(() => {
      if (!cancelled) setStatus("waking");
    }, 1200);

    const pingHealth = async () => {
      if (cancelled) return;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        const res = await fetch(`${baseUrl}/health`, {
          method: "GET",
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          clearTimeout(showTimer);
          if (!cancelled) {
            setStatus((prev) => {
              if (prev === "waking" || prev === "timeout") {
                hideTimer = setTimeout(() => {
                  if (!cancelled) setStatus("idle");
                }, 2200);
                return "ready";
              }
              return "idle";
            });
          }
          return;
        }
      } catch {
        clearTimeout(timeoutId);
      }

      if (!cancelled) {
        if (Date.now() - startedAt < maxWaitMs) {
          retryTimer = setTimeout(pingHealth, 3500);
        } else {
          clearTimeout(showTimer);
          setStatus("timeout");
          hideTimer = setTimeout(() => {
            if (!cancelled) setStatus("idle");
          }, 6000);
        }
      }
    };

    pingHealth();

    return () => {
      cancelled = true;
      clearTimeout(showTimer);
      clearTimeout(retryTimer);
      clearTimeout(hideTimer);
    };
  }, [attemptKey]);

  if (status === "idle") return null;

  const isReady = status === "ready";
  const isTimeout = status === "timeout";

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "11px 16px",
        borderRadius: "12px",
        background: "rgba(15, 17, 23, 0.94)",
        color: "#f4f4f5",
        border: `1px solid ${
          isReady
            ? "rgba(74, 222, 128, 0.45)"
            : isTimeout
              ? "rgba(248, 113, 113, 0.45)"
              : "rgba(250, 204, 21, 0.45)"
        }`,
        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.35)",
        fontSize: "13.5px",
        fontWeight: 500,
        backdropFilter: "blur(10px)",
      }}
    >
      <span
        style={{
          width: "9px",
          height: "9px",
          borderRadius: "50%",
          background: isReady ? "#4ade80" : isTimeout ? "#f87171" : "#facc15",
          boxShadow: isReady
            ? "0 0 8px rgba(74, 222, 128, 0.8)"
            : isTimeout
              ? "0 0 8px rgba(248, 113, 113, 0.8)"
              : "0 0 8px rgba(250, 204, 21, 0.8)",
          flexShrink: 0,
        }}
      />
      <span>
        {isReady
          ? "Server is ready!"
          : isTimeout
            ? "Server is still waking up."
            : "Server is starting up, ~1 minute..."}
      </span>
      {isTimeout && (
        <button
          type="button"
          onClick={() => {
            setStatus("waking");
            setAttemptKey((k) => k + 1);
          }}
          style={{
            background: "rgba(255,255,255,0.1)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: "6px",
            padding: "3px 8px",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      )}
      <button
        type="button"
        onClick={() => setStatus("idle")}
        aria-label="Dismiss"
        style={{
          background: "transparent",
          color: "#a1a1aa",
          border: "none",
          fontSize: "16px",
          lineHeight: 1,
          cursor: "pointer",
          padding: "0 2px",
        }}
      >
        ×
      </button>
    </div>
  );
}
