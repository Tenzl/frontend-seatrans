const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const ts=require('typescript')
function clock(){
 const pending=new Map(),changes=[];let sequence=0
 const exports={}
 const source=ts.transpileModule(fs.readFileSync('src/modules/auth/components/animation-timer.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 vm.runInNewContext(source,{exports,setTimeout:fn=>{const id=++sequence;pending.set(id,fn);return id},clearTimeout:id=>pending.delete(id)})
 return {pending,changes,start:()=>exports.startRepeatingPulse(active=>changes.push(active),150,()=>3000),next:()=>{const [id,fn]=pending.entries().next().value;pending.delete(id);fn()}}
}
test('cancels before the first blink',()=>{const c=clock(),stop=c.start();stop();assert.equal(c.pending.size,0);assert.deepEqual(c.changes,[])})
test('cancels the current cycle after the first blink has completed',()=>{const c=clock(),stop=c.start();c.next();c.next();assert.deepEqual(c.changes,[true,false]);stop();assert.equal(c.pending.size,0)})
test('cancels the pending reset while a blink is active',()=>{const c=clock(),stop=c.start();c.next();stop();assert.equal(c.pending.size,0);assert.deepEqual(c.changes,[true])})
test('repeated visits do not retain timers from disposed components',()=>{const c=clock();for(let i=0;i<100;i++){const stop=c.start();c.next();c.next();stop();assert.equal(c.pending.size,0)}})
