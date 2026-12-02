import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Editor from "@monaco-editor/react";
import { submitCode } from "../../lib/judge0";
import "../../styles/admin.css";

const LANG_MONACO = { java: "java", python: "python", c: "c", cpp: "cpp" };
const LANG_ID = { java: 62, python: 71, c: 50, cpp: 54 };

const STARTER = {
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // read input, solve, print output
    }
}`,
  python: `import sys
input = sys.stdin.readline

# read input, solve, print output
`,
  c: `#include <stdio.h>

int main() {
    // read input, solve, print output
    return 0;
}`,
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    // read input, solve, print output
    return 0;
}`,
};

const RefSolutionEditor = ({ code, language, onSave, onClose }) => {
  const [value, setValue] = useState(code || STARTER[language] || "");
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState(null);

  useEffect(() => {
    if (!code && STARTER[language]) setValue(STARTER[language]);
  }, [language]);

  const handleRun = async () => {
    setRunning(true);
    setOutput(null);
    try {
      const result = await submitCode(value, LANG_ID[language] || 62, "");
      if (result.status?.id === 6) {
        setOutput({ type: "error", text: result.compile_output || "Compilation failed." });
      } else if (result.status?.id >= 7) {
        setOutput({ type: "error", text: result.stderr || result.message || "Runtime error." });
      } else {
        setOutput({ type: "success", text: result.stdout || "(no output)", time: result.time, memory: result.memory });
      }
    } catch (e) {
      setOutput({ type: "error", text: e.message || "Judge0 request failed." });
    } finally {
      setRunning(false);
    }
  };

  const handleEditorMount = (editor, monaco) => {
    monaco.editor.defineTheme("sodak-light-ref", {
      base: "vs",
      inherit: true,
      rules: [
        { token: "comment", foreground: "94A3B8", fontStyle: "italic" },
        { token: "keyword", foreground: "2563EB", fontStyle: "bold" },
        { token: "string", foreground: "16a34a" },
        { token: "number", foreground: "ca8a04" },
        { token: "type", foreground: "4169B2" },
        { token: "function", foreground: "172F63" },
        { token: "variable", foreground: "172F63" },
        { token: "operator", foreground: "64748B" },
      ],
      colors: {
        "editor.background": "#FFFFFF",
        "editorGutter.background": "#F8FAFC",
        "editor.lineHighlightBackground": "#EFF6FF",
        "editorLineNumber.foreground": "#94A3B8",
        "editorLineNumber.activeForeground": "#2563EB",
        "editorCursor.foreground": "#2563EB",
        "editor.selectionBackground": "#DBEAFE",
        "editorIndentGuide.background": "#E2E8F0",
      },
    });
    monaco.editor.setTheme("sodak-light-ref");
  };

  return createPortal(
    <div style={{
      position: "fixed", inset: 0, zIndex: 10000, display: "flex", flexDirection: "column",
      background: "#EFF6FF",
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      animation: "adminFadeIn 0.25s ease-out",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "10px 20px", borderBottom: "1px solid #E2E8F0", background: "#fff",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button onClick={onClose} className="admin-btn admin-btn-ghost admin-btn-sm" style={{ padding: "6px 10px" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2">
            <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
          </svg>
          <span style={{ fontSize: 15, fontWeight: 600, color: "#172F63" }}>Reference Solution</span>
          <span className="admin-badge admin-badge-saffron" style={{ fontSize: 11 }}>
            {language?.toUpperCase()}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="admin-btn admin-btn-success admin-btn-sm" onClick={handleRun} disabled={running}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: 12, height: 12 }}><path d="M8 5v14l11-7z"/></svg>
            {running ? "Running..." : "Run"}
          </button>
          <button className="admin-btn admin-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="admin-btn admin-btn-primary" onClick={() => { onSave(value); onClose(); }}>
            Save Solution
          </button>
        </div>
      </div>

      {/* Editor */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, minHeight: 0 }}>
          <Editor
            height="100%"
            language={LANG_MONACO[language] || "java"}
            value={value}
            theme="vs"
            onChange={(v) => setValue(v || "")}
            onMount={handleEditorMount}
            options={{
              fontSize: 14,
              fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              padding: { top: 12 },
              wordWrap: "on",
              lineHeight: 22,
              renderLineHighlight: "line",
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
            }}
          />
        </div>

        {/* Output panel */}
        {output && (
          <div style={{
            borderTop: "1px solid #E2E8F0", background: "#fff",
            padding: "12px 20px", maxHeight: 200, overflowY: "auto",
            animation: "adminFadeIn 0.2s ease-out",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: output.type === "error" ? "#dc2626" : "#16a34a" }}>
                {output.type === "error" ? "Error" : "Output"}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {output.time && <span style={{ fontSize: 12, color: "#64748B" }}>Time: {output.time}s</span>}
                {output.memory && <span style={{ fontSize: 12, color: "#64748B" }}>Memory: {output.memory} KB</span>}
                <button onClick={() => setOutput(null)} style={{
                  border: "none", background: "transparent", cursor: "pointer", color: "#64748B", fontSize: 16, padding: 0, lineHeight: 1,
                }}>×</button>
              </div>
            </div>
            <pre style={{
              margin: 0, padding: 10, borderRadius: 8,
              background: output.type === "error" ? "#FEF2F2" : "#F0FDF4",
              border: `1px solid ${output.type === "error" ? "#FECACA" : "#BBF7D0"}`,
              color: output.type === "error" ? "#b91c1c" : "#172F63",
              fontSize: 13, fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
              whiteSpace: "pre-wrap", overflowX: "auto",
            }}>{output.text}</pre>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default RefSolutionEditor;
