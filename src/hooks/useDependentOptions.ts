import { useCallback, useEffect, useState } from 'react';
import type { LookupFetcher } from '../services/reportLookupService';
import { toErrorMessage } from '../services/config';

export interface DependentOptionsState {
  options: Array<{ id: string; name: string }>;
  loading: boolean;
  error: string | null;
  /** Re-runs a failed request. */
  retry: () => void;
}

interface OptionsState {
  options: Array<{ id: string; name: string }>;
  loading: boolean;
  error: string | null;
}

interface KeyedOptionsState {
  /** Identifies the parent + reload attempt the options belong to. */
  key: string;
  options: Array<{ id: string; name: string }>;
  error: string | null;
}

const IDLE: OptionsState = { options: [], loading: false, error: null };

function messageFor(error: unknown): string {
  return toErrorMessage(error, 'Could not load options. Please try again.');
}

/**
 * Loads lookup options for a field, re-fetching whenever `parentId` changes.
 *
 * - Independent fields (`enabled = true`, `parentId = null`) load once.
 * - Dependent fields stay idle until a parent value exists.
 * - Stale responses (parent changed / unmounted) are ignored and aborted.
 *
 * The loaded state is keyed by parent, so options that belong to a previous
 * parent are dropped during render instead of being reset from an effect.
 */
export function useDependentOptions(
  fetcher: LookupFetcher,
  parentId: string | null,
  enabled: boolean,
): DependentOptionsState {
  const [state, setState] = useState<KeyedOptionsState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const key = enabled ? `${parentId ?? ''}#${reloadKey}` : null;

  const resolved: OptionsState =
    key === null
      ? IDLE
      : state?.key === key
        ? { options: state.options, loading: false, error: state.error }
        : { options: [], loading: true, error: null };

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();

    fetcher(parentId, controller.signal)
      .then((options) => {
        if (controller.signal.aborted) return;
        setState({ key, options, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ key, options: [], error: messageFor(error) });
      });

    return () => controller.abort();
  }, [fetcher, parentId, key]);

  const retry = useCallback(() => setReloadKey((current) => current + 1), []);

  return { ...resolved, retry };
}
