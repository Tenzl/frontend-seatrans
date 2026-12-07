"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
interface TurnstileApi {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}
export function Turnstile({
  onToken,
  resetKey = 0,
}: {
  onToken: (token: string) => void;
  resetKey?: number;
}) {
  const node = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  useEffect(() => {
    callback.current = onToken;
  }, [onToken]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    if (!ready || !sitekey || !node.current || !window.turnstile) return;
    const api = window.turnstile;
    const id = api.render(node.current, {
      sitekey,
      action: "inquiry_submit",
      theme: "light",
      callback: (token: string) => {
        setError("");
        callback.current(token);
      },
      "expired-callback": () => callback.current(""),
      "error-callback": () => {
        callback.current("");
        setError("Security verification failed. Please retry.");
        return true;
      },
    });
    return () => {
      api.remove(id);
      callback.current("");
    };
  }, [ready, sitekey, resetKey]);
  if (!sitekey)
    return (
      <p role="alert" className="my-4 text-sm text-destructive">
        Security verification is temporarily unavailable. Please contact us by
        email or phone.
      </p>
    );
  return (
    <div className="my-5">
      <Script
        id="cloudflare-turnstile"
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
        onError={() =>
          setError(
            "Security verification could not load. Please check your connection.",
          )
        }
      />
      <div ref={node} />
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
