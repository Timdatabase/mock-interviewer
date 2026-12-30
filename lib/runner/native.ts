import { nativeTypes, signatures, type Compiled, type Kind } from "./languages";
import type { TestCase, RunResult } from "./types";
import { matchesOutput } from "./validate";

// Generate typed calls in a separate file. No candidate input enters a shell command.
function literal(lang: Compiled, k: Kind, value: unknown, depth = 0): string {
  const java = lang === "java",
    go = lang === "go";
  const type = nativeTypes[k][lang];
  const child = (key: Kind, v: unknown) => literal(lang, key, v, depth + 1);
  if (depth > 80) throw Error("Use a shallower input.");
  if (
    k === "int" &&
    typeof value === "number" &&
    Number.isInteger(value) &&
    Math.abs(value) <= 2147483647
  )
    return String(value);
  if (k === "string" && typeof value === "string") {
    const bytes = Buffer.from(value);
    if (java)
      return (
        'new String(java.util.Base64.getDecoder().decode("' +
        bytes.toString("base64") +
        '"),java.nio.charset.StandardCharsets.UTF_8)'
      );
    if (go) return JSON.stringify(value);
    return (
      'string("' +
      Array.from(bytes, (b) => "\\x" + b.toString(16).padStart(2, "0")).join(
        "",
      ) +
      '",' +
      bytes.length +
      ")"
    );
  }
  if (k === "tree" && value === null)
    return java ? "null" : go ? "nil" : "nullptr";
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (k === "tree") {
      const args = [
        child("int", obj.val),
        child("tree", obj.left ?? null),
        child("tree", obj.right ?? null),
      ].join(",");
      return java
        ? "node(" + args + ")"
        : (go ? "&TreeNode" : "new TreeNode") + "{" + args + "}";
    }
    if (k === "graph") {
      const entries = Object.entries(obj)
        .map(([key, list]) => {
          const a = child("string", key),
            b = child("strings", list);
          return java
            ? "Map.entry(" + a + "," + b + ")"
            : go
              ? a + ":" + b
              : "{" + a + "," + b + "}";
        })
        .join(",");
      return java
        ? "new HashMap<String,String[]>(Map.ofEntries(" + entries + "))"
        : type + "{" + entries + "}";
    }
  }
  if (
    Array.isArray(value) &&
    (k === "ints" || k === "matrix" || k === "pairs" || k === "strings")
  ) {
    const sub = {
      ints: "int",
      matrix: "ints",
      strings: "string",
      pairs: "strings",
    } as const;
    return (
      (java ? "new " : "") +
      type +
      "{" +
      value.map((x) => child(sub[k], x)).join(",") +
      "}"
    );
  }
  throw Error("Expected " + type + ".");
}

const cpp = String.raw`#include "solution.cpp"
#include <cstdio>
void emit(int n){cout<<n;}
void emit(const string& s){
 cout<<'"';
 for(unsigned char c:s){
   if(c<32||c==34||c==92){char buf[7];snprintf(buf,7,"\\u%04x",c);cout<<buf;}
   else cout<<c;
 }
 cout<<'"';
}
template<class T> void emit(const vector<T>& v){
 cout<<"[";bool first=true;
 for(auto &x:v){if(!first)cout<<",";first=false;emit(x);}cout<<"]";
}
int main(){
`;
const java = String.raw`import java.util.*;
class Runner {
 static String json(Object v){
   if(v instanceof String s){
      StringBuilder b=new StringBuilder("\"");
      for(char c:s.toCharArray())b.append(String.format("\\u%04x",(int)c));
      return b.append('"').toString();
   }
   if(v instanceof Object[] a){StringJoiner j=new StringJoiner(",","[","]");for(Object x:a)j.add(json(x));return j.toString();}
   if(v instanceof int[] a)return Arrays.toString(a);
   return String.valueOf(v);
 }
`;
const go = `package main
import ("encoding/json"; "fmt")
func emit(v any){data,err:=json.Marshal(v);if err!=nil{panic(err)};fmt.Printf("\\nSIGNAL_RESULT:%s\\n",data)}
func main(){
`;
export function program(
  lang: Compiled,
  id: string,
  code: string,
  tests: TestCase[],
) {
  if (!Object.hasOwn(signatures, id))
    throw Error("Choose a standard coding question.");
  const sig = signatures[id];
  const calls = tests
    .map(({ args }, i) => {
      try {
        const kinds = Object.values(sig.args);
        if (args.length !== kinds.length)
          throw Error("Check the number of arguments.");
        const call =
          "solve(" +
          kinds.map((k, j) => literal(lang, k, args[j])).join(",") +
          ")";
        if (lang === "java")
          return (
            'System.out.println("\\nSIGNAL_RESULT:"+json(new Solution().' +
            call +
            "));"
          );
        if (lang === "go") return "emit(" + call + ")";
        return (
          "{auto answer=" +
          call +
          ';cout<<"\\nSIGNAL_RESULT:";emit(answer);cout<<endl;}'
        );
      } catch (e) {
        throw Error(
          "Case " +
            (i + 1) +
            " · " +
            (e instanceof Error ? e.message : "Invalid arguments."),
        );
      }
    })
    .join("\n");
  const helper =
    sig.args.root === "tree"
      ? "static Solution.TreeNode node(int v,Solution.TreeNode l,Solution.TreeNode r){Solution.TreeNode t=new Solution.TreeNode();t.val=v;t.left=l;t.right=r;return t;}"
      : "";
  const harness =
    (lang === "cpp"
      ? cpp
      : lang === "go"
        ? go
        : java +
          helper +
          "public static void main(String[] args) throws Exception {\n") +
    calls +
    (lang === "java" ? "\n}}" : "\n}");
  if (harness.length > 500000) throw Error("Shorten the test inputs.");
  const [file, driver, build, run] = {
    cpp: [
      "solution.cpp",
      "runner.cpp",
      "g++ -std=c++17 runner.cpp -o runner",
      "./runner",
    ],
    java: [
      "Solution.java",
      "Runner.java",
      "javac Solution.java Runner.java",
      "java -Xmx128m Runner",
    ],
    go: [
      "solution.go",
      "runner.go",
      "GOPROXY=off go build -o runner solution.go runner.go",
      "./runner",
    ],
  }[lang];
  return {
    files: [
      { path: file, content: Buffer.from(code) },
      { path: driver, content: Buffer.from(harness) },
    ],
    build,
    run,
  };
}
export function readOutput(
  id: string,
  tests: TestCase[],
  text: string,
  durationMs: number,
): RunResult {
  const lines = text.split(/\r?\n/);
  const values = lines.filter((l) => l.startsWith("SIGNAL_RESULT:"));
  const logs = lines
    .filter((l) => l && !l.startsWith("SIGNAL_RESULT:"))
    .slice(0, 50);
  if (values.length !== tests.length)
    throw Error("Incomplete output. Check the return value and output size.");
  const cases = tests.map((test, i) => {
    const actual = JSON.parse(values[i].slice("SIGNAL_RESULT:".length));
    return {
      ...test,
      actual,
      passed: matchesOutput(id, test.args, actual, test.expected),
    };
  });
  return { cases, logs, durationMs };
}
