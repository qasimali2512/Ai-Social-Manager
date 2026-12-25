import { useEffect, useState } from "react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "";

export default function ServerWarmupBanner() {
  const [status, setStatus] = useState("idle"); // idle | waking | ready

  useEffect(() => {
    const baseUrl = RAW_API_URL.replace(/\/+$/, "");
    if (!baseUrl) return;

    let cancelled = false;
    let showTimer = null;
    let retryTimer = null;
    let hideTimer = null;
    const startedAt = Date.now();
    const maxWaitMs = 75000;

    // Only show banner if backend takes > 1.2s (sleeping / cold start)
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
              if (prev === "waking") {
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

      if (!cancelled && Date.now() - startedAt < maxWaitMs) {
        retryTimer = setTimeout(pingHealth, 3000);
      }
    };

    pingHealth();

    return () => {
      cancelled = true;
      clearTimeout(showTimer);
      clearTimeout(retryTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (status === "idle") return null;

  const isReady = status === "ready";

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
        padding: "12px 18px",
        borderRadius: "12px",
        background: "rgba(15, 17, 23, 0.94)",
        color: "#f4f4f5",
        border: `1px solid ${isReady ? "rgba(74, 222, 128, 0.45)" : "rgba(250, 204, 21, 0.45)"}`,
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
          background: isReady ? "#4ade80" : "#facc15",
          boxShadow: isReady
            ? "0 0 8px rgba(74, 222, 128, 0.8)"
            : "0 0 8px rgba(250, 204, 21, 0.8)",
          flexShrink: 0,
        }}
      />
      <span>
        {isReady
          ? "Server is ready!"
          : "Server is starting up, ~1 minute..."}
      </span>
    </div>
  );
}
