import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {runInThisContext} from "node:vm";
import "./prepare-runner.mjs";

// Exercise the exact browser artifact, including the embedded WASM binary.
globalThis.self=globalThis;
let result;
globalThis.postMessage=(message)=>{result=message};
runInThisContext(await readFile("public/_runner/runner.js","utf8"));
for(const language of ["javascript","typescript"]){
 await self.onmessage({data:{language,code:language==="javascript"?"function solve(n){return n+1}":"function solve(n: number): number {return n+1}",questionId:"increment",tests:[{name:"One",args:[1],expected:2}]}});
 assert.equal(result.cases[0]?.passed,true,result.error);
 console.log(language,"worker passed");
}
