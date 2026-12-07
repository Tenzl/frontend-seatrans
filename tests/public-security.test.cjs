const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const {webcrypto}=require('node:crypto')
const path=require('node:path')
function load(file) {
 const exports = {}
 vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, {exports,process:{env:{NODE_ENV:'production'}},URL,Headers,crypto:webcrypto,btoa,require: name => {
 if(name==='next/server') return {NextResponse:class extends Response {static next() {return new Response(null,{headers:{'x-middleware-next':'1'}})}}}
 if(name.startsWith('./src/')) return load(name.slice(2)+'.ts')
 throw new Error(name)
 }})
 return exports
}
test('public BFF rejects administrative operations and path confusion', () => {
 const {isPublicApiAllowed:allowed}=load('src/shared/security/public-api-policy.ts')
 for(const [method,path] of [['GET','v1/admin/users'],['POST','v1/ports'],['PUT','v1/auth/me'],['GET','v1/posts/../admin'],['GET','v1/posts/%2e%2e'],['POST','v1/inquiries/submissions/upload']]) assert.equal(allowed(method,path.split('/')),false,`${method} ${path}`)
 for(const [method,path] of [['GET','v1/ports/coverage'],['GET','v1/auth/me'],['PATCH','v1/auth/me'],['POST','v1/inquiries/submissions/prepare'],['GET','v1/inquiries/shipping-agency/1/documents/2/content']]) assert.equal(allowed(method,path.split('/')),true)
})
test('production CSP permits Turnstile while requiring nonces and forbidding eval', () => {
 const {contentSecurityPolicy}=load('src/shared/security/content-security-policy.ts')
 const policy=contentSecurityPolicy('test-nonce',false)
 assert.match(policy, /nonce-test-nonce/)
 assert.match(policy, /challenges.cloudflare.com/)
 assert.match(policy, /frame-ancestors 'none'/)
 assert.ok(!policy.includes('unsafe-eval'))
})

test('public proxy denies admin and private legacy assets including encoded names',()=>{
 const {proxy}=load('proxy.ts')
 for(const url of ['/admin/users','/%61dmin/users','/signature/authorSignature.jpg','/landing-image/authorSignature.png','/landing-image/%61uthorHeader.png','/BL/original.png','/tinymce/tinymce.min.js']) {
  assert.equal(proxy({nextUrl:new URL(url,'https://site.test'),headers:new Headers()}).status,404,url)
 }
 const config=require('../next.config.js')
 assert.ok(config.images.localPatterns.length>0)
 assert.ok(config.images.localPatterns.every(({pathname})=> !/author(?:signature|header)|^\/(?:signature|BL|tinymce)\//i.test(pathname)))
})
