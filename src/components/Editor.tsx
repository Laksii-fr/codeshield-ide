"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { EditorProps } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { Sparkles, Zap } from "lucide-react";
import { llmChangedLineNumbers } from "@/lib/llm-change-lines";
import type { SecurityFinding } from "@/types/security";

const THEME_ID = "codeshield-studio";

function defineCodeshieldTheme(monaco: typeof Monaco) {
  monaco.editor.defineTheme(THEME_ID, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "6b7288", fontStyle: "italic" },
      { token: "keyword", foreground: "c084fc" },
      { token: "string", foreground: "6ee7b7" },
      { token: "number", foreground: "fcd34d" },
      { token: "type", foreground: "7dd3fc" },
    ],
    colors: {
      "editor.background": "#0c0e14",
      "editor.foreground": "#e8e9ed",
      "editorLineNumber.foreground": "#4a5068",
      "editorLineNumber.activeForeground": "#a5b4fc",
      "editorCursor.foreground": "#f472b6",
      "editor.selectionBackground": "#6d28d955",
      "editor.inactiveSelectionBackground": "#6d28d928",
      "editor.lineHighlightBackground": "#1e2238aa",
      "editorLineHighlightBorder": "#00000000",
      "editorIndentGuide.background": "#2a3045",
      "editorIndentGuide.activeBackground": "#5b647e",
      "editorWhitespace.foreground": "#343948",
      "editorBracketMatch.background": "#7c3aed33",
      "editorBracketMatch.border": "#c4b5fd",
      "scrollbarSlider.background": "#6d28d940",
      "scrollbarSlider.hoverBackground": "#6d28d965",
      "scrollbarSlider.activeBackground": "#6d28d988",
      "minimap.background": "#08090e",
      "editorOverviewRuler.border": "#00000000",
      "focusBorder": "#00000000",
    },
  });
}

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[200px] items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#13151c] to-[#090a0e] px-6 text-center">
      <div className="space-y-3">
        <div className="mx-auto size-10 animate-pulse rounded-full bg-gradient-to-tr from-fuchsia-500/50 to-cyan-400/40 blur-[2px]" />
        <p className="bg-gradient-to-r from-fuchsia-200/90 via-white to-cyan-200/90 bg-clip-text text-[12px] font-semibold tracking-wide text-transparent">
          Loading studio…
        </p>
      </div>
    </div>
  ),
});

function splitLines(s: string): string[] {
  return s.split(/\r?\n/);
}

/** 1-based line numbers where `current` differs from `original` (repo snapshot). */
function dirtyLineNumbers(original: string | null, current: string): number[] {
  if (original === null) return [];
  const a = splitLines(original);
  const b = splitLines(current);
  const max = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < max; i++) {
    if (a[i] !== b[i]) out.push(i + 1);
  }
  return out;
}

function severityCssClass(severity: SecurityFinding["severity"]): string {
  switch (severity) {
    case "critical":
      return "codeshield-sev-critical";
    case "high":
      return "codeshield-sev-high";
    case "medium":
      return "codeshield-sev-medium";
    case "low":
      return "codeshield-sev-low";
    case "info":
      return "codeshield-sev-info";
    default:
      return "codeshield-sev-medium";
  }
}

function hoverForFinding(f: SecurityFinding): Monaco.IMarkdownString {
  const esc = (t: string) =>
    t.replace(/\\/g, "\\\\").replace(/\*/g, "\\*").replace(/`/g, "\\`");
  const sevLabel =
    f.severity === "critical"
      ? "Critical"
      : f.severity === "high"
        ? "High"
        : f.severity === "medium"
          ? "Medium"
          : f.severity === "low"
            ? "Low"
            : "Info";
  const parts = [
    `**${esc(f.title)}** · ${sevLabel}`,
    "",
    esc(f.description),
  ];
  if (f.recommendation) {
    parts.push("", `*Mitigation:* ${esc(f.recommendation)}`);
  }
  return { value: parts.join("\n"), isTrusted: false };
}

export function Editor({
  code,
  setCode,
  language = "plaintext",
  findings = [],
  baselineContent = null,
  llmChangeBaseline = null,
}: {
  code: string;
  setCode: (value: string) => void;
  language?: string;
  findings?: SecurityFinding[];
  /** Snapshot when the file was opened from the repo; differing lines show a green glyph (unpublished edits). */
  baselineContent?: string | null;
  /**
   * When set, lines in `code` that differ from this snapshot are highlighted as LLM edits
   * (e.g. after single-file fix or reload after repo-wide fix).
   */
  llmChangeBaseline?: string | null;
}) {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decoIdsRef = useRef<string[]>([]);
  const [mounted, setMounted] = useState(false);

  const stats = useMemo(() => {
    const lines = code ? splitLines(code).length : 0;
    return { lines, chars: code.length };
  }, [code]);

  const langLabel = useMemo(() => {
    if (!language || language === "plaintext") return "Plain text";
    return language;
  }, [language]);

  const handleChange: EditorProps["onChange"] = (value) => {
    setCode(value ?? "");
  };

  const applyDecorations = useCallback(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const model = editor.getModel();
    if (!model) return;

    const dirty = new Set(dirtyLineNumbers(baselineContent, code));
    const decos: Monaco.editor.IModelDeltaDecoration[] = [];

    if (llmChangeBaseline !== null && llmChangeBaseline !== code) {
      const llmLines = llmChangedLineNumbers(llmChangeBaseline, code);
      for (const line of llmLines) {
        const lastLen = Math.max(1, model.getLineLength(line) || 1);
        decos.push({
          range: new monaco.Range(line, 1, line, lastLen),
          options: {
            isWholeLine: true,
            className: "codeshield-llm-change-line",
            hoverMessage: {
              value: "**LLM edit** — line changed by the last automated fix (vs. buffer before apply).",
              isTrusted: false,
            },
            overviewRuler: {
              color: "rgba(186, 104, 200, 0.85)",
              position: monaco.editor.OverviewRulerLane.Right,
            },
          },
        });
      }
    }

    for (const f of findings) {
      const startCol = Math.max(1, f.startColumn);
      let endCol = Math.max(startCol, f.endColumn);
      const spanEndLine =
        f.wholeLine && f.endLine != null && f.endLine > f.line ? f.endLine : f.line;

      const sevClass = severityCssClass(f.severity);
      const opts: Monaco.editor.IModelDecorationOptions = {
        hoverMessage: hoverForFinding(f),
        overviewRuler: {
          color:
            f.severity === "critical"
              ? "rgba(198, 40, 40, 0.95)"
              : f.severity === "high"
                ? "rgba(229, 57, 53, 0.9)"
                : f.severity === "medium"
                  ? "rgba(251, 192, 45, 0.95)"
                  : f.severity === "info"
                    ? "rgba(38, 166, 154, 0.9)"
                    : "rgba(66, 165, 245, 0.92)",
          position: monaco.editor.OverviewRulerLane.Right,
        },
      };

      let range: Monaco.Range;
      if (f.wholeLine && spanEndLine > f.line) {
        opts.className = `codeshield-vuln-line ${sevClass}`;
        const lastLen = model.getLineLength(spanEndLine) || 1;
        range = new monaco.Range(f.line, 1, spanEndLine, Math.max(1, lastLen));
      } else if (f.wholeLine) {
        opts.isWholeLine = true;
        opts.className = `codeshield-vuln-line ${sevClass}`;
        const lineLen = model.getLineLength(f.line) || 1;
        endCol = Math.min(endCol, Math.max(1, lineLen));
        range = new monaco.Range(f.line, startCol, f.line, endCol);
      } else {
        opts.inlineClassName = `codeshield-vuln-inline ${sevClass}`;
        const lineLen = model.getLineLength(f.line) || 1;
        endCol = Math.min(endCol, Math.max(1, lineLen));
        range = new monaco.Range(f.line, startCol, f.line, endCol);
      }

      let dirtyInRange = false;
      for (let ln = f.line; ln <= spanEndLine; ln++) {
        if (dirty.has(ln)) {
          dirtyInRange = true;
          break;
        }
      }
      if (dirtyInRange) {
        opts.glyphMarginClassName = "codeshield-dirty-glyph";
      }

      decos.push({ range, options: opts });
    }

    for (const line of dirty) {
      if (
        findings.some((f) => {
          const end =
            f.wholeLine && f.endLine != null && f.endLine > f.line
              ? f.endLine
              : f.line;
          return line >= f.line && line <= end;
        })
      ) {
        continue;
      }
      decos.push({
        range: new monaco.Range(line, 1, line, 1),
        options: {
          glyphMarginClassName: "codeshield-dirty-glyph",
          stickiness:
            monaco.editor.TrackedRangeStickiness
              .NeverGrowsWhenTypingAtEdges,
        },
      });
    }

    decoIdsRef.current = editor.deltaDecorations(decoIdsRef.current, decos);
  }, [code, findings, baselineContent, llmChangeBaseline]);

  useEffect(() => {
    if (mounted) applyDecorations();
  }, [mounted, applyDecorations]);

  const beforeMount: EditorProps["beforeMount"] = (monaco) => {
    defineCodeshieldTheme(monaco);
  };

  const onMount: EditorProps["onMount"] = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.setTheme(THEME_ID);
    setMounted(true);
    decoIdsRef.current = [];
    applyDecorations();
  };

  return (
    <div className="cs-editor-root group relative box-border h-full min-h-0 w-full p-1.5 sm:p-2.5">
      <div
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-90 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background:
            "linear-gradient(135deg, rgba(244,114,182,0.35) 0%, rgba(139,92,246,0.4) 42%, rgba(34,211,238,0.32) 100%)",
          filter: "blur(14px)",
        }}
        aria-hidden
      />
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#12141c]/95 via-[#0d0f15]/98 to-[#08090d] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_80px_-24px_rgba(109,40,217,0.45)] backdrop-blur-xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] bg-black/25 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500/30 to-cyan-400/25 ring-1 ring-white/10">
              <Sparkles className="size-4 text-fuchsia-200/90" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-[11px] font-bold uppercase tracking-[0.2em] text-white/90">
                  Studio
                </span>
                <span
                  className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                  title="Buffer live"
                  aria-hidden
                />
              </div>
              <p className="truncate text-[10px] text-white/40">
                Gen-ready workspace · security-aware buffer
              </p>
            </div>
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-violet-200/90 ring-1 ring-white/10">
              {langLabel}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/50 ring-1 ring-white/5">
              <Zap className="size-3 text-amber-300/80" strokeWidth={2} />
              {stats.lines} ln · {stats.chars} ch
            </span>
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-6 bg-gradient-to-b from-[#0c0e14] to-transparent opacity-60" />
          <MonacoEditor
            className="min-h-0 flex-1 [&_.monaco-editor]:rounded-b-xl"
            height="100%"
            language={language}
            theme={THEME_ID}
            value={code}
            beforeMount={beforeMount}
            onChange={handleChange}
            onMount={onMount}
            options={{
              minimap: {
                enabled: true,
                scale: 1,
                renderCharacters: false,
                maxColumn: 100,
              },
              fontSize: 13.5,
              fontFamily:
                "'JetBrains Mono', 'Cascadia Code', 'SF Mono', ui-monospace, Menlo, Consolas, monospace",
              fontLigatures: true,
              lineHeight: 24,
              letterSpacing: 0.2,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 12, bottom: 14 },
              renderLineHighlight: "all",
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              smoothScrolling: true,
              roundedSelection: true,
              bracketPairColorization: { enabled: true },
              guides: {
                bracketPairs: true,
                indentation: true,
                highlightActiveIndentation: true,
              },
              scrollbar: {
                verticalScrollbarSize: 8,
                horizontalScrollbarSize: 8,
                verticalHasArrows: false,
                horizontalHasArrows: false,
              },
              overviewRulerBorder: false,
              glyphMargin: true,
              lineNumbersMinChars: 3,
              cursorWidth: 2,
              wordWrap: "off",
              renderWhitespace: "selection",
              folding: true,
              showFoldingControls: "mouseover",
            }}
          />
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.06] bg-black/30 px-3 py-1.5 sm:px-4">
          <div className="h-px flex-1 max-w-[120px] rounded-full bg-gradient-to-r from-transparent via-fuchsia-400/50 to-transparent" />
          <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-white/35">
            CodeShield
          </span>
          <div className="h-px flex-1 max-w-[120px] rounded-full bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent" />
        </footer>
      </div>
    </div>
  );
}
