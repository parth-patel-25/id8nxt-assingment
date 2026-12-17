import { useCallback, useEffect, useState } from "react";
import { fetchUsage } from "../api/usage";
import type { UsageResponse } from "../types/usage";

interface UsageState {
  data: UsageResponse | null;
  loading: boolean;
  error: string | null;
}

export function useUsageData(service: string) {
  const [state, setState] = useState<UsageState>({
    data: null,
    loading: true,
    error: null,
  });
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ data: previous.data, loading: true, error: null }));

    fetchUsage(service, controller.signal)
      .then((data) => {
        setState({ data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setState({
          data: null,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Something went wrong while loading usage data.",
        });
      });

    return () => controller.abort();
  }, [service, requestKey]);

  const refetch = useCallback(() => {
    setRequestKey((key) => key + 1);
  }, []);

  return { ...state, refetch };
}
