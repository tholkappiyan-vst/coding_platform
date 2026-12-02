import { useState, useEffect, useMemo } from "react";

const SNIPPETS = [
  { lang: "java", code: `public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] arr = new int[n];
        for (int i = 0; i < n; i++) {
            arr[i] = sc.nextInt();
        }
        System.out.println("Hello World!");
    }
}` },
  { lang: "python", code: `def greet(name):
    print(f"Hello, {name}!")

def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in seen:
            return [seen[diff], i]
        seen[num] = i

greet("World")` },
  { lang: "javascript", code: `const message = "Hello World!";
console.log(message);

function fibonacci(n) {
    if (n <= 1) return n;
    let a = 0, b = 1;
    for (let i = 2; i <= n; i++) {
        [a, b] = [b, a + b];
    }
    return b;
}

console.log(fibonacci(10));` },
  { lang: "cpp", code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    for (int i = 0; i < n; i++)
        cin >> v[i];
    sort(v.begin(), v.end());
    cout << "Hello World!" << endl;
    return 0;
}` },
  { lang: "python", code: `import sys
from collections import defaultdict

def solve():
    n = int(input())
    graph = defaultdict(list)
    for _ in range(n - 1):
        u, v = map(int, input().split())
        graph[u].append(v)
        graph[v].append(u)
    print("Nodes:", n)

solve()` },
  { lang: "java", code: `import java.util.*;

public class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            int comp = target - nums[i];
            if (map.containsKey(comp))
                return new int[]{map.get(comp), i};
            map.put(nums[i], i);
        }
        return new int[]{};
    }
}` },
  { lang: "javascript", code: `async function fetchData(url) {
    try {
        const res = await fetch(url);
        const data = await res.json();
        console.log("Status:", res.status);
        return data;
    } catch (err) {
        console.error("Failed:", err.message);
    }
}

fetchData("/api/problems");` },
  { lang: "c", code: `#include <stdio.h>
#include <stdlib.h>

int compare(const void *a, const void *b) {
    return (*(int*)a - *(int*)b);
}

int main() {
    int arr[] = {5, 2, 8, 1, 9};
    int n = sizeof(arr) / sizeof(arr[0]);
    qsort(arr, n, sizeof(int), compare);
    printf("Hello World!\\n");
    return 0;
}` },
];

const KW = {
  java: ["public","class","static","void","int","for","if","return","new","import","Map","HashMap","String"],
  python: ["def","import","from","for","in","if","return","print","int","map","input","range","enumerate"],
  javascript: ["const","let","var","function","async","await","try","catch","return","console","for","if"],
  cpp: ["#include","using","namespace","int","for","if","return","vector","sort","cout","cin","endl","void"],
  c: ["#include","int","void","return","const","sizeof","printf","for","if","else"],
};

const tokenize = (code, lang) => {
  const keywords = KW[lang] || KW.javascript;
  const tokens = [];
  let i = 0;
  while (i < code.length) {
    if (code[i] === '"' || code[i] === "'" || code[i] === '`') {
      const q = code[i];
      let j = i + 1;
      while (j < code.length && code[j] !== q) { if (code[j] === "\\") j++; j++; }
      tokens.push({ type: "string", text: code.slice(i, j + 1) });
      i = j + 1;
    } else if (code[i] === '/' && code[i + 1] === '/') {
      let j = i;
      while (j < code.length && code[j] !== '\n') j++;
      tokens.push({ type: "comment", text: code.slice(i, j) });
      i = j;
    } else if (code[i] === '#' && lang !== "python") {
      let j = i;
      while (j < code.length && code[j] !== '\n' && code[j] !== ' ' && code[j] !== '<') j++;
      if (code[i + 1] === 'i') {
        while (j < code.length && code[j] !== '\n') j++;
        tokens.push({ type: "keyword", text: code.slice(i, j) });
      } else {
        tokens.push({ type: "plain", text: code.slice(i, j) });
      }
      i = j;
    } else if (/[a-zA-Z_]/.test(code[i])) {
      let j = i;
      while (j < code.length && /[a-zA-Z0-9_.]/.test(code[j])) j++;
      const word = code.slice(i, j);
      tokens.push({ type: keywords.includes(word) ? "keyword" : "ident", text: word });
      i = j;
    } else if (/[0-9]/.test(code[i])) {
      let j = i;
      while (j < code.length && /[0-9.]/.test(code[j])) j++;
      tokens.push({ type: "number", text: code.slice(i, j) });
      i = j;
    } else if ("(){}[]<>".includes(code[i])) {
      tokens.push({ type: "bracket", text: code[i] });
      i++;
    } else {
      tokens.push({ type: "plain", text: code[i] });
      i++;
    }
  }
  return tokens;
};

const TOKEN_COLORS = {
  keyword: "#4169B2",
  string: "#16a34a",
  comment: "#94A3B8",
  number: "#ca8a04",
  bracket: "#dc2626",
  ident: "#2563EB",
  plain: "#64748B",
};

const LANG_LABEL = {
  java: { text: "Java", color: "#dc2626" },
  python: { text: "Python", color: "#16a34a" },
  javascript: { text: "JavaScript", color: "#ca8a04" },
  cpp: { text: "C++", color: "#2563EB" },
  c: { text: "C", color: "#4169B2" },
};

const AnimatedCodeBackground = ({ children, enabled = true, opacity = 0.12 }) => {
  const [charCount, setCharCount] = useState(0);
  const [snippetIdx, setSnippetIdx] = useState(0);
  const [fading, setFading] = useState(false);
  const [typing, setTyping] = useState(true);

  const snippet = SNIPPETS[snippetIdx];
  const totalChars = snippet.code.length;
  const tokens = useMemo(() => tokenize(snippet.code, snippet.lang), [snippetIdx]);

  useEffect(() => {
    if (!enabled) return;
    setCharCount(0);
    setFading(false);
    setTyping(true);
    const id = setInterval(() => {
      setCharCount(prev => prev < totalChars ? prev + 1 : prev);
    }, 35);
    return () => clearInterval(id);
  }, [snippetIdx, enabled, totalChars]);

  useEffect(() => {
    if (!enabled || charCount < totalChars) return;
    setTyping(false);
    const pauseTimer = setTimeout(() => {
      setFading(true);
      const fadeTimer = setTimeout(() => {
        setSnippetIdx(p => (p + 1) % SNIPPETS.length);
      }, 600);
      return () => clearTimeout(fadeTimer);
    }, 2500);
    return () => clearTimeout(pauseTimer);
  }, [charCount, totalChars, enabled]);

  const rendered = useMemo(() => {
    let count = 0;
    const elements = [];
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (count >= charCount) break;
      const visibleText = tok.text.slice(0, charCount - count);
      elements.push(
        <span key={t} style={{ color: TOKEN_COLORS[tok.type] || TOKEN_COLORS.plain }}>
          {visibleText}
        </span>
      );
      count += tok.text.length;
    }
    return elements;
  }, [tokens, charCount]);

  const langInfo = LANG_LABEL[snippet.lang] || LANG_LABEL.javascript;

  if (!enabled) return <>{children}</>;

  return (
    <div style={{ position: "relative", minHeight: "100vh", overflow: "hidden" }}>
      <div aria-hidden="true" style={{
        position: "fixed", inset: 0, zIndex: 0,
        background: "#EFF6FF",
        overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(#EFF6FF 1px, transparent 1px), linear-gradient(90deg, #EFF6FF 1px, transparent 1px)",
          backgroundSize: "60px 24px",
        }} />

        <div style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          opacity: fading ? 0 : opacity,
          transition: "opacity 0.6s ease",
        }}>
          <div style={{
            width: "min(700px, 85vw)",
            fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
            fontSize: "clamp(12px, 1.4vw, 15px)",
            lineHeight: 1.7,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}>
            <div style={{
              display: "inline-block",
              marginBottom: 12,
              padding: "2px 10px",
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 0.5,
              color: langInfo.color,
              background: langInfo.color + "12",
              border: `1px solid ${langInfo.color}20`,
            }}>
              {langInfo.text}
            </div>

            <div style={{ display: "flex", gap: 16 }}>
              <div style={{
                color: "#CBD5E1",
                userSelect: "none",
                textAlign: "right",
                minWidth: 28,
                fontSize: "inherit",
                lineHeight: "inherit",
              }}>
                {snippet.code.slice(0, charCount).split("\n").map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>

              <div style={{ flex: 1, position: "relative" }}>
                {rendered}
                {typing && (
                  <span style={{
                    display: "inline-block",
                    width: 2,
                    height: "1.1em",
                    background: "#2563EB",
                    marginLeft: 1,
                    verticalAlign: "text-bottom",
                    animation: "codeCursorBlink 0.8s step-end infinite",
                    boxShadow: "0 0 8px #93C5FD",
                  }} />
                )}
              </div>
            </div>
          </div>
        </div>

        <div style={{
          position: "absolute",
          bottom: -120, right: -80,
          width: 400, height: 400,
          borderRadius: "50%",
          background: "radial-gradient(circle, #EFF6FF 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute",
          top: -100, left: -60,
          width: 350, height: 350,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(65,105,178,0.03) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
      </div>

      <div style={{ position: "relative", zIndex: 1, minHeight: "100vh" }}>
        {children}
      </div>

      <style>{`
        @keyframes codeCursorBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default AnimatedCodeBackground;
