const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function browserSession() {
  const values = new Map()
  const storage = {getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,String(v)), removeItem: k => values.delete(k)}
  const requests = []
  const context = vm.createContext({localStorage: storage, sessionStorage: storage,
    window: {location: {pathname:'/login',href:'/login'}}, Response, Headers, FormData, AbortController, setTimeout, clearTimeout,
    console: {log(){},warn(){},error(){}}, process:{env:{NEXT_PUBLIC_API_TIMEOUT:'0'}},
    fetch: async (url,options) => {requests.push({url,options}); return context.respond(url,options)},
  })
  const cache = new Map()
  function load(relative) {
    const filename=path.resolve(__dirname,'..',relative)
    if(cache.has(filename)) return cache.get(filename).exports
    const module={exports:{}};cache.set(filename,module)
    const source=ts.transpileModule(fs.readFileSync(filename,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
    vm.runInContext(`(function(require,module,exports){${source}\n})`,context)(name => {
      if(!name.startsWith('@/') && !name.startsWith('.')) return require(name)
      const target=name.startsWith('@/') ? path.join('src',name.slice(2)) : path.relative(path.resolve(__dirname,'..'),path.resolve(path.dirname(filename),name))
      return load(target+'.ts')
    },module,module.exports)
    return module.exports
  }
  return {authService:load('src/modules/auth/services/authService.ts').authService,
    requests,storage,respondWith:f=>{context.respond=f}}
}
const user={id:7,email:'customer@example.test',fullName:'Customer',phone:'+84901234567',company:'Company'}
const ok=()=>Response.json({success:true,message:'ok',data:{user}})

test('cookie login sends identifier and remember without storing any token',async()=>{
 const b=browserSession();b.storage.setItem('auth_token','legacy-token');b.respondWith(ok)
 const r=await b.authService.login(user.email,'Password1',false)
 assert.equal(r.success,true);assert.equal(JSON.parse(b.requests[0].options.body).identifier,user.email)
 assert.equal(JSON.parse(b.requests[0].options.body).remember,false)
 assert.equal(b.storage.getItem('auth_token'),null);assert.equal(b.storage.getItem('auth_user'),null)
 assert.equal(b.requests[0].options.credentials,'include')
 assert.equal(new Headers(b.requests[0].options.headers).has('authorization'),false)
})
test('forged browser profile does not establish an authenticated user',()=>{
 const b=browserSession();b.storage.setItem('auth_user',JSON.stringify(user))
 assert.equal(b.authService.getUser(),null)
})
test('session is hydrated from the server without a JavaScript token',async()=>{
 const b=browserSession();b.respondWith(()=>Response.json({success:true,data:user}))
 const r=await b.authService.getCurrentUser();assert.equal(r.data.id,7)
 assert.equal(b.requests[0].url,'/api/v1/auth/me');assert.equal(b.authService.getUser().id,7)
})
test('logout revokes the backend session and clears the in-memory user',async()=>{
 const b=browserSession();b.respondWith(ok);await b.authService.login(user.email,'Password1')
 await b.authService.logout();assert.equal(b.authService.getUser(),null)
 assert.equal(b.requests.at(-1).url,'/api/v1/auth/logout');assert.equal(b.requests.at(-1).options.method,'POST')
})
test('profile update only accepts self-service fields and uses PATCH auth/me',async()=>{
 const b=browserSession();b.respondWith(()=>Response.json({success:true,data:user}))
 await b.authService.updateProfile({...user,role:'ROLE_ADMIN',id:99})
 const r=b.requests[0];assert.equal(r.url,'/api/v1/auth/me');assert.equal(r.options.method,'PATCH')
 const data=JSON.parse(r.options.body);assert.equal('role' in data,false);assert.equal('id' in data,false);assert.equal('email' in data,false)
})
test('registration uses the current cookie-based backend contract',async()=>{
 const b=browserSession();b.respondWith(ok);await b.authService.register(user.email,user.fullName,'Password1')
 assert.equal(b.requests[0].url,'/api/v1/auth/register');assert.equal(b.storage.getItem('auth_token'),null)
})
test('an expired server session clears verified profile data',async()=>{
 const b=browserSession();b.respondWith(ok);await b.authService.login(user.email,'Password1')
 b.respondWith(()=>Response.json({success:false},{status:401}));const r=await b.authService.getCurrentUser()
 assert.equal(r.success,false);assert.equal(b.authService.getUser(),null)
})
test('late profile response cannot resurrect a user after logout',async()=>{
 const b=browserSession();let resolve;b.respondWith(url=>url.endsWith('/me')?new Promise(r=>{resolve=r}):ok())
 const pending=b.authService.getCurrentUser();await b.authService.logout();resolve(Response.json({success:true,data:user}))
 await pending;assert.equal(b.authService.getUser(),null)
})

test('cookie authentication works when browser storage is unavailable',async()=>{
 const b=browserSession();b.storage.removeItem=()=>{throw new Error('Storage disabled')};b.respondWith(ok)
 assert.equal((await b.authService.login(user.email,'Password1')).success,true)
 assert.equal(b.requests[0].options.credentials,'include')
})
