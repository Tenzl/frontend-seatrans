const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function loadCoverageService(responses) {
  const requests = []
  const request = async (endpoint, signal) => {
    requests.push({ endpoint, signal })
    const response = responses.shift()
    if (!response) throw new Error(`Unexpected request: ${endpoint}`)
    return response
  }
  const file = path.resolve(__dirname, '../src/modules/landing/services/coverageService.ts')
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const module = { exports: {} }
  const context = vm.createContext({ module, exports: module.exports, console })
  const load = vm.runInContext(`(function(require,module,exports){${source}\n})`, context)
  load((name) => {
    if (name === '@/shared/config/api.config') {
      return { API_CONFIG: { PROVINCES: { ACTIVE: '/provinces/active' }, PORTS: { COVERAGE: '/ports/coverage', OPTIONS: '/ports/options', ACTIVE: '/ports/active' } } }
    }
    if (name === '@/shared/utils/provinceCoordinates') {
      return { getProvinceCoordinates: (name) => ({ 'Gia Lai': [109, 13], 'Quang Ninh': [108, 21] }[name] || [0, 0]) }
    }
    throw new Error(`Unexpected import: ${name}`)
  }, module, module.exports)
  return { loadCoverage: (signal) => module.exports.loadCoverage(request, signal), requests }
}

function ok(data) {
  return { ok: true, status: 200, json: async () => ({ success: true, data }) }
}

test('coverage joins a single bulk port response by province id', async () => {
  const service = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai', displayName: null }, { id: 2, name: 'Quang Ninh', displayName: null }, { id: 3, name: 'Unknown', displayName: 'New Province' }]),
    ok([{ id: 10, name: 'Quy Nhon', provinceId: 1, isActive: true, inCharge: true },
    { id: 11, name: 'Inactive', provinceId: 1, isActive: false, inCharge: true },
    { id: 12, name: 'Other operator', provinceId: 2, isActive: true, inCharge: false },
    { id: 13, name: 'Cai Lan', provinceId: 2, isActive: true, inCharge: true },
    { id: 14, name: 'Unplaced', provinceId: 3, isActive: true, inCharge: true },
    { id: 15, name: 'No province', provinceId: null, isActive: true, inCharge: true }]),
  ])
  const signal = new AbortController().signal
  const result = await service.loadCoverage(signal)

  assert.deepEqual(Array.from(result.mapped, (province) => [province.id, province.name, Array.from(province.ports, (port) => port.name)]), [
    [1, 'Gia Lai', ['Quy Nhon']],
    [2, 'Quang Ninh', ['Cai Lan']],
  ])
  assert.deepEqual(Array.from(result.unmapped, (province) => [province.id, province.name, Array.from(province.ports, (port) => port.name)]), [
    [3, 'New Province', ['Unplaced']],
  ])
  assert.deepEqual(Array.from(service.requests, (request) => request.endpoint), [
    '/provinces/active', '/ports/coverage',
  ])
  assert.ok(service.requests.every((request) => request.signal === signal))
})

test('coverage returns an empty network when no ports are in charge', async () => {
  const service = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai' }]),
    ok([]),
  ])
  const result = await service.loadCoverage()
  assert.equal(result.mapped.length, 0)
  assert.equal(result.unmapped.length, 0)
})

test('coverage rejects failed and malformed API responses', async () => {
  const failed = loadCoverageService([{ ok: false, status: 503, json: async () => ({ success: false }) }])
  await assert.rejects(failed.loadCoverage(), /provinces/i)

  const malformed = loadCoverageService([ok([{ id: 1, name: 'Gia Lai' }]), ok({ content: [], hasNext: 'no' })])
  await assert.rejects(malformed.loadCoverage(), /ports/i)
})

test('coverage keeps every in-charge port beyond the old 50-item cap in two requests', async () => {
 const ports=Array.from({length:60},(_,index)=>({id:index+1,name:`Port ${index+1}`,provinceId:1,isActive:true,inCharge:true}))
 const service=loadCoverageService([ok([{id:1,name:'Gia Lai'}]),ok(ports)])
 const result=await service.loadCoverage()
 assert.equal(result.mapped[0].ports.length,60)
 assert.equal(service.requests.length,2)
})
test('coverage starts province and port requests concurrently',async()=>{
 let resolve
 const pending=new Promise(r=>{resolve=r})
 const service=loadCoverageService([pending,ok([])])
 const result=service.loadCoverage()
 await Promise.resolve()
 assert.equal(service.requests.length,2)
 resolve(ok([]))
 await result
})

function unavailable(status) {
  return { ok: false, status, json: async () => ({ success: false }) }
}

test('coverage supports old deployments without requesting individual port details', async () => {
  const service = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai', displayName: 'Gia Lai' }]),
    unavailable(500),
    ok([
      { id: 10, name: 'Quy Nhon', provinceName: 'Gia Lai' },
      { id: 11, name: 'Unassigned', provinceName: null },
    ]),
  ])

  const result = await service.loadCoverage()
  assert.deepEqual(Array.from(result.mapped[0].ports, (port) => port.name), ['Quy Nhon'])
  assert.deepEqual(service.requests.map(({ endpoint }) => endpoint), [
    '/provinces/active', '/ports/coverage', '/ports/options?inChargeOnly=true&limit=50',
  ])
})

test('legacy coverage paginates by province when options hit the cap', async () => {
  const options = Array.from({ length: 50 }, (_, index) => ({
    id: index + 1, name: `Port ${index + 1}`, provinceName: 'Gia Lai',
  }))
  const service = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai' }]),
    unavailable(404),
    ok(options),
    ok({ page: 0, hasNext: true, content: [
      { id: 50, name: 'Port A', provinceId: 1, isActive: true, inCharge: true },
      { id: 3, name: 'Other operator', provinceId: 1, isActive: true, inCharge: false },
    ] }),
    ok({ page: 1, hasNext: false, content: [
      { id: 51, name: 'Port B', provinceId: 1, isActive: true, inCharge: true },
    ] }),
  ])

  const result = await service.loadCoverage()
  assert.deepEqual(Array.from(result.mapped[0].ports, (port) => port.name), ['Port A', 'Port B'])
  assert.deepEqual(service.requests.slice(3).map(({ endpoint }) => endpoint), [
    '/ports/active?provinceId=1&page=0&size=100',
    '/ports/active?provinceId=1&page=1&size=100',
  ])
})

test('legacy coverage resolves unmatched names through province IDs', async () => {
  const service = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai' }]),
    unavailable(500),
    ok([{ id: 10, name: 'Quy Nhon', provinceName: 'GIA LAI' }]),
    ok({ page: 0, hasNext: false, content: [
      { id: 10, name: 'Quy Nhon', provinceId: 1, isActive: true, inCharge: true },
    ] }),
  ])

  assert.equal((await service.loadCoverage()).mapped[0].ports[0].name, 'Quy Nhon')
})

test('coverage rejects malformed entries and inconsistent pagination', async () => {
  const malformedProvince = loadCoverageService([ok([null]), ok([])])
  await assert.rejects(malformedProvince.loadCoverage(), /provinces/i)

  const malformedPort = loadCoverageService([ok([{ id: 1, name: 'Gia Lai' }]), ok([null])])
  await assert.rejects(malformedPort.loadCoverage(), /ports/i)

  const malformedPage = loadCoverageService([
    ok([{ id: 1, name: 'Gia Lai' }]),
    unavailable(404),
    ok([{ id: 10, name: 'Quy Nhon', provinceName: 'Other' }]),
    ok({ page: 0, hasNext: true, content: [] }),
  ])
  await assert.rejects(malformedPage.loadCoverage(), /ports/i)
})

test('generated coverage has a timestamp and valid province markers', () => {
  const { fetchedAt, network } = require('../src/modules/landing/services/coverageSnapshot.json')
  assert.ok(Number.isFinite(Date.parse(fetchedAt)))
  assert.ok(Array.isArray(network.mapped))
  assert.ok(Array.isArray(network.unmapped))
  for (const province of network.mapped) {
    assert.equal(province.coordinates.length, 2)
    assert.ok(province.coordinates.every(Number.isFinite))
    assert.ok(province.ports.length > 0)
  }
})
