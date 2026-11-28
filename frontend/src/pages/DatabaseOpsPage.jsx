import React, { useEffect, useState } from "react";
import { Database, Play, Server, Terminal } from "lucide-react";
import { api } from "../api/client";
import { CodeBlock } from "../components/ui/CodeBlock";
import { ErrorState, LoadingState } from "../components/ui/States";
import { StatusBadge } from "../components/ui/StatusBadge";

const PREVIEW_OPERATIONS = [
  { id: "available_books", label: "Available Books (qty > 0)" },
  { id: "author_group_count", label: "Author Book Count ($group)" },
  { id: "pending_members", label: "Pending Returns / Members" },
  { id: "sorted_price_top5", label: "Top 5 Priced Books (sort + limit)" },
  { id: "total_fines", label: "Total Fine Collected (SUM)" },
];

export function DatabaseOpsPage({ systemStatus, onNotify }) {
  const [activeTab, setActiveTab] = useState("oracle");
  const [scripts, setScripts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [previewOp, setPreviewOp] = useState("available_books");
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadScripts = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getDbScripts();
      setScripts(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScripts();
  }, []);

  const handleRunPreview = async (opId) => {
    setPreviewOp(opId);
    setPreviewLoading(true);
    try {
      const res = await api.runDbPreview(opId);
      setPreviewResult(res);
    } catch (err) {
      onNotify(err.message, "error");
    } finally {
      setPreviewLoading(false);
    }
  };

  if (loading) return <LoadingState label="Loading Oracle SQL & MongoDB scripts..." />;
  if (error) return <ErrorState message={error} onRetry={loadScripts} />;

  return (
    <div className="space-y-6">
      {/* Live Connectivity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-navy-700" />
              <h3 className="text-sm font-semibold text-slate-900">Oracle Database Status</h3>
            </div>
            <StatusBadge variant={systemStatus?.oracle?.connected ? "emerald" : "amber"}>
              {systemStatus?.oracle?.state || "unknown"}
            </StatusBadge>
          </div>
          <p className="mt-2 text-xs text-slate-600">{systemStatus?.oracle?.message}</p>
          <p className="mt-2 text-[11px] font-mono text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
            sqlplus user/password@localhost:1521/XEPDB1 @database/oracle/schema.sql
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">MongoDB (LibraryDB) Status</h3>
            </div>
            <StatusBadge variant={systemStatus?.mongodb?.connected ? "emerald" : "amber"}>
              {systemStatus?.mongodb?.state || "unknown"}
            </StatusBadge>
          </div>
          <p className="mt-2 text-xs text-slate-600">{systemStatus?.mongodb?.message}</p>
          <p className="mt-2 text-[11px] font-mono text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
            mongosh "mongodb://127.0.0.1:27017/LibraryDB" database/mongodb/sample_data.js
          </p>
        </div>
      </div>

      {/* Live Query Preview Runner */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Live Query Preview</h3>
              <p className="text-xs text-slate-500">
                Execute equivalent operations against the active runtime dataset ({systemStatus?.activeProvider})
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PREVIEW_OPERATIONS.map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => handleRunPreview(op.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                previewOp === op.id && previewResult
                  ? "bg-navy-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Play className="w-3 h-3" />
              {op.label}
            </button>
          ))}
        </div>

        {previewLoading ? (
          <p className="text-xs text-slate-500">Running query preview...</p>
        ) : previewResult ? (
          <div className="rounded-lg bg-slate-950 text-slate-100 p-4 overflow-x-auto max-h-64 text-xs font-mono">
            <p className="text-blue-300 mb-2">// {previewResult.label} ({previewResult.rows.length} rows)</p>
            <pre>{JSON.stringify(previewResult.rows, null, 2)}</pre>
          </div>
        ) : null}
      </div>

      {/* Oracle / MongoDB Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-2 shadow-sm inline-flex gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("oracle")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === "oracle"
              ? "bg-navy-800 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Oracle SQL / PL/SQL
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("mongodb")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === "mongodb"
              ? "bg-navy-800 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          MongoDB (LibraryDB)
        </button>
      </div>

      {activeTab === "oracle" && scripts?.oracle && (
        <div className="space-y-6">
          <CodeBlock
            title="1. Table Definitions, Constraints & View (VW_BOOK_ISSUE_DETAILS)"
            filename="database/oracle/schema.sql"
            code={scripts.oracle.schema}
            language="sql"
            onCopy={onNotify}
          />
          <CodeBlock
            title="2. Sample Dataset (10 Authors, 12 Books, 10 Members, Issues & Fines)"
            filename="database/oracle/sample_data.sql"
            code={scripts.oracle.sampleData}
            language="sql"
            onCopy={onNotify}
          />
          <CodeBlock
            title="3. Required SQL Queries, View Usage & Pending Returns Report"
            filename="database/oracle/queries.sql"
            code={scripts.oracle.queries}
            language="sql"
            onCopy={onNotify}
          />
          <CodeBlock
            title="4. PL/SQL Stored Procedures (ISSUE_BOOK & RETURN_BOOK)"
            filename="database/oracle/procedures.sql"
            code={scripts.oracle.procedures}
            language="sql"
            onCopy={onNotify}
          />
          <CodeBlock
            title="5. PL/SQL Trigger (TRG_PREVENT_ZERO_ISSUE)"
            filename="database/oracle/triggers.sql"
            code={scripts.oracle.triggers}
            language="sql"
            onCopy={onNotify}
          />
        </div>
      )}

      {activeTab === "mongodb" && scripts?.mongodb && (
        <div className="space-y-6">
          <CodeBlock
            title="1. MongoDB CRUD, Projection, Sorting, Limit & Aggregation Operations"
            filename="database/mongodb/operations.js"
            code={scripts.mongodb.operations}
            language="js"
            onCopy={onNotify}
          />
          <CodeBlock
            title="2. LibraryDB Sample Collections & ObjectId References"
            filename="database/mongodb/sample_data.js"
            code={scripts.mongodb.sampleData}
            language="js"
            onCopy={onNotify}
          />
        </div>
      )}
    </div>
  );
}
