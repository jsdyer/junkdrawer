import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { indexTable, hashOf, score, toCsv } from '../web/model.mjs'

const data = JSON.parse(readFileSync(new URL('../web/data/households.json', import.meta.url)))
const { parse, lookup, compare, deal } = indexTable(data)
const defaults = data.default
const get = overrides => lookup({ ...defaults, ...overrides })

test('canonical story links select the four exact source observations', () => {
  for (const [device, action, percent, line] of [
    ['phones','kept',37,21690], ['computers','kept',23,21650],
    ['phones','depot',33,21684], ['computers','depot',64,21644]
  ]) {
    const state = {device, action, year:'2023', place:'1'}
    const hash = '#device=' + device + '&action=' + action + '&year=2023&place=1'
    assert.equal(hashOf(state), hash)
    assert.deepEqual(parse(hash), {state, invalid:false})
    const row = lookup(state)
    assert.deepEqual([row.percent, row.line], [percent,line])
    assert.match(row.base, /with unwanted/)
  }
  assert.equal(get({action:'had'}).base, 'all households')
  assert.equal(get({}).note, 7)
  assert.equal(get({action:'had'}).percent, 14)
  assert.equal(parse('#device=<script>').invalid, true)
})

test('reported, caution, too unreliable and missing stay distinct', () => {
  const caution = get({action:'repaired'})
  assert.deepEqual([caution.percent,caution.flag], [1,'E'])
  const f = get({device:'computers',action:'resale',year:'2011'})
  assert.deepEqual([f.percent,f.flag,f.line], [null,'F',7])
  const gap = get({device:'cfl',action:'sold'})
  assert.deepEqual([gap.percent, gap.flag, gap.line], [null,'absent',undefined])
  const csv = toCsv([caution, f, gap],data,'https://coolcode.ca/junkdrawer/')
  assert.match(csv, /"1","E","Use with caution"/)
  assert.match(csv, /"","F","Too unreliable to publish"/)
  assert.match(csv, /"","","No row in this edition"/)
  assert.match(csv, /https:\/\/coolcode.ca\/junkdrawer\/#device=phones/)
})

test('coverage, search aliases, accents and history', () => {
  assert.equal(data.points.length,28808)
  assert.equal(data.points.filter(r => r[4] !== null).length,7102)
  assert.deepEqual(compare(defaults,'year').map(r=>r.percent),[44,44,46,42,40,38,37])
  assert.equal(compare(defaults,'place','montreal')[0].place,'21')
  assert.equal(compare(defaults,'device','laptop')[0].device,'computers')
  assert.equal(compare(defaults,'action','drop-off')[0].action,'depot')
  assert.equal(compare(defaults,'place','nonsense').length,0)
  const extended = indexTable({...data, places:[...data.places, {id:'57',label:'New area'}]})
  assert.equal(extended.compare(defaults,'place').length,57)
  assert.equal(extended.parse('#place=57').state.place,'57')
})

test('game uses different devices, sound observations and distance in points', () => {
  const rounds = deal(defaults, () => 0)
  assert.equal(rounds.length,5)
  assert.equal(new Set(rounds.map(r=>r.device)).size,5)
  for (const r of rounds) {
    assert.equal(r.flag,'')
    assert.notEqual(hashOf(r),hashOf(defaults))
    assert.ok(Number.isInteger(r.percent))
  }
  assert.equal(score(37,37),100)
  assert.equal(score(0,100),0)
  assert.equal(score(35,37),98)
  assert.throws(()=>score(50,null),RangeError)
})
