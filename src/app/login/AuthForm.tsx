"use client";

import { useActionState, useState } from "react";
import { login, signup, type AuthState } from "./actions";
import type { Dict } from "@/i18n/dictionaries";

type Props = { t: Dict["auth"]; next: string; initialError?: string };

const input =
  "mt-1 block w-full rounded-xl border border-line bg-bg px-4 py-3 text-base text-text placeholder:text-muted focus:border-green focus:outline-none";

export default function AuthForm({ t, next, initialError }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginState, loginAction, loginPending] = useActionState<AuthState, FormData>(login, {
    error: initialError,
  });
  const [signupState, signupAction, signupPending] = useActionState<AuthState, FormData>(signup, {});

  if (signupState.checkEmail) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-yellow-soft text-3xl">✉️</div>
        <h2 className="text-2xl font-black">{t.checkEmailTitle}</h2>
        <p className="mt-2 text-muted">{t.checkEmail}</p>
      </div>
    );
  }

  const state = mode === "login" ? loginState : signupState;
  const pending = mode === "login" ? loginPending : signupPending;
  const errorText = state.error ? t.errors[state.error as keyof typeof t.errors] ?? t.errors.generic : null;

  return (
    <div>
      <div role="tablist" className="mb-6 grid grid-cols-2 rounded-full bg-surface-2 p-1 ring-1 ring-line">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full py-2.5 font-extrabold transition ${
              mode === m ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"
            }`}
          >
            {m === "login" ? t.loginTab : t.signupTab}
          </button>
        ))}
      </div>

      <form action={mode === "login" ? loginAction : signupAction} className="space-y-4" key={mode}>
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && (
          <>
            <label className="block">
              <span className="font-bold">{t.fullName}</span>
              <input name="full_name" required autoComplete="name" className={input} maxLength={100} />
            </label>
            <label className="block">
              <span className="font-bold">{t.schoolClass}</span>
              <input name="school_class" required className={input} maxLength={50} placeholder="7B" />
              <span className="mt-1 block text-sm text-muted">{t.schoolClassHint}</span>
            </label>
          </>
        )}
        <label className="block">
          <span className="font-bold">{t.email}</span>
          <input name="email" type="email" required autoComplete="email" className={input} />
        </label>
        <label className="block">
          <span className="font-bold">{t.password}</span>
          <input
            name="password"
            type="password"
            required
            minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className={input}
          />
          {mode === "signup" && <span className="mt-1 block text-sm text-muted">{t.passwordHint}</span>}
        </label>

        {errorText && (
          <p
            role="alert"
            className={`rounded-xl border px-4 py-3 font-bold ${
              state.error === "confirmedLogin"
                ? "border-green/40 bg-green/10 text-green-text"
                : "border-danger/40 bg-danger/10 text-danger"
            }`}
          >
            {errorText}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-full bg-green py-3.5 text-lg font-extrabold text-on-green transition hover:bg-green-hover disabled:opacity-60"
        >
          {pending ? "…" : mode === "login" ? t.loginButton : t.signupButton}
        </button>
      </form>
    </div>
  );
}
