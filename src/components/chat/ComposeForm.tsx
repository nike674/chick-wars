"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/trade/actions";

function Send({ label, pending: pendingLabel }: { label: string; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="shrink-0 self-end rounded-full bg-green px-5 py-3 font-extrabold text-on-green hover:bg-green-hover disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Text box + Send. Clears itself after sending. Enter sends, Shift+Enter = new line. */
export default function ComposeForm({
  action,
  hidden,
  placeholder,
  labels,
  errors,
  enterSends = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  hidden: Record<string, string>;
  placeholder: string;
  labels: { send: string; sending: string };
  errors: Record<string, string>;
  enterSends?: boolean;
}) {
  const [state, formAction] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      formRef.current?.querySelector("textarea")?.focus();
    }
  }, [state.ok]);

  return (
    <form ref={formRef} action={formAction}>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {state.error && (
        <p role="alert" className="mb-2 rounded-xl bg-danger/10 px-4 py-2 text-sm font-bold text-danger">
          ⚠️ {errors[state.error] ?? errors.generic}
        </p>
      )}
      <div className="flex gap-2">
        <textarea
          name="body"
          required
          maxLength={1000}
          rows={2}
          placeholder={placeholder}
          aria-label={placeholder}
          onKeyDown={(e) => {
            if (enterSends && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
          className="min-w-0 flex-1 resize-none rounded-2xl border border-line bg-bg px-4 py-3"
        />
        <Send label={labels.send} pending={labels.sending} />
      </div>
    </form>
  );
}
