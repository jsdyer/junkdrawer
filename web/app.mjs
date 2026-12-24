import { hashOf, indexTable, pairHash, pairModel, quality, score, toCsv } from './model.mjs'

const $ = id => document.getElementById(id)
const element = (tag, text, className) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (className) node.className = className
  return node
}

function illustration(item) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox','0 0 80 64')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', './devices.svg#' + item)
  svg.append(use)
  return svg
}

function start(data,config) {
  const table = indexTable(data)
  const { choices, parse, lookup, compare, deal } = table
  let state, game, displayed
  let field = 'device'
  const tabs = [...document.querySelectorAll('[data-field]')]
  for (const key of ['place', 'year', 'action']) {
    for (const x of choices[key]) $(key).add(new Option(x.label, x.id))
    $(key).onchange = () => select({ [key]: $(key).value })
  }
  const devices = new Map()
  for (const item of data.devices) {
    const button = element('button')
    button.append(illustration(item.id), element('span', item.label))
    button.onclick = () => {
      select({ device: item.id })
      $('card').scrollIntoView({block:'nearest'})
    }
    devices.set(item.id, button)
    $('devices').append(button)
  }
  const shuffle = element('button')
  shuffle.append(element('b', '?'), element('span','Surprise me'))
  shuffle.onclick = () => {
    const options = compare(state, 'device').filter(r => r.percent !== null && r.device !== state.device)
    if (options.length) select({device: options[Math.floor(Math.random() * options.length)].device})
    else select({ ...data.default, device: data.devices[Math.floor(Math.random() * devices.size)].id })
  }
  $('devices').append(shuffle)
  const dots = Array.from({length: 100}, () => element('i'))
  $('matrix').append(...dots)

  const pairTools = pairModel(table,config)
  let pair, pick, revealed = false, pairField = 'year', sequence = []
  let wins = 0, played = 0
  const percent = r => r.percent === null ? (r.flag === 'F' ? 'F' : '—') : r.percent + '%' + (r.flag ? ' E' : '')
  const scope = action => action === 'had'
    ? 'Share of all households.'
    : 'Share of households with each type of unwanted item to dispose of.'
  const textButton = (id,on) => $(id).setAttribute('aria-pressed',String(on))
  function switchMode(mode) {
    $('archive').hidden = mode === 'match'
    $('match').hidden = mode !== 'match'
    textButton('matchMode', mode==='match')
    textButton('drawerMode', mode==='drawer')
    textButton('play', mode==='guess')
    $('worked').hidden = mode!=='drawer'
    $('play').textContent = mode==='guess' ? 'Exit game' : 'Guess %'
    $('play').title = 'Guess the percentages in ' + data.rounds + ' rounds'
    $('pairThis').hidden = mode !== 'drawer'
  }
  function startPair(value, reveal=false, selected=null, save=true) {
    game = null
    pair = value
    pick = selected
    revealed = reveal
    switchMode('match')
    $('fallback').hidden = true
    $('challengeLink').textContent = 'Copy challenge'
    $('pairLink').textContent = 'Copy comparison'
    if (save) {
      notice()
      history.replaceState(null, '', pairHash(pair,revealed,pairField))
    }
    renderPair()
  }
  function openResult(row) {
    switchMode('drawer')
    setTab('device')
    inspect(row)
  }
  function pairBar(r) {
    const track = element('span',null,'track')
    if (r.percent === null) track.classList.add('gap')
    else {
      const fill = element('span')
      fill.style.width = r.percent + '%'
      track.append(fill)
    }
    return track
  }
  function renderPair() {
    const rows = pairTools.pairRows(pair)
    const [a,b] = rows
    $('pairContext').textContent = a.location + ' · ' + a.year
    $('points').hidden = !played
    $('points').textContent = wins + '/' + played + ' correct'
    $('challenge').textContent = revealed ? a.actionName : config.questions[pair.action]
    $('denominator').textContent = scope(pair.action)
    $('instructions').hidden = revealed
    $('rivals').replaceChildren()
    $('verdict').replaceChildren()
    $('proof').replaceChildren()
    $('proof').hidden = !revealed
    $('profile').hidden = !revealed
    $('custom').textContent = revealed ? 'Change items ↓' : 'Compare items'
    $('challengeLink').hidden = !pairTools.canPlay(pair)
    $('another').textContent = pick ? 'Next pair →' : 'New pair ↻'
    for (const row of rows) {
      const item = element(revealed?'a':'button',null,'rival')
      item.append(illustration(row.device),element('strong',row.item))
      if (revealed) {
        const amount = element('span',percent(row),'pairAmount')
        item.append(amount,pairBar(row))
        if (row.flag) item.append(element('small',quality[row.flag]))
        item.append(element('small',row.line ? 'Row ' + row.line.toLocaleString('en-CA') + ' ↗' : 'Check coverage ↗','rowLink'))
        item.href = hashOf(row)
        item.onclick = event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          openResult(row)
        }
      } else {
        item.type = 'button'
        item.onclick = () => {
          if (revealed) return
          played++
          if (row.percent > (row === a ? b : a).percent) wins++
          startPair(pair,true,row.device)
          $('another').focus({preventScroll:true})
          $('another').scrollIntoView({block:'nearest'})
        }
      }
      $('rivals').append(item)
    }
    if (!revealed) return
    const gap = pairTools.gap(rows)
    const leader = a.percent > b.percent ? a : b
    const result = gap === null ? 'Missing data. Try another year, place or action.'
      : !gap ? 'The rounded percentages match.'
      : leader.item + ' led by ' + gap + (gap===1?' percentage point.':' percentage points.')
    if (pick) $('verdict').append(element('strong',pick===leader.device?'Correct! ':'You picked ' + (pick===a.device?a:b).item + '. '))
    $('verdict').append(result)
    if (rows.some(r=>r.flag==='E')) $('verdict').append(' Use with caution.')
    if (rows.some(r=>r.device==='mercury')) $('verdict').append(' CFLs + tubes combines both types of lights.')
    $('pairSummary').textContent = rows.map(row=>row.item+' '+percent(row)).join(' · ') +
      ' — ' + $('verdict').textContent
    const alternative = gap === null ? pairTools.alternative(pair) : null
    $('nearby').hidden = !alternative
    if (alternative) {
      const other = lookup(alternative)
      $('nearby').textContent = 'Try ' + other.actionName + ' · ' + other.location + ' · ' + other.year
      $('nearby').onclick = () => {
        startPair(alternative,true)
        $('pairAction').focus({preventScroll:true})
      }
    }
    const source = element('a','StatCan table')
    source.href = data.source
    const file = element('a','CSV in ZIP')
    file.href = data.archive
    $('proof').append(source,' · ',file,' · Select either item for its record.')
    renderSeries()
  }

  const pickers = {first:'device',second:'vs',pairPlace:'place',pairYear:'year',pairAction:'action'}
  for (const [id,key] of Object.entries(pickers)) {
    for (const x of choices[key==='vs'?'device':key]) $(id).add(new Option(x.label,x.id))
    $(id).onchange = () => {
      const next = {...pair,[key]:$(id).value}
      if (next.device === next.vs) next[key==='device'?'vs':'device'] = pair[key]
      startPair(next,true)
    }
  }
  function renderSeries() {
    for (const [id,key] of Object.entries(pickers)) $(id).value = pair[key]
    const yearView = pairField === 'year'
    textButton('byYear',yearView)
    textButton('byAction',!yearView)
    const row = lookup(pair)
    $('seriesTitle').textContent = row.location + ' · ' + (yearView ? row.actionName : row.year)
    $('seriesBase').textContent = yearView ? scope(pair.action) :
      'Actions can overlap. “Had some to dispose of” uses all households. Other rows use households with each item to dispose of.'
    sequence = pairTools.sequence(pair,pairField)
    $('pairChart').replaceChildren()
    for (const {row:record,label,values} of sequence) {
      const line = element('button',null,'pairRow')
      line.type = 'button'
      line.append(element('b',label))
      for (const value of values) {
        const series = element('span',null,'pairSeries')
        series.append(element('span',value.item),pairBar(value),element('strong',percent(value)))
        line.append(series)
      }
      line.title = values.map(r=>r.item+' · '+(r.line ? 'CSV row '+r.line : 'no source row')).join(' / ')
      line.setAttribute('aria-pressed',String(record[pairField] === pair[pairField]))
      line.onclick = () => {
        startPair(record,true)
        $('challenge').focus({preventScroll:true})
        $('match').scrollIntoView({block:'start'})
      }
      $('pairChart').append(line)
    }
  }
  for (const [id,axis] of [['byYear','year'],['byAction','action']]) {
    $(id).onclick = () => {
      pairField = axis
      history.replaceState(null, '',pairHash(pair,true,axis))
      $('pairLink').textContent = 'Copy comparison'
      $('fallback').hidden = true
      renderSeries()
    }
  }
  function newPair() {
    pairField='year'
    startPair(pairTools.next(pair))
    $('rivals').firstChild.focus({preventScroll:true})
    $('match').scrollIntoView({block:'start'})
  }
  $('another').onclick = $('again').onclick = newPair
  $('custom').onclick = () => {
    if (!revealed) startPair(pair,true)
    $('first').focus({preventScroll:true})
    $('profile').scrollIntoView({block:'start'})
  }
  async function sharePair(reveal) {
    const url = location.origin + location.pathname + pairHash(pair,reveal,pairField)
    try {
      await navigator.clipboard.writeText(url)
      $(reveal?'pairLink':'challengeLink').textContent = 'Copied!'
    } catch {
      $('fallback').value = url
      $('fallback').hidden = false
      $('fallback').select()
    }
  }
  $('pairLink').onclick = () => sharePair(true)
  $('challengeLink').onclick = () => sharePair(false)
  $('pairDownload').onclick = () => download(sequence.flatMap(item=>item.values),'pair-'+pairField)
  $('matchMode').onclick = () => startPair(pair || {...config.first},revealed,pick)
  $('drawerMode').onclick = () => {
    if (!$('match').hidden) {
      const {device,place,action,year} = pair
      state = {device,place,action,year}
      setTab('device')
    }
    game=null
    select({})
  }
  $('pairThis').onclick = () => {
    pairField = 'year'
    startPair({...state,vs: state.device === 'computers'?'phones':'computers'},true)
    $('challenge').focus({preventScroll:true})
    $('match').scrollIntoView({block:'start'})
  }

  function notice(text = '') {
    $('message').hidden = !text
    $('message').textContent = text
  }
  function showState() {
    const parsed = parse(location.hash)
    state = parsed.state
    const input = pairTools.read(location.hash)
    if (input) {
      pairField = input.field || 'year'
      notice(input.invalid ? 'Unrecognized pair. Try the example instead.' : '')
      return startPair(input.pair,input.reveal,null,false)
    }
    notice(parsed.invalid ? 'Unrecognized choices were reset to the example.' : '')
    game = null
    $('search').value = ''
    render()
  }
  function select(change) {
    state = { ...state, ...change }
    history.replaceState(null, '', hashOf(state))
    notice()
    render()
  }
  function inspect(row) {
    select({ device: row.device, year: row.year, action: row.action, place: row.place })
    $('evidence').open = true
    $('card').focus({preventScroll:true})
    $('card').scrollIntoView({block:'center'})
  }

  function showAnswer(r) {
    const known = r.percent !== null
    $('big').textContent = known ? r.percent + '%' : r.flag === 'F' ? 'F' : '—'
    $('statement').textContent = known ? 'of ' + r.base + ' ' + r.verb + '.' : quality[r.flag] + '.'
    $('matrix').hidden = !known
    dots.forEach((dot, index) => dot.classList.toggle('lit', index < r.percent))
    $('flag').hidden = r.flag !== 'E'
    $('flag').textContent = 'E · Use this survey estimate with caution.'
    $('note').hidden = known && r.device !== 'mercury'
    $('note').textContent = known ? 'Includes compact fluorescent lights and fluorescent tubes.'
      : 'There is no published percentage here. Try a different place, action or survey year.'
    $('evidence').open = false
    $('citation').textContent = r.line ? 'Source · StatCan row ' + r.line + ' · June 2025' : 'Check table coverage'
    $('measure').textContent = r.measure
    $('record').textContent = [r.location, r.year, 'Share of ' + r.base, r.line
      ? '38100154.csv row ' + r.line + ' (header = 1) · ' + r.vector + ' · coordinate ' + r.coord
        + ' · note ' + r.note + (r.device === 'mercury' ? ' and 14' : '')
        + ' · ' + (known ? r.percent + '% ' : '') + r.flag
      : 'No matching row'].join(' · ') + ' · Table 38-10-0154-01, June 9, 2025.'
    $('permalink').href = hashOf(r)
    $('big').href = hashOf(r)
    $('big').onclick = e => {
      e.preventDefault()
      $('evidence').open = true
      $('citation').focus()
    }
    $('example').replaceChildren()
    if (!game) {
      const alternative = lookup({ ...state, device: r.device === 'computers' ? 'phones' : 'computers' })
      const suggestion = alternative.percent !== null && known ? alternative
        : compare(state, 'place').find(x => x.place === '1' && x.percent !== null) ||
          compare(state, 'year').find(x => x.percent !== null && x.year !== state.year)
      if (suggestion) {
        const label = suggestion.device !== r.device ? suggestion.item : suggestion.place !== r.place ? 'Canada' : suggestion.year
        const link = element('a', label + ' · ' + suggestion.percent + '%' + (suggestion.flag ? ' E' : '') + '')
        link.href = hashOf(suggestion)
        $('example').append('Compare with ', link)
      }
    }
  }

  function render() {
    $('gameItem').replaceChildren()
    $('manual').hidden = true
    $('link').textContent = 'Copy link'
    switchMode(game ? 'guess' : 'drawer')
    $('filters').hidden = $('compare').hidden = $('worked').hidden = !!game
    $('question').hidden = !(game && !game.revealed)
    $('answer').hidden = !$('question').hidden
    $('feedback').hidden = $('next').hidden = !game
    const row = game ? game.rows[game.index] : lookup(state)
    for (const key of ['place', 'year', 'action']) $(key).value = state[key]
    for (const [id, button] of devices) {
      button.setAttribute('aria-pressed', id === row.device)
      button.disabled = !!game
    }
    shuffle.disabled = !!game
    $('cabinet').classList.toggle('playing', !!game)
    $('context').textContent = (game ? 'Round ' + (game.index + 1) + '/' + game.rows.length + '  ·  ' : '') +
      row.location + '  ·  ' + row.year
    $('heading').textContent = row.item + ' · ' + row.actionName
    if (game) $('gameItem').replaceChildren(illustration(row.device))
    if (game && !game.revealed) {
      $('prompt').textContent = 'What percentage of ' + row.base + ' ' + row.verb + '?'
      $('guess').value = 50
      $('guessValue').textContent = '50%'
    } else showAnswer(row)
    if (!game) chart()
  }

  function chart() {
    displayed = compare(state, field, $('search').value)
    const r = lookup(state)
    const labels = {device: r.item, action: r.actionName, place: r.location, year: r.year}
    $('chartTitle').textContent = Object.keys(labels).filter(k => k !== field).map(k => labels[k]).join(' · ')
    $('basis').textContent = field === 'action'
      ? 'Actions can overlap. “Had some to dispose of” uses all households. Other rows use households with unwanted ' + r.deviceName + ' to dispose of.'
      : field === 'device' && state.action !== 'had'
        ? 'Share of households with each type to dispose of. The base changes with the item.'
        : 'Share of ' + r.base + '.'
    $('bars').replaceChildren()
    for (const item of displayed) {
      const bar = element('a', null, 'bar')
      bar.href = hashOf(item)
      if (item[field] === state[field]) bar.setAttribute('aria-current','true')
      const track = element('span', null, 'track')
      const amount = item.percent
      if (amount !== null) {
        const fill = element('span')
        fill.style.width = amount + '%'
        track.append(fill)
      } else track.classList.add('gap')
      const text = amount !== null ? amount + '%' + (item.flag ? ' E' : '') : item.flag === 'F' ? 'F' : '—'
      const label = element('span')
      if (field === 'device') label.append(illustration(item.device))
      label.append(item.label)
      bar.append(label, track, element('strong', text))
      bar.title = [item.label, text, quality[item.flag], item.line ? 'CSV row ' + item.line : ''].filter(Boolean).join(' · ')
      bar.setAttribute('aria-label', bar.title)
      bar.onclick = e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        inspect(item)
      }
      $('bars').append(bar)
    }
    $('count').textContent = displayed.length
      ? displayed.filter(x => x.percent !== null).length + ' estimates in ' + displayed.length + ' rows shown.'
      : 'No matches. Try a shorter search.'
    $('download').disabled = !displayed.length
  }

  function setTab(axis) {
    field = axis
    for (const t of tabs) t.setAttribute('aria-pressed', t.dataset.field === axis)
    $('searchBox').hidden = field === 'year'
    $('searchLabel').textContent = {device:'Find an item',action:'Find an action',place:'Find a place'}[field] || ''
    $('search').value = ''
  }
  for (const tab of tabs) {
    tab.onclick = () => {
      setTab(tab.dataset.field)
      chart()
    }
  }
  $('search').oninput = chart
  $('download').onclick = () => download(displayed,field)
  function download(rows,field) {
    const text = toCsv(rows, data, location.origin + location.pathname)
    const url = URL.createObjectURL(new Blob([text], {type:'text/csv;charset=utf-8'}))
    const link = element('a')
    link.href = url
    link.download = 'junkdrawer-' + field + '-' + data.published + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 15000)
  }
  $('link').onclick = async () => {
    const url = location.origin + location.pathname + hashOf(state)
    try {
      await navigator.clipboard.writeText(url)
      $('link').textContent = 'Copied!'
    } catch {
      $('manual').hidden = false
      $('manual').value = url
      $('manual').select()
    }
  }
  function begin() {
    notice()
    game = { rows: deal(state), index: 0, total: 0, revealed: false }
    render()
    focusGame('guess')
  }
  function focusGame(control) {
    $(control).focus({preventScroll:true})
    $('card').scrollIntoView({block:'nearest'})
  }
  $('play').onclick = () => {
    if (game) {
      game = null
      select({})
    } else begin()
  }
  $('guess').oninput = () => { $('guessValue').textContent = $('guess').value + '%' }
  $('reveal').onclick = () => {
    if (!game || game.revealed) return
    const guess = Number($('guess').value)
    const earned = score(guess, game.rows[game.index].percent)
    game.total += earned
    game.revealed = true
    const last = game.index + 1 === game.rows.length
    $('feedback').textContent = 'You guessed ' + guess + '%. ' +
      (earned === 100 ? 'Spot on!' : (100 - earned) + (earned === 99 ? ' point off.' : ' points off.')) +
      ' +' + earned + ' · ' + (last ? 'Final score ' : 'Score ') + game.total + '/' + ((game.index + 1) * 100)
    $('next').textContent = last ? 'Play again' : 'Next item →'
    render()
    focusGame('next')
  }
  $('next').onclick = () => {
    if (game.index + 1 === game.rows.length) return begin()
    game.index++
    game.revealed = false
    render()
    focusGame('guess')
  }
  $('workspace').hidden = $('play').hidden = false
  window.addEventListener('hashchange', showState)
  showState()
}

try {
  const [data,config] = await Promise.all(['./data/households.json','./pairs.json'].map(async path => {
    const response = await fetch(path)
    if (!response.ok) throw new Error('Survey could not be loaded')
    return response.json()
  }))
  start(data,config)
} catch (error) {
  $('message').hidden = false
  $('message').textContent = 'Couldn’t load the survey. Reload the page or use the source table below.'
  console.error(error)
}
