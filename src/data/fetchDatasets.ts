import { DATA_URLS } from './volumes';
import type {
  DaraniyaDatasets,
  ManifestData,
  ResultsData,
  Vol3ChartsData,
  WebData,
} from './types';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    mode: 'cors',
    cache: 'default',
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} (${url.split('/').pop()})`);
  }

  return (await response.json()) as T;
}

export async function fetchAllDaraniyaDatasets(
  signal?: AbortSignal,
): Promise<DaraniyaDatasets> {
  const [manifest, vol3, results, webData] = await Promise.all([
    fetchJson<ManifestData>(DATA_URLS.manifest, signal),
    fetchJson<Vol3ChartsData>(DATA_URLS.vol3, signal),
    fetchJson<ResultsData>(DATA_URLS.results, signal),
    fetchJson<WebData>(DATA_URLS.webData, signal),
  ]);

  return {
    manifest,
    vol3,
    results,
    webData,
    loadedAt: new Date().toISOString(),
  };
}
