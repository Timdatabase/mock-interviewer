export type CodeLanguage = (typeof languages)[number]["id"];
export const languages = [
  { id: "javascript", label: "JavaScript", file: "solution.js" },
  { id: "typescript", label: "TypeScript", file: "solution.ts" },
  { id: "python", label: "Python", file: "solution.py" },
  { id: "cpp", label: "C++", file: "solution.cpp" },
  { id: "java", label: "Java", file: "Solution.java" },
  { id: "go", label: "Go", file: "solution.go" },
] as const;
export function starterFor(
  language: CodeLanguage,
  question: {
    id?: string;
    starterCode: string;
    starterCodes?: Partial<Record<CodeLanguage, string>>;
  },
) {
  const provided = question.starterCodes?.[language];
  if (provided) return provided;
  if (isCompiled(language)) return nativeStarter(language, question.id ?? "");
  const params =
    question.starterCode.match(/function solve\(([^)]*)\)/)?.[1] || "...args";
  if (language === "python")
    return `def solve(${params.replace("...args", "*args")}):\n    # Explain your approach, then implement it here.\n    # Tree nodes are dictionaries: root["val"], root["left"], root["right"].\n    pass\n`;
  if (language === "typescript") {
    const typed =
      params === "...args"
        ? "...args: any[]"
        : params
            .split(",")
            .map((param) => `${param.trim()}: any`)
            .join(", ");
    return `function solve(${typed}): any {\n  // Add specific types as you develop your approach.\n  \n}\n`;
  }
  return question.starterCode;
}

export type Compiled = "cpp" | "java" | "go";
export function isCompiled(lang: unknown): lang is Compiled {
  return lang === "cpp" || lang === "java" || lang === "go";
}
export const nativeTypes = {
  int: { cpp: "int", java: "int", go: "int" },
  string: { cpp: "string", java: "String", go: "string" },
  ints: { cpp: "vector<int>", java: "int[]", go: "[]int" },
  strings: { cpp: "vector<string>", java: "String[]", go: "[]string" },
  matrix: { cpp: "vector<vector<int>>", java: "int[][]", go: "[][]int" },
  pairs: {
    cpp: "vector<vector<string>>",
    java: "String[][]",
    go: "[][]string",
  },
  graph: {
    cpp: "unordered_map<string,vector<string>>",
    java: "Map<String,String[]>",
    go: "map[string][]string",
  },
  tree: { cpp: "TreeNode*", java: "TreeNode", go: "*TreeNode" },
};
export type Kind = keyof typeof nativeTypes;
export const signatures: Record<
  string,
  { args: Record<string, Kind>; out: Kind }
> = {
  "pair-budget": { args: { prices: "ints", budget: "int" }, out: "ints" },
  "unique-window": { args: { text: "string" }, out: "int" },
  "merge-bookings": { args: { intervals: "matrix" }, out: "matrix" },
  "tree-levels": { args: { root: "tree" }, out: "matrix" },
  "tree-height": { args: { root: "tree" }, out: "int" },
  "route-hops": {
    args: { graph: "graph", start: "string", destination: "string" },
    out: "int",
  },
  "dependency-order": {
    args: { tasks: "strings", prerequisites: "pairs" },
    out: "strings",
  },
  "step-count": { args: { n: "int" }, out: "int" },
  "coin-cost": { args: { denominations: "ints", target: "int" }, out: "int" },
};
function nativeStarter(lang: Compiled, id: string) {
  const sig = signatures[id];
  if (!Object.hasOwn(signatures, id))
    throw Error("Select a standard coding question for this language.");
  const args = Object.entries(sig.args)
    .map(([name, k]) =>
      lang === "go"
        ? name + " " + nativeTypes[k][lang]
        : nativeTypes[k][lang] + " " + name,
    )
    .join(", ");
  const out = nativeTypes[sig.out][lang];
  const tree = sig.args.root === "tree";
  if (lang === "go")
    return `package main

${tree ? "type TreeNode struct { Val int; Left, Right *TreeNode }\n\n" : ""}func solve(${args}) ${out} {
    // Write your solution here.
    return ${out === "int" ? "0" : out + "{}"}
}
`;
  if (lang === "java")
    return `import java.util.*;

class Solution {
    ${tree ? "static class TreeNode { int val; TreeNode left, right; }\n    " : ""}public ${out} solve(${args}) {
        // Write your solution here.
        return ${out === "int" ? "0" : "new " + out.replace("[]", "[0]")};
    }
}
`;
  return `#include <algorithm>
#include <iostream>
#include <queue>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>
using namespace std;

${tree ? "struct TreeNode { int val; TreeNode *left, *right; };\n\n" : ""}${out} solve(${args}) {
    // Write your solution here.
    return {};
}
`;
}
