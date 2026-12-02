import React, { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";

const CodeEditorWindow = ({ onChange, language, code, theme }) => {
  const [value, setValue] = useState(code || "");

  useEffect(() => {
    setValue(code || "");
  }, [code]);

  const handleEditorChange = (value) => {
    setValue(value);
    onChange("code", value);
  };

  const handleEditorMount = (editor, monaco) => {
    monaco.editor.defineTheme("sodak-light", {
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
        "editor.inactiveSelectionBackground": "#EFF6FF",
        "editorIndentGuide.background": "#E2E8F0",
        "editorIndentGuide.activeBackground": "#CBD5E1",
      },
    });
    monaco.editor.setTheme("sodak-light");
  };

  return (
    <div style={{ width: "100%", height: "100%", overflow: "hidden" }}>
      <Editor
        height="100%"
        width="100%"
        language={language || "java"}
        value={value}
        theme="vs"
        defaultValue="// some comment"
        onChange={handleEditorChange}
        onMount={handleEditorMount}
        options={{
          fontSize: 14,
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          padding: { top: 14 },
          lineHeight: 22,
          renderLineHighlight: "line",
          smoothScrolling: true,
          cursorBlinking: "smooth",
          cursorSmoothCaretAnimation: "on",
        }}
      />
    </div>
  );
};

export default CodeEditorWindow;
