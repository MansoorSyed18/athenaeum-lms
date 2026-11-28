import React from "react";

const toneStyles = {
  navy: "bg-navy-50 text-navy-700 border-navy-100",
  blue: "bg-blue-50 text-blue-700 border-blue-100",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
  amber: "bg-amber-50 text-amber-700 border-amber-100",
  rose: "bg-rose-50 text-rose-700 border-rose-100",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = "blue", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border border-slate-200/90 p-5 shadow-sm transition-all duration-150 ${
        onClick ? "hover:border-blue-300 hover:shadow-md cursor-pointer" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg border ${toneStyles[tone] || toneStyles.blue}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Tag>
  );
}
