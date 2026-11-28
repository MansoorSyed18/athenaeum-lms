import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const isError = t.type === "error";
        const isInfo = t.type === "info";
        const Icon = isError ? AlertCircle : isInfo ? Info : CheckCircle2;
        const borderClass = isError
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : isInfo
          ? "border-blue-200 bg-blue-50 text-blue-900"
          : "border-emerald-200 bg-emerald-50 text-emerald-900";
        const iconClass = isError
          ? "text-rose-600"
          : isInfo
          ? "text-blue-600"
          : "text-emerald-600";

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm transition-all ${borderClass}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} />
            <p className="flex-1 font-medium leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
