const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const { webcrypto } = require('node:crypto')

function submission(prepare, upload) {
  const exports = {}
  const code = ts.transpileModule(readFileSync('src/modules/inquiries/services/publicInquirySubmission.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  vm.runInNewContext(code, { exports, require: () => ({ apiClient: { post: prepare } }), process: { env: { NODE_ENV: 'production', NEXT_PUBLIC_INQUIRY_UPLOAD_ORIGIN: 'https://api.example.test' } }, crypto: webcrypto, URL, FormData, Uint8Array, fetch: upload })
  return exports.createInquirySubmitter()
}
const grant = () => Response.json({ data: { submissionToken: 'a'.repeat(43), uploadUrl: 'https://api.example.test/api/v1/inquiries/submissions/upload', expiresAt: new Date(Date.now() + 300000).toISOString() } })
const options = { actorId: null, turnstileToken: 'challenge' }
test('retry reuses permission after an uncertain upload, sends no cookies, and binds file content', async () => {
  let prepared = 0, uploaded = 0
  const send = submission(async (path, body) => {
    prepared++; assert.equal(path, '/inquiries/submissions/prepare')
    assert.equal(body.attachments[0].sha256.length, 64)
    return grant()
  }, async (url, request) => {
    assert.equal(request.credentials, 'omit')
    assert.equal(request.headers['X-Inquiry-Submission-Token'], 'a'.repeat(43))
    assert.equal(JSON.parse(request.body.get('inquiry')).fullName, 'Customer')
    if (++uploaded === 1) throw new Error('connection lost')
    return Response.json({ data: { targetId: 12 } })
  })
  const files = [new File(['%PDF-1.7'], 'cargo.pdf', { type: 'application/pdf' })]
  await assert.rejects(send({ fullName: 'Customer' }, files, options), /connection lost/)
  assert.equal((await send({ fullName: 'Customer' }, files, options)).targetId, 12)
  assert.equal(prepared, 1)
  await send({ fullName: 'Customer' }, files, options)
  assert.equal(prepared, 2, 'a completed permission is not reused for a new submission')
})
test('changed payload or account needs new permission', async () => {
  let prepared = 0
  const send = submission(async () => { prepared++; return grant() }, async () => { throw new Error('offline') })
  await assert.rejects(send({ company: 'A' }, [], options))
  await assert.rejects(send({ company: 'B' }, [], options))
  await assert.rejects(send({ company: 'B' }, [], { ...options, actorId: 7 }))
  assert.equal(prepared, 3)
})
for (const uploadUrl of ['https://evil.test/api/v1/inquiries/submissions/upload', 'http://api.example.test/api/v1/inquiries/submissions/upload', 'https://api.example.test/admin', 'https://api.example.test/api/v1/inquiries/submissions/upload?token=secret']) {
  test(`rejects untrusted upload destination ${uploadUrl}`, async () => {
    let uploaded = false
    const send = submission(async () => Response.json({ data: { ...(await grant().json()).data, uploadUrl } }), async () => { uploaded = true })
    await assert.rejects(send({}, [], options), /destination/)
    assert.equal(uploaded, false)
  })
}
test('rejects excessive files before preparing a grant', async () => {
  const send = submission(() => { throw new Error('must not prepare') }, () => {})
  await assert.rejects(send({}, Array(11).fill(new File(['x'], 'cargo.pdf')), options), /up to 10/)
})

test('refreshes a single-use challenge after a rejected prepare request',async()=>{
 let resets=0
 const send=submission(async()=>Response.json({message:'verification expired'},{status:400}),()=>{throw new Error('must not upload')})
 await assert.rejects(send({},[],{...options,onVerified:()=>resets++}),/verification expired/)
 assert.equal(resets,1)
})
test('expired account sessions receive recovery guidance',async()=>{
 const send=submission(async()=>Response.json({message:'Unauthorized'},{status:401}),()=>{})
 await assert.rejects(send({},[],options),/session has expired.*sign in again/)
})
