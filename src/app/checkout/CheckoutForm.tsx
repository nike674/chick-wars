"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/format";
import { getCartPacks, type CartPack } from "../cart/actions";
import { placeOrder } from "./actions";
import type { Dict, Locale } from "@/i18n/dictionaries";

type Props = {
  t: Dict["checkout"];
  cartT: Dict["cart"];
  closedText: string;
  locale: Locale;
  people: { id: string; name: string }[];
  boxnowFeeCents: number;
  shopOpen: boolean;
  cardEnabled: boolean;
  defaults: { name: string; phone: string };
};

const input =
  "mt-1 block w-full rounded-xl border border-line bg-bg px-4 py-3 text-base text-text placeholder:text-muted focus:border-green focus:outline-none";

function Choice({
  name,
  value,
  checked,
  onChange,
  title,
  hint,
  disabled,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition ${
        checked ? "border-green bg-surface" : "border-line bg-surface hover:border-muted"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="mt-1 h-5 w-5 accent-[var(--green)]"
      />
      <span>
        <span className="block font-extrabold">{title}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export default function CheckoutForm(props: Props) {
  const { t, cartT, locale, people, boxnowFeeCents, shopOpen, cardEnabled, defaults } = props;
  const { lines, ready, clear } = useCart();
  const [packs, setPacks] = useState<Record<string, CartPack> | null>(null);

  const [delivery, setDelivery] = useState<"pickup" | "boxnow">("pickup");
  const [payment, setPayment] = useState<"card" | "cash">(cardEnabled ? "card" : "cash");
  const [personId, setPersonId] = useState(people.length === 1 ? people[0].id : "");
  const [locker, setLocker] = useState("");
  const [name, setName] = useState(defaults.name);
  const [phone, setPhone] = useState(defaults.phone);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idsKey = useMemo(() => lines.map((l) => l.packId).sort().join(","), [lines]);
  useEffect(() => {
    if (!ready) return;
    if (!idsKey) return setPacks({});
    getCartPacks(idsKey.split(",")).then((res) => setPacks(Object.fromEntries(res.packs.map((p) => [p.id, p]))));
  }, [idsKey, ready]);

  // Box Now is card-only.
  useEffect(() => {
    if (delivery === "boxnow") setPayment("card");
  }, [delivery]);

  if (!ready || packs === null) return <p className="py-10 text-center text-muted">{cartT.loading}</p>;

  if (lines.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-lg text-muted">{t.emptyCart}</p>
        <Link href="/shop" className="mt-5 inline-block rounded-full bg-green px-6 py-3 font-extrabold text-on-green">
          {cartT.browse}
        </Link>
      </div>
    );
  }

  const rows = lines.map((l) => ({ line: l, pack: packs[l.packId] }));
  const problem = rows.some(({ line, pack }) => !pack || pack.left === 0 || line.qty > pack.left);
  const subtotal = rows.reduce((s, { line, pack }) => s + (pack ? pack.priceCents * line.qty : 0), 0);
  const fee = delivery === "boxnow" ? boxnowFeeCents : 0;
  const total = subtotal + fee;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await placeOrder({
        items: lines.map((l) => ({ packId: l.packId, qty: l.qty })),
        deliveryType: delivery,
        paymentMethod: payment,
        pickupPersonId: delivery === "pickup" ? personId : null,
        boxnowLocker: locker,
        name,
        phone,
        locale,
      });
      if (res.ok) {
        clear();
        window.location.assign(res.redirectTo); // Stripe page, or the order page for cash
        return;
      }
      const msg = t.errors[res.error as keyof typeof t.errors] ?? t.errors.generic;
      setError(msg.replace("{name}", res.packName ?? ""));
    } catch {
      setError(t.errors.generic);
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="space-y-8">
        {/* ---------- Delivery ---------- */}
        <fieldset>
          <legend className="mb-3 text-xl font-black">1. {t.delivery}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice name="delivery" value="pickup" checked={delivery === "pickup"} onChange={() => setDelivery("pickup")} title={t.pickup} hint={t.pickupHint} />
            <Choice
              name="delivery"
              value="boxnow"
              checked={delivery === "boxnow"}
              onChange={() => setDelivery("boxnow")}
              title={`${t.boxnow} (+${formatPrice(boxnowFeeCents, locale)})`}
              hint={t.boxnowHint}
              disabled={!cardEnabled}
            />
          </div>

          {delivery === "pickup" ? (
            <label className="mt-4 block">
              <span className="font-bold">{t.pickupFrom}</span>
              <select required value={personId} onChange={(e) => setPersonId(e.target.value)} className={input}>
                <option value="" disabled>
                  {t.choosePerson}
                </option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="mt-4 block">
              <span className="font-bold">{t.locker}</span>
              <input
                required
                minLength={3}
                maxLength={200}
                value={locker}
                onChange={(e) => setLocker(e.target.value)}
                placeholder={t.lockerPlaceholder}
                className={input}
              />
              <span className="mt-1 block text-sm text-muted">{t.lockerHint}</span>
            </label>
          )}
        </fieldset>

        {/* ---------- Payment ---------- */}
        <fieldset>
          <legend className="mb-3 text-xl font-black">2. {t.payment}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice name="payment" value="card" checked={payment === "card"} onChange={() => setPayment("card")} title={t.card} disabled={!cardEnabled} />
            <Choice
              name="payment"
              value="cash"
              checked={payment === "cash"}
              onChange={() => setPayment("cash")}
              title={t.cash}
              disabled={delivery === "boxnow"}
            />
          </div>
          {delivery === "boxnow" && <p className="mt-2 text-sm font-bold text-orange-text">{t.cardOnly}</p>}
          {!cardEnabled && <p className="mt-2 text-sm text-muted">{t.errors.cardOff}</p>}
        </fieldset>

        {/* ---------- Contact ---------- */}
        <fieldset>
          <legend className="mb-3 text-xl font-black">3. {t.contact}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="font-bold">{t.name}</span>
              <input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} />
            </label>
            <label className="block">
              <span className="font-bold">{t.phone}</span>
              <input
                required
                type="tel"
                autoComplete="tel"
                pattern="[+0-9 ()\-]{6,30}"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+359 88 123 4567"
                className={input}
              />
            </label>
          </div>
          <p className="mt-1 text-sm text-muted">{t.phoneHint}</p>
        </fieldset>
      </div>

      {/* ---------- Summary ---------- */}
      <aside className="rounded-3xl border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-24">
        <h2 className="text-xl font-black">{t.summary}</h2>
        <ul className="mt-4 space-y-2">
          {rows.map(({ line, pack }) => (
            <li key={line.packId} className="flex justify-between gap-3">
              <span className="min-w-0">
                {line.qty} × {pack?.name[locale] ?? "—"}
                {pack?.status === "upcoming" && (
                  <span className="ml-1 text-xs font-extrabold text-orange-text">({cartT.preorderTag})</span>
                )}
              </span>
              <span className="shrink-0 font-bold">{pack ? formatPrice(pack.priceCents * line.qty, locale) : "—"}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-line pt-4">
          <div className="flex justify-between">
            <dt className="text-muted">{t.subtotal}</dt>
            <dd className="font-bold">{formatPrice(subtotal, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">{delivery === "boxnow" ? t.deliveryFee : t.pickup}</dt>
            <dd className="font-bold">{fee > 0 ? formatPrice(fee, locale) : t.free}</dd>
          </div>
          <div className="flex justify-between pt-2 text-xl">
            <dt className="font-black">{t.total}</dt>
            <dd className="font-black">{formatPrice(total, locale)}</dd>
          </div>
        </dl>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 font-bold text-danger">
            {error}
          </p>
        )}
        {!shopOpen && <p className="mt-4 rounded-xl bg-yellow-soft px-4 py-3 text-sm font-bold">{props.closedText}</p>}
        {problem && (
          <p className="mt-4 rounded-xl bg-yellow-soft px-4 py-3 text-sm font-bold">
            {cartT.unavailable} <Link href="/cart" className="underline">{t.back}</Link>
          </p>
        )}

        <button
          type="submit"
          disabled={pending || problem || !shopOpen}
          className="mt-5 w-full rounded-full bg-green py-3.5 text-lg font-extrabold text-on-green transition hover:bg-green-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? t.placing : payment === "card" ? t.placeCard : t.placeCash}
        </button>
        <p className="mt-3 text-center text-xs text-muted">{t.serverNote}</p>
        <Link href="/cart" className="mt-3 block text-center text-sm font-bold text-muted hover:text-text">
          ‹ {t.back}
        </Link>
      </aside>
    </form>
  );
}
