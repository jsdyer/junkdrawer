import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { indexTable, hashOf, pairHash, pairModel, score, toCsv } from '../web/model.mjs'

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

const config = JSON.parse(readFileSync(new URL('../web/pairs.json', import.meta.url)))
const pairs = pairModel(indexTable(data),config)
const first = config.first

test('a challenge, its reveal and the two item links each have distinct destinations', () => {
  const hash = '#device=phones&action=depot&year=2023&place=1&vs=tv'
  assert.equal(pairHash(first),hash)
  assert.deepEqual(pairs.read(hash).pair,first)
  assert.equal(pairs.read(hash).reveal,false)
  assert.equal(pairs.read(hashOf(first)),null)
  assert.equal(pairs.read(hashOf(first)+'&vs=phones').invalid,true)
  assert.equal(pairs.read(hashOf(first)+'&vs=%3Cbad%3E').invalid,true)
  const revealed = pairHash(first,true,'action')
  assert.equal(revealed,hash+'&view=compare&by=action')
  assert.deepEqual(pairs.read(revealed),{pair:first,reveal:true,field:'action'})
  const rows = pairs.pairRows(first)
  assert.deepEqual(rows.map(r=>[r.percent,r.line]),[[33,21684],[67,21664]])
  assert.equal(pairs.gap(rows),34)
  const years = pairs.sequence(first,'year')
  assert.deepEqual(years.map(r=>r.label),data.years)
  assert.deepEqual(years.at(-1).values.map(r=>r.percent),[25,50])
  const actions = pairs.sequence(first,'action')
  assert.equal(actions.length,data.actions.length)
  assert.deepEqual(actions.at(-1).values.map(r=>r.base),['all households','all households'])
})

test('incomplete, overlapping and flagged pairs remain available for exploration only', () => {
  for (const patch of [
    {device:'cfl',action:'sold'}, {device:'computers',year:'2011',action:'resale'},
    {action:'repaired'}, {device:'mercury',vs:'cfl'}, {action:'had'}
  ]) {
    const pair = {...first,...patch}
    assert.equal(pairs.canPlay(pair),false)
    assert.equal(pairs.read(pairHash(pair)).reveal,true)
  }
  const missing = {...first,device:'cfl',action:'sold'}
  assert.equal(pairs.gap(pairs.pairRows(missing)),null)
  const alternative = pairs.alternative(missing)
  assert.deepEqual(pairs.pairRows(alternative).map(r=>[r.device,r.flag]),[['cfl',''],['tv','']])
  const extended = pairModel(indexTable(data),{...config,minimumGap:35})
  assert.equal(extended.canPlay(first),false)
})

test('national questions rotate items and actions, never scoring a suppressed cell', () => {
  let current = first
  for (let i=1; i<51; i++) {
    const pair = pairs.next(current,()=>i/51)
    assert.equal(pair.place,'1')
    assert.equal(pairs.canPlay(pair),true)
    assert.ok(pairs.gap(pairs.pairRows(pair)) >= config.minimumGap)
    assert.notEqual(pair.action,current.action)
    assert.equal(new Set([pair.device,pair.vs,current.device,current.vs]).size,4)
    current = pair
  }
})
