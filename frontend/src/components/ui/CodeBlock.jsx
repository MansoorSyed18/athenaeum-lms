import React, { useMemo, useState } from "react";
import { Check, Copy, FileCode2 } from "lucide-react";

const SQL_KEYWORDS = new Set([
  "CREATE", "OR", "REPLACE", "TABLE", "VIEW", "PROCEDURE", "TRIGGER", "AS", "IS",
  "BEGIN", "END", "IF", "THEN", "ELSE", "ELSIF", "EXCEPTION", "WHEN", "OTHERS",
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT", "ON", "AND", "OR", "NOT", "NULL",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "DROP", "ALTER", "MODIFY",
  "PRIMARY", "KEY", "FOREIGN", "REFERENCES", "CONSTRAINT", "UNIQUE", "CHECK",
  "NUMBER", "VARCHAR2", "DATE", "DEFAULT", "GENERATED", "BY", "IDENTITY", "START", "WITH",
  "ORDER", "GROUP", "HAVING", "COUNT", "SUM", "NVL", "CASE", "TRUNC", "ROUND",
  "BEFORE", "FOR", "EACH", "ROW", "DECLARE", "COMMIT", "ROLLBACK", "SAVEPOINT",
  "RAISE", "RAISE_APPLICATION_ERROR", "RETURN", "RETURNING", "INTO", "MERGE", "USING",
  "MATCHED", "SYSDATE", "LOWER", "LIKE", "DISTINCT", "OVER", "PARTITION", "ASC", "DESC",
]);

const JS_KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "new", "true", "false", "null",
  "use", "db", "print", "printjson", "ObjectId", "Date",
]);

function highlightLine(line, language) {
  const trimmed = line.trim();
  if (
    (language === "sql" && (trimmed.startsWith("--") || trimmed.startsWith("/*") || trimmed.startsWith("*"))) ||
    (language === "js" && (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")))
  ) {
    return <span className="text-slate-400 italic">{line}</span>;
  }

  // Tokenize strings, comments, numbers, keywords cleanly without dangerouslySetInnerHTML
  const tokenRegex = /('[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|\$[A-Za-z_]+)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("'") || token.startsWith('"')) {
      parts.push(
        <span key={match.index} className="text-emerald-300">
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={match.index} className="text-amber-300">
          {token}
        </span>
      );
    } else if (token.startsWith("$")) {
      parts.push(
        <span key={match.index} className="text-sky-300 font-medium">
          {token}
        </span>
      );
    } else if (
      (language === "sql" && SQL_KEYWORDS.has(token.toUpperCase())) ||
      (language === "js" && JS_KEYWORDS.has(token))
    ) {
      parts.push(
        <span key={match.index} className="text-blue-300 font-medium">
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length ? parts : line;
}

export function CodeBlock({ title, filename, code = "", language = "sql", onCopy }) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => String(code).split("\n"), [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onCopy?.(`Copied ${filename || title} to clipboard`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopy?.("Clipboard copy failed. Please copy manually.", "error");
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-100 truncate">{title}</span>
          {filename && (
            <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
              {filename}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="p-4 overflow-x-auto max-h-[460px] overflow-y-auto text-xs font-mono leading-relaxed text-slate-200">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-slate-900/70">
                <td className="select-none pr-4 text-right text-slate-600 w-9 align-top tabular-nums">
                  {idx + 1}
                </td>
                <td className="whitespace-pre text-slate-100">{highlightLine(line, language)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
