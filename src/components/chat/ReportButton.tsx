"use client";

import { useState } from "react";
import { report } from "@/app/trade/actions";

/** 🚩 Asks "why?" and sends a report to the admins. */
export default function ReportButton({
  kind,
  id,
  labels,
}: {
  kind: "post" | "reply" | "message";
  id: string;
  labels: { report: string; reportWhy: string; reported: string; reportFailed: string };
}) {
  const [done, setDone] = useState(false);
  if (done) return <span className="text-xs font-bold text-muted">✓ {labels.reported}</span>;
  return (
    <button
      type="button"
      onClick={async () => {
        const why = window.prompt(labels.reportWhy);
        if (why === null) return;
        const res = await report(kind, id, why);
        if (res.ok) setDone(true);
        else window.alert(labels.reportFailed);
      }}
      className="text-xs font-bold text-muted hover:text-danger"
    >
      🚩 {labels.report}
    </button>
  );
}
