import fs from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";
const root="tests/api/";
const {ops}=JSON.parse(fs.readFileSync(root+"contract.json","utf8"));
const found=new Set();
for(const file of fs.readdirSync(root).filter(f=>f.endsWith(".spec.ts"))){
  // Phân tích AST mà không chạy file test hay gửi yêu cầu.
  const source=ts.createSourceFile(file,fs.readFileSync(root+file,"utf8"),ts.ScriptTarget.Latest,true);
  for(const node of source.statements){
    if(!ts.isExpressionStatement(node)||!ts.isCallExpression(node.expression)||node.expression.expression.getText()!=="scenario")continue;
    const [key,role,mode,spec]=node.expression.arguments;
    const k=key.text;
    assert(ops[k] && !found.has(k),k);
    assert(["student","lecturer"].includes(role.text),k);
    assert(!/\/(admin|native)\//.test(k),k);
    assert(k.startsWith("GET ") ? ["locked","read"].includes(mode.text) : ["auth","write"].includes(mode.text),k);
    const input=spec?.getText()??"";
    for(const p of ops[k].parameters??[])if(p.required)assert(input.includes(p.name+":"),k+" "+p.name);
    if(ops[k].requestBody && mode.text!=="auth")assert(/body:|file:/.test(input),k);
    found.add(k);
  }
}
assert.deepEqual(found,new Set(Object.keys(ops)));
assert.equal(found.size,160);
console.log("Đã đối chiếu 160 method + path, không trùng. Chưa đánh giá phản hồi máy chủ.");
