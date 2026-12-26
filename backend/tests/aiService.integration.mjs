// Real FastAPI HTTP, simulated persistence. Run when FastAPI is active.
import assert from "node:assert/strict";
import {createAiHandlers} from "../lib/aiHandlers.js";
import {db,req,run} from "./aiMemory.mjs";
const h=createAiHandlers(db());
assert.equal((await run(h.status,req("a"))).data.available,true);
const a=(await run(h.create,req("a"))).data._id;
const b=(await run(h.create,req("b"))).data._id;
for(const question of ["Mèo cần bao nhiêu khay cát?","Chó cần đi dạo không?","Mèo con ăn gì?","Cách sửa lỗi MongoDB?","Chó khó thở"]){
 const result=await run(h.ask,req("a",a,{question}));
 assert.equal(result.code,201);assert.ok(result.data.answer.length>0);
 console.log(question,"=>",result.data.answer.slice(0,120).replace(/\n/g," "));
}
assert.equal((await run(h.history,req("a",a))).data.turns.length,5);
assert.equal((await run(h.history,req("b",b))).data.turns.length,0);
assert.equal((await run(h.history,req("b",a))).code,404);
console.log("Live FastAPI gateway smoke test passed.");
