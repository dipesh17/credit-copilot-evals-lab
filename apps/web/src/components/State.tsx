export function Loading({ label = "Loading" }: { label?: string }) {
  return <p className="state" role="status">{label}…</p>;
}

export function ErrorNote({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Something went wrong";
  return (
    <div className="notice notice-error" role="alert">
      <strong>We could not load this.</strong> {message}. Please try again in a moment.
    </div>
  );
}
