/** Data operations are independent of browser state. Values in the archive are
 * already percentages. Never normalize, add or interpolate them. */
const keys = ['device', 'action', 'year', 'place']
export const hashOf = state => '#' + new URLSearchParams(keys.map(k => [k, state[k]])).toString()

export function indexTable(data) {
  const choices = {
    device: data.devices, action: data.actions, place: data.places,
    year: data.years.map(id => ({ id, label: id }))
  }
  const rows = new Map()
  for (const [place, year, d, a, percent, flag, vector, coord, line] of data.points) {
    const state = { device: data.devices[d].id, action: data.actions[a].id, year, place }
    rows.set(hashOf(state), { ...state, percent, flag, vector, coord, line })
  }

  function parse(hash) {
    const params = new URLSearchParams(hash.replace(/^#/, ''))
    const state = { ...data.default }
    let invalid = false
    for (const k of keys) {
      if (params.has(k)) {
        if (choices[k].some(x => x.id === params.get(k))) state[k] = params.get(k)
        else invalid = true
      }
    }
    return { state, invalid }
  }
  function lookup(state) {
    const row = rows.get(hashOf(state)) || { ...state, percent: null, flag: 'absent' }
    const device = choices.device.find(d => d.id === row.device)
    const place = choices.place.find(p => p.id === row.place)
    const action = choices.action.find(a => a.id === row.action)
    const all = row.action === 'had'
    return {
      ...row, deviceName: device.name, item: device.label, location: place.label, dguid: place.dguid,
      measure: action.template.replace('{}', device.name), verb: action.verb.replace('{}', device.name),
      note: all ? 2 : device.note, actionName: action.label,
      base: all ? 'all households' : 'households with unwanted ' + device.name + ' to dispose of'
    }
  }
  function compare(state, field, query = '') {
    const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const terms = normal(query).split(/\s+/)
    const results = choices[field].filter(x => {
      const words = normal([x.label, x.aliases, x.name, x.verb].join(' '))
      return terms.every(term => words.includes(term))
    }).map(x => ({ ...lookup({ ...state, [field]: x.id }), label: x.label }))
    return field === 'year' ? results.reverse()
      : results.sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1))
  }

  // Use only sound national observations from a single year. No selections
  // from local, unreported or caution-flagged cells can enter the game.
  function deal(current, random = Math.random) {
    const pool = []
    for (const {id: device} of data.devices) {
      const candidates = compare({ ...data.default, device }, 'action')
        .filter(r => !r.flag && r.action !== 'had' && hashOf(r) !== hashOf(current))
      if (candidates.length) pool.push(candidates[Math.floor(random() * candidates.length)])
    }
    const rounds = []
    while (pool.length && rounds.length < data.rounds) {
      rounds.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
    }
    return rounds
  }
  return { choices, parse, lookup, compare, deal }
}

export const quality = {
  E: 'Use with caution', F: 'Too unreliable to publish', absent: 'No row in this edition', '': ''
}

export function score(guess, percent) {
  if (![guess, percent].every(v => Number.isInteger(v) && v >= 0 && v <= 100))
    throw new RangeError('Choose a whole percentage from 0 to 100.')
  return 100 - Math.abs(guess - percent)
}

export function toCsv(rows, data, baseUrl) {
  const lines = [['GEO','DGUID','REF_DATE','Electronic waste','Base','Note','Percent','STATUS',
    'Quality or coverage','VECTOR','COORDINATE','CSV row','Source release','Source ZIP','Junk Drawer view']]
  for (const r of rows) lines.push([r.location, r.dguid, r.year, r.measure, r.base, r.note, r.percent,
    r.flag === 'absent' ? '' : r.flag, quality[r.flag], r.vector, r.coord, r.line, data.published,
    data.archive, baseUrl + hashOf(r)])
  return lines.map(line => line.map(x => '"' + String(x ?? '').replaceAll('"','""') + '"')
    .join(',')).join('\r\n') + '\r\n'
}

export function pairHash(pair, reveal = false, field = 'year') {
  return hashOf(pair) + '&vs=' + encodeURIComponent(pair.vs) + (reveal ? '&view=compare' : '') +
    (reveal && field === 'action' ? '&by=action' : '')
}

export function pairModel(table, config) {
  const {choices, parse, lookup} = table
  const isDevice = id => choices.device.some(item => item.id === id)
  function pairRows(pair) {
    return [pair.device,pair.vs].map(device => lookup({...pair,device}))
  }
  function gap([a,b]) {
    return a.percent === null || b.percent === null ? null : Math.abs(a.percent-b.percent)
  }
  function canPlay(pair) {
    const rows = pairRows(pair)
    return pair.device !== pair.vs && ![pair.device,pair.vs].includes('mercury') &&
      !!config.questions[pair.action] &&
      rows.every(r => !r.flag) && gap(rows) >= config.minimumGap && gap(rows) > 0
  }
  function read(hash) {
    if (!hash || hash === '#match') return {pair:{...config.first}, reveal:false}
    const params = new URLSearchParams(hash.slice(1))
    if (!params.has('vs')) return null
    const {state, invalid} = parse(hash)
    const vs = params.get('vs')
    if (invalid || !isDevice(vs) || vs === state.device) {
      return {pair:{...config.first}, reveal:false, invalid:true}
    }
    const pair = {...state,vs}
    return {pair,reveal:params.get('view') === 'compare' || !canPlay(pair),
      field:params.get('by') === 'action' ? 'action' : 'year'}
  }
  function sequence(pair, field) {
    return choices[field].map(({id,label})=> {
      const row = {...pair,[field]:id}
      return {row,label,values:pairRows(row)}
    })
  }
  // Preserve both item choices when a particular cell is unavailable.
  function alternative(pair) {
    for (const place of new Set([pair.place,config.first.place])) {
      for (const action of new Set([pair.action, ...choices.action.map(a=>a.id)])) {
        for (const year of new Set([pair.year, ...choices.year.map(y=>y.id)])) {
          const trial = {...pair,place,action,year}
          if (pairRows(trial).every(row=>!row.flag)) return trial
        }
      }
    }
    return null
  }
  // Limit scored draws to national observations with distinct, unflagged values.
  // A combined category and its component items never compete in a draw.
  let candidates
  function next(current, random=Math.random) {
    if (!candidates) {
      candidates = []
      for (const year of choices.year) {
        for (const action of choices.action.filter(a => config.questions[a.id])) {
          const set = choices.device.filter(d=>d.id !== 'mercury').map(({id:device})=>
            lookup({device,action:action.id,year:year.id,place:config.first.place})).filter(row=>!row.flag)
          set.forEach((a,i)=>{
            for (const b of set.slice(i+1)) {
              if (gap([a,b]) < config.minimumGap || !gap([a,b])) continue
              candidates.push({device:a.device,vs:b.device,action:a.action,year:a.year,place:a.place})
            }
          })
        }
      }
    }
    const fresh = candidates.filter(p => ![current.device,current.vs].includes(p.device)
      && ![current.device,current.vs].includes(p.vs) && p.action !== current.action)
    const options = fresh.length ? fresh : candidates
    if (!options.length) return {...config.first}
    const picked = {...options[Math.floor(random()*options.length)]}
    if (random() < .5) [picked.device,picked.vs] = [picked.vs,picked.device]
    return picked
  }
  return {read, pairRows, gap, canPlay, sequence, next, alternative}
}
