/** Fallback shown while a code-split course screen loads. */
export function RouteLoading() {
  return (
    <div className="cm-route-loading" role="status">
      <span className="btn__spinner" aria-hidden="true" />
      <span>Loading…</span>
    </div>
  );
}
