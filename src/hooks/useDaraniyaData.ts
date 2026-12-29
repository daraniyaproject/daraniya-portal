import { useCallback, useEffect, useState } from 'react';
import { fetchAllDaraniyaDatasets } from '../data/fetchDatasets';
import type { DaraniyaDatasets } from '../data/types';

export interface UseDaraniyaDataResult {
  data: DaraniyaDatasets | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useDaraniyaData(): UseDaraniyaDataResult {
  const [data, setData] = useState<DaraniyaDatasets | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<number>(0);

  const retry = useCallback(() => {
    setAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchAllDaraniyaDatasets(controller.signal)
      .then((datasets) => {
        if (!controller.signal.aborted) {
          setData(datasets);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          const message =
            err instanceof Error
              ? err.message
              : 'خطا در دریافت داده‌های زنده از گیت‌هاب';
          setError(message);
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [attempt]);

  return { data, loading, error, retry };
}
