/** Green "done" / red "problem" banner from ?ok= / ?error= in the address. */
export default function Flash({
  ok,
  error,
  messages,
  errors,
}: {
  ok?: string;
  error?: string;
  messages: Record<string, string>;
  errors: Record<string, string>;
}) {
  if (error)
    return (
      <p role="alert" className="mt-4 break-words rounded-2xl border border-danger/40 bg-danger/10 px-5 py-4 font-bold text-danger">
        ⚠️ {errors[error] ?? error}
      </p>
    );
  if (ok && messages[ok])
    return (
      <p role="status" className="mt-4 rounded-2xl border border-green/40 bg-green/10 px-5 py-4 font-bold text-green-text">
        ✓ {messages[ok]}
      </p>
    );
  return null;
}
