"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const DEBOUNCE_MS = 400;

/** A list's search box and filters, kept in the page address. */
export function useListQuery(basePath: string) {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [loading, startLoading] = useTransition();

  // Where the list is heading, which is ahead of `params` while a page loads:
  // a search and a filter sent close together must not undo each other.
  const latest = useRef(params.toString());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  // The address changed without us (Back, a sort link): follow it.
  useEffect(() => {
    if (loading || params.toString() === latest.current) return;
    stopTimer();
    latest.current = params.toString();
    setQuery(params.get("q") ?? "");
  }, [params, loading]);

  const go = (qs: string) => {
    stopTimer();
    latest.current = qs;
    startLoading(() => router.push(qs ? `${basePath}?${qs}` : basePath));
  };

  const push = (patch: Record<string, string>) => {
    const next = new URLSearchParams(latest.current);
    // Text typed but not yet searched for goes along with a filter.
    const typed: Record<string, string> = timer.current ? { q: query.trim() } : {};
    for (const [key, value] of Object.entries({ ...typed, ...patch })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    // Any change to the query or filters invalidates the current page.
    next.delete("page");
    go(next.toString());
  };

  /** Typing searches by itself after a short pause. */
  const type = (value: string) => {
    setQuery(value);
    stopTimer();
    const q = value.trim();
    if (q === (new URLSearchParams(latest.current).get("q") ?? "")) return;
    timer.current = setTimeout(() => push({ q }), DEBOUNCE_MS);
  };

  const clear = () => {
    setQuery("");
    go("");
  };

  return { params, query, type, push, clear };
}
