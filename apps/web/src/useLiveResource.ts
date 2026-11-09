import { useCallback, useEffect, useState } from "react";

export function useLiveResource<T>(
  active: boolean,
  loader: (signal?: AbortSignal) => Promise<T>,
  errorMessage: string,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setRefreshing(true);
      try {
        const next = await loader(signal);
        setData(next);
        setError(null);
      } catch (cause) {
        if (!(cause instanceof DOMException && cause.name === "AbortError"))
          setError(cause instanceof Error ? cause.message : errorMessage);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loader, errorMessage],
  );

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let timer: number;
    let stopped = false;
    let running = false;
    const poll = async () => {
      if (stopped || running) return;
      if (document.hidden) {
        timer = window.setTimeout(poll, 60_000);
        return;
      }
      running = true;
      await refresh(controller.signal);
      running = false;
      if (!stopped) timer = window.setTimeout(poll, 60_000);
    };
    void poll();
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, refresh]);
  return { data, error, loading, refreshing, refresh };
}
