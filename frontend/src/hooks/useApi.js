import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Runs an async loader and exposes { data, error, loading, reload }.
 * Ignores results from stale calls (e.g. after unmount or a newer reload).
 */
export function useApi(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const callId = useRef(0);

  const run = useCallback(() => {
    const id = ++callId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    loader()
      .then((data) => id === callId.current && setState({ data, error: null, loading: false }))
      .catch((error) => id === callId.current && setState({ data: null, error, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
    return () => {
      callId.current++;
    };
  }, [run]);

  return { ...state, reload: run };
}
