const me = Math.random().toString(36).slice(2)
// Before Squadron 0.86, squadron.language never calls back: the system's language stands in until it does.
let lang = [...(navigator.languages ?? []), navigator.language, 'en'].map((l) => (l || '').slice(0, 2).toLowerCase()).find((l) => l === 'en' || l === 'fr')
let fr, locale, T
const send = (type, extra = {}) => squadron.send({ ...extra, type, to: me, lang })

const many = (n, one, more) => (n > 1 || (!fr && n === 0) ? more : one)
const TEXTS = {
  fr: {
      loading: 'Chargement…',
      debt: 'Dette',
      open: (n) => many(n, 'ouvert', 'ouverts'),
      closed: (n) => many(n, 'fermé', 'fermés'),
      month: (n) => many(n, 'nouveau ce mois-ci', 'nouveaux ce mois-ci'),
      edit: 'Modifier',
      editAria: 'Modifier le projet Jira et l’étiquette',
      refresh: 'Actualiser',
      refreshTitle: 'Actualiser (R)',
      noJira: ['Pas encore de compte Jira.', 'Le panneau lit la dette, et les agents la créent, avec votre compte Jira.'],
      addJira: 'Ajouter un compte Jira',
      firstTitle: 'Où est la dette de ce projet ?',
      firstText: 'Chaque remarque de relecture que l’équipe accepte comme dette devient un ticket Jira, créé par un agent avec l’outil relecture_dette. Indiquez le projet Jira et l’étiquette pour les lister ici.',
      jira: 'Projet Jira',
      jiraHelp: 'La clé du projet Jira qui porte la dette de ce projet, comme RM.',
      label: 'Étiquette de la dette',
      labelHelp: 'L’étiquette que relecture_dette met sur les tickets qu’il crée.',
      query: ' Requête : ',
      listDebt: 'Lister la dette',
      cancel: 'Annuler',
      saveList: 'Enregistrer et lister',
      checkSettings: 'Vérifier les réglages',
      readingJira: 'Lecture de Jira…',
      show: 'Afficher',
      openSeg: 'Ouverts',
      closedSeg: 'Fermés',
      allSeg: 'Tous',
      filter: 'Filtrer',
      filterAria: 'Filtrer les tickets',
      selected: (n) => `${n} ${many(n, 'sélectionné', 'sélectionnés')}`,
      clear: 'Effacer',
      askFix: 'Demander à l’agent de corriger',
      inserted: 'Ajouté à votre message à l’agent : relisez-le, puis envoyez-le.',
      noTicket: (label, jira) => `Aucun ticket n’a l’étiquette ${label} dans ${jira}. Quand l’équipe accepte une remarque de relecture comme dette, un agent la crée ici avec relecture_dette.`,
      selectAll: 'Tout sélectionner',
      select: (k) => `Sélectionner ${k}`,
      key: 'Clé',
      remark: 'Remarque',
      pr: 'PR',
      status: 'Statut',
      age: 'Âge',
      inJira: (k) => `Ouvrir ${k} dans Jira`,
      onBitbucket: (n) => `Ouvrir la PR #${n} dans Bitbucket`,
      created: (d) => `Créé le ${d}`,
      noMatch: 'Aucun ticket ne correspond.',
      debtHelp: ['Les tickets viennent de ', ' : sur une PR, demandez à votre agent d’accepter un fil de relecture comme dette. Il crée le ticket avec le fil, le fichier et la raison.'],
      rounds: 'Allers-retours',
      notBitbucket: 'origin n’est pas sur Bitbucket',
      mergedPrs: (n) => ` · ${n} PR ${many(n, 'mergée', 'mergées')}`,
      csvTitle: 'Enregistrer la mesure en CSV',
      measure: 'Mesurer',
      again: 'Mesurer à nouveau',
      measuring: 'Mesure…',
      measureTitle: 'Mesurer (M)',
      noBitbucket: ['Pas encore de compte Bitbucket.', 'Les allers-retours se lisent dans l’activité de chaque PR mergée.'],
      addBitbucket: 'Ajouter un compte Bitbucket',
      last: ['Les', 'dernières PR mergées'],
      prsAria: 'PR mergées à mesurer',
      compare: 'Comparer',
      together: 'Toutes ensemble',
      beforeAfter: 'Avant / après',
      dateAria: 'Date de comparaison',
      tryAgain: 'Réessayer',
      saved: (p) => `Enregistré dans ${p}`,
      readingBitbucket: (n) => `Lecture des ${n} dernières PR mergées et de leur activité dans Bitbucket…`,
      notMeasured: 'Pas encore mesuré. Mesurer lit une fois les dernières PR mergées ; changer la date ensuite recalcule sans relire Bitbucket.',
      group: { all: () => 'Toutes', before: (d) => `Avant le ${d}`, after: (d) => `Depuis le ${d}` },
      count: (n) => `${n} PR`,
      median: 'Médiane',
      mean: (v) => `moyenne ${v}`,
      change: 'Évolution',
      delayRow: 'Ouverture → merge',
      commentsRow: 'Commentaires de relecture',
      roundsRow: 'Tours',
      splitRow: (d) => `Date de comparaison · ${d}`,
      title: 'Titre',
      author: 'Auteur',
      merged: 'Mergée',
      delay: 'Délai',
      comments: 'Comm.',
      roundsCol: 'Tours',
      roundsHelp: 'Un tour = des commentaires de relecteurs, ou une demande de modifications, puis de nouveaux commits poussés par l’auteur. Le délai court de l’ouverture de la PR à son merge. Changer la date recalcule sans relire Bitbucket.',
      keys: [['/', 'filtrer'], ['J K', 'se déplacer'], ['X', 'sélectionner'], ['↵', 'ouvrir'], ['R', 'actualiser'], ['M', 'mesurer'], ['Échap', 'effacer']],
      day: 'j',
    },
  en: {
      loading: 'Loading…',
      debt: 'Debt',
      open: () => 'open',
      closed: () => 'closed',
      month: () => 'new this month',
      edit: 'Edit',
      editAria: 'Edit the Jira project and the label',
      refresh: 'Refresh',
      refreshTitle: 'Refresh (R)',
      noJira: ['No Jira account yet.', 'The panel reads the debt, and agents create it, with your Jira account.'],
      addJira: 'Add a Jira account',
      firstTitle: 'Where is this project’s debt?',
      firstText: 'Each review remark the team accepts as debt becomes a Jira ticket, created by an agent with the relecture_dette tool. Give the Jira project and the label to list them here.',
      jira: 'Jira project',
      jiraHelp: 'The key of the Jira project that holds this project’s debt, like RM.',
      label: 'Debt label',
      labelHelp: 'The label relecture_dette puts on the tickets it creates.',
      query: ' Query: ',
      listDebt: 'List the debt',
      cancel: 'Cancel',
      saveList: 'Save and list',
      checkSettings: 'Check the settings',
      readingJira: 'Reading Jira…',
      show: 'Show',
      openSeg: 'Open',
      closedSeg: 'Closed',
      allSeg: 'All',
      filter: 'Filter',
      filterAria: 'Filter the tickets',
      selected: (n) => `${n} selected`,
      clear: 'Clear',
      askFix: 'Ask the agent to fix',
      inserted: 'Added to your message to the agent: review it, then send.',
      noTicket: (label, jira) => `No ticket has the label ${label} in ${jira}. When the team accepts a review remark as debt, an agent creates it here with relecture_dette.`,
      selectAll: 'Select all shown',
      select: (k) => `Select ${k}`,
      key: 'Key',
      remark: 'Remark',
      pr: 'PR',
      status: 'Status',
      age: 'Age',
      inJira: (k) => `Open ${k} in Jira`,
      onBitbucket: (n) => `Open pull request #${n} on Bitbucket`,
      created: (d) => `Created ${d}`,
      noMatch: 'No ticket matches.',
      debtHelp: ['Tickets come from ', ': on a pull request, ask your agent to accept a review thread as debt. It creates the ticket with the thread, the file and the reason.'],
      rounds: 'Round trips',
      notBitbucket: 'origin is not on Bitbucket',
      mergedPrs: (n) => ` · ${n} merged ${many(n, 'PR', 'PRs')}`,
      csvTitle: 'Save the measure as CSV',
      measure: 'Measure',
      again: 'Measure again',
      measuring: 'Measuring…',
      measureTitle: 'Measure (M)',
      noBitbucket: ['No Bitbucket account yet.', 'Round trips are read from the activity of each merged pull request.'],
      addBitbucket: 'Add a Bitbucket account',
      last: ['Last', 'merged'],
      prsAria: 'Merged pull requests to measure',
      compare: 'Compare',
      together: 'All together',
      beforeAfter: 'Before / after',
      dateAria: 'Comparison date',
      tryAgain: 'Try again',
      saved: (p) => `Saved ${p}`,
      readingBitbucket: (n) => `Reading ${n} merged pull requests and their activity on Bitbucket…`,
      notMeasured: 'Not measured yet. Measure reads the last merged pull requests once; changing the date afterwards recomputes without reading Bitbucket again.',
      group: { all: () => 'All', before: (d) => `Before ${d}`, after: (d) => `Since ${d}` },
      count: (n) => `${n} ${many(n, 'PR', 'PRs')}`,
      median: 'Median',
      mean: (v) => `mean ${v}`,
      change: 'Change',
      delayRow: 'Opening → merge',
      commentsRow: 'Review comments',
      roundsRow: 'Rounds',
      splitRow: (d) => `Comparison date · ${d}`,
      title: 'Title',
      author: 'Author',
      merged: 'Merged',
      delay: 'Delay',
      comments: 'Comm.',
      roundsCol: 'Rounds',
      roundsHelp: 'A round is comments from reviewers, or a change request, then new commits pushed by the author. Delay runs from the opening of the pull request to its merge. Changing the date recomputes without reading Bitbucket again.',
      keys: [['/', 'filter'], ['J K', 'move'], ['X', 'select'], ['↵', 'open'], ['R', 'refresh'], ['M', 'measure'], ['Esc', 'clear']],
      day: 'd',
    },
}
const speak = (l) => {
  lang = l
  fr = l === 'fr'
  locale = fr ? 'fr-FR' : 'en-GB'
  T = TEXTS[l]
  document.documentElement.lang = l
}
speak(lang)

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k in el) el[k] = v
    else el.setAttribute(k, v)
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return el
}
const ICONS = {
  refresh: '<path d="M13 8a5 5 0 1 1-1.5-3.5M13 3v3h-3"/>',
  search: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3 3"/>',
  download: '<path d="M8 3v7M5 7l3 3 3-3M3 13h10"/>',
  persona: '<circle cx="8" cy="6" r="2.5"/><path d="M3.5 13a4.5 4.5 0 0 1 9 0"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  edit: '<path d="M10.5 3.5l2 2L6 12H4v-2z"/>',
  jira: '<path d="M3 4h10v8H3zM3 7h10M6 4v8"/>',
}
const icon = (name, size = 13) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  for (const [k, v] of Object.entries({ viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v)
  s.innerHTML = ICONS[name]
  return s
}
const spin = () => h('span', { className: 'spin' })

const num = (x) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(x)
const delay = (hours) => (hours < 48 ? `${num(hours)} h` : `${num(hours / 24)} ${T.day}`)
const iso = (s) => s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')
const day = (s, year) => new Date(iso(s)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined })
const ageDays = (s) => Math.max(0, Math.floor((Date.now() - Date.parse(iso(s))) / 864e5))
const month = () => new Date(Date.now()).toISOString().slice(0, 7)
const prOf = (summary) => (summary.match(/PR #(\d+)/) || [])[1]
const remarkOf = (summary) => summary.replace(/^(Debt|Dette) PR #\d+\s?: /, '')

const S = { cfg: null, debts: null, rounds: null, busy: '', error: '', errorOf: '', show: 'open', filter: '', picked: new Set(), sort: { debts: null, prs: null }, note: '', saved: '', editing: false, mode: 'all' }
const app = document.getElementById('app')

const list = () => { S.busy = 'debts'; S.error = ''; render(); send('debts', { month: month() }) }
const measure = () => { S.busy = 'measure'; S.error = ''; render(); send('measure', { ...S.cfg }) }
const save = (values, then) => { S.pending = then; send('save', { ...S.cfg, ...values }) }
const say = (text) => { S.note = text; render(); clearTimeout(say.t); say.t = setTimeout(() => { S.note = ''; render() }, 3000) }
const wait = ([title, text], button) => h('div', { className: 'wait' }, h('span', { className: 'dot' }), h('span', {}, h('b', {}, title), ' ', text), button)
const alertBox = (text, ...buttons) => h('div', { className: 'alert', role: 'alert' }, h('p', {}, text), buttons)

function sorter(table, key, label, cls) {
  const s = S.sort[table]
  const dir = s && s[0] === key ? s[1] : null
  return h('th', { className: cls, 'aria-sort': dir ? (dir > 0 ? 'ascending' : 'descending') : null },
    h('button', { onclick: () => { S.sort[table] = [key, dir === 1 ? -1 : 1]; render() } }, label, dir ? (dir > 0 ? ' ↑' : ' ↓') : ''))
}
const sorted = (rows, table, get) => {
  const s = S.sort[table]
  if (!s) return rows
  return [...rows].sort((a, b) => { const x = get(a, s[0]), y = get(b, s[0]); return (x > y ? 1 : x < y ? -1 : 0) * s[1] })
}

function settings() {
  const c = S.cfg
  const key = h('input', { className: 'mono', id: 'jira', value: c.jira, placeholder: 'RM', autocapitalize: 'characters', 'aria-describedby': 'jira-help' })
  const label = h('input', { id: 'label', value: c.label, placeholder: 'dette-technique', 'aria-describedby': 'label-help' })
  return h('form', { className: 'options', onsubmit: (e) => { e.preventDefault(); S.editing = false; save({ jira: key.value, label: label.value }, list) } },
    h('div', { className: 'row' }, h('div', {}, h('label', { htmlFor: 'jira' }, T.jira), h('p', { className: 'help', id: 'jira-help' }, T.jiraHelp)), key),
    h('div', { className: 'row' }, h('div', {}, h('label', { htmlFor: 'label' }, T.label), h('p', { className: 'help', id: 'label-help' }, T.labelHelp, c.jql && [T.query, h('code', {}, c.jql)])), label),
    h('div', { className: 'foot' }, h('button', { type: 'button', className: 'ghost', onclick: () => { S.editing = false; render() } }, T.cancel), h('button', { className: 'primary', type: 'submit' }, T.saveList)))
}

function debtSection() {
  const c = S.cfg
  const d = S.debts
  const set = !!c.jql
  const out = [
    h('div', { className: 'head' }, h('h2', {}, T.debt),
      d && h('span', { className: 'facts' }, h('b', {}, String(d.open)), ` ${T.open(d.open)} · `, h('b', {}, String(d.closed)), ` ${T.closed(d.closed)} · `, h('b', {}, String(d.month)), ` ${T.month(d.month)}`),
      h('span', { className: 'grow' }),
      set && !S.editing && [h('span', { className: 'src' }, h('b', {}, c.jira), ' · ', c.label),
        h('button', { className: 'ghost', onclick: () => { S.editing = true; render() }, 'aria-label': T.editAria }, icon('edit'), T.edit)],
      set && h('button', { className: 'ghost', onclick: list, disabled: !!S.busy || !c.accounts, title: T.refreshTitle }, S.busy === 'debts' ? spin() : icon('refresh'), T.refresh, h('kbd', {}, 'R'))),
  ]
  if (!c.accounts) out.push(wait(T.noJira, h('button', { onclick: () => send('account', { kind: 'jira' }) }, icon('plus'), T.addJira)))
  const failed = S.error && S.errorOf === 'debts'
  if (!set && !S.editing) {
    let key, label
    if (failed) out.push(alertBox(S.error))
    out.push(h('div', { className: 'first' },
      h('div', { className: 'ico' }, icon('jira', 22)),
      h('h3', {}, T.firstTitle),
      h('p', {}, T.firstText),
      h('form', { onsubmit: (e) => { e.preventDefault(); save({ jira: key.value, label: label.value }, list) } },
        h('label', {}, T.jira, (key = h('input', { className: 'mono', placeholder: 'RM', required: true, autocapitalize: 'characters' }))),
        h('label', {}, T.label, (label = h('input', { className: 'wide', value: c.label }))),
        h('button', { className: 'primary', type: 'submit', disabled: !c.accounts }, T.listDebt))))
    return out
  }
  if (S.editing) out.push(settings())
  if (failed) out.push(alertBox(S.error, !S.editing && h('button', { onclick: () => { S.editing = true; S.error = ''; render() } }, T.checkSettings)))
  if (S.busy === 'debts' && !d) return [...out, h('p', { className: 'loading', role: 'status' }, spin(), T.readingJira)]
  if (!d) return out
  const q = S.filter.toLowerCase()
  const rows = d.rows.filter((r) => (S.show === 'all' || (S.show === 'open') !== r.done) && (!q || `${r.key} ${r.summary} ${r.status}`.toLowerCase().includes(q)))
  const view = sorted(rows, 'debts', (r, k) => (k === 'age' ? ageDays(r.created) : k === 'pr' ? Number(prOf(r.summary || '') || 0) : r[k]))
  const seg = (id, text, n) => h('button', { 'aria-pressed': String(S.show === id), onclick: () => { S.show = id; render() } }, text, ' ', h('span', { className: 'n' }, String(n)))
  const picked = [...S.picked].filter((k) => d.rows.some((r) => r.key === k))
  out.push(h('div', { className: 'bar' },
    h('div', { className: 'seg', role: 'group', 'aria-label': T.show }, seg('open', T.openSeg, d.open), seg('closed', T.closedSeg, d.closed), seg('all', T.allSeg, d.rows.length)),
    h('label', { className: 'search' }, icon('search'), h('input', { id: 'filter', type: 'search', value: S.filter, placeholder: T.filter, 'aria-label': T.filterAria, oninput: (e) => { S.filter = e.target.value; render(); const f = document.getElementById('filter'); f.focus(); f.setSelectionRange(f.value.length, f.value.length) } }), h('kbd', {}, '/')),
    h('span', { className: 'grow' }),
    picked.length > 0 && [h('span', { className: 'sel' }, T.selected(picked.length)),
      h('button', { className: 'ghost', onclick: () => { S.picked.clear(); render() } }, T.clear),
      h('button', { className: 'primary', onclick: () => send('prompt', { keys: picked }) }, icon('persona'), T.askFix)]))
  if (S.note) out.push(h('p', { className: 'note', role: 'status' }, S.note))
  if (!d.rows.length) {
    out.push(h('p', { className: 'empty' }, T.noTicket(c.label, c.jira)))
    return out
  }
  const all = view.length > 0 && view.every((r) => S.picked.has(r.key))
  out.push(h('table', { className: S.busy === 'debts' ? 'dim' : '' },
    h('colgroup', {}, h('col', { style: 'width:28px' }), h('col', { style: 'width:78px' }), h('col'), h('col', { style: 'width:56px' }), h('col', { style: 'width:104px' }), h('col', { style: 'width:52px' })),
    h('thead', {}, h('tr', {},
      h('th', {}, h('input', { type: 'checkbox', checked: all, 'aria-label': T.selectAll, onchange: (e) => { view.forEach((r) => (e.target.checked ? S.picked.add(r.key) : S.picked.delete(r.key))); render() } })),
      sorter('debts', 'key', T.key), h('th', {}, T.remark), sorter('debts', 'pr', T.pr), sorter('debts', 'status', T.status), sorter('debts', 'age', T.age, 'num'))),
    h('tbody', {}, view.length ? view.map((r) => {
      const pr = prOf(r.summary || '')
      const on = S.picked.has(r.key)
      return h('tr', { tabIndex: 0, className: `${r.done ? 'done' : ''} ${on ? 'on' : ''}`, 'data-key': r.key },
        h('td', {}, h('input', { type: 'checkbox', checked: on, 'aria-label': T.select(r.key), onchange: () => toggle(r.key) })),
        h('td', {}, h('a', { className: 'k', href: r.url, title: T.inJira(r.key) }, r.key)),
        h('td', { title: r.summary }, remarkOf(r.summary || '')),
        h('td', { className: 'pr' }, pr && c.repo ? h('a', { href: `https://bitbucket.org/${c.repo}/pull-requests/${pr}`, title: T.onBitbucket(pr) }, `#${pr}`) : ''),
        h('td', {}, h('span', { className: `pill ${r.done ? 'done' : /progress|cours/i.test(r.status) ? 'doing' : ''}` }, r.status)),
        h('td', { className: 'num', title: T.created(day(r.created, true)) }, `${ageDays(r.created)} ${T.day}`))
    }) : h('tr', {}, h('td', { colSpan: 6, className: 'empty' }, T.noMatch)))))
  out.push(h('p', { className: 'foot-help' }, T.debtHelp[0], h('code', {}, 'relecture_dette'), T.debtHelp[1]))
  return out
}

function toggle(key) {
  S.picked.has(key) ? S.picked.delete(key) : S.picked.add(key)
  render()
}

function roundSection() {
  const c = S.cfg
  const v = S.rounds
  const prs = h('input', { type: 'number', min: 1, max: 100, value: c.prs, 'aria-label': T.prsAria, onchange: () => save({ prs: Number(prs.value) || 30 }) })
  const date = h('input', { type: 'date', value: c.split || '', 'aria-label': T.dateAria, onchange: () => save({ split: date.value }) })
  const merged = (v?.rows ?? []).map((r) => r.merged).sort()
  const middle = (merged[Math.floor(merged.length / 2)] || new Date(Date.now()).toISOString()).slice(0, 10)
  const mode = (id, text) => h('button', { 'aria-pressed': String(S.mode === id), onclick: () => { S.mode = id; save({ split: id === 'all' ? '' : date.value || middle }) } }, text)
  const out = [
    h('div', { className: 'head' }, h('h2', {}, T.rounds),
      h('span', { className: 'facts' }, c.repo ? [h('b', {}, c.repo), v ? T.mergedPrs(v.rows.length) : ''] : T.notBitbucket),
      h('span', { className: 'grow' }),
      h('button', { className: 'ghost', disabled: !v || !v.rows.length, onclick: () => send('export'), title: T.csvTitle }, icon('download'), 'CSV'),
      h('button', { className: 'primary', onclick: measure, disabled: !!S.busy || !c.repo || !c.bitbucket, title: T.measureTitle }, S.busy === 'measure' ? [spin(), T.measuring] : [v ? T.again : T.measure, h('kbd', {}, 'M')])),
  ]
  if (!c.bitbucket) out.push(wait(T.noBitbucket, h('button', { onclick: () => send('account', { kind: 'bitbucket' }) }, icon('plus'), T.addBitbucket)))
  out.push(h('div', { className: 'bar' },
    h('label', { className: 'inline' }, T.last[0], prs, T.last[1]),
    h('div', { className: 'seg', role: 'group', 'aria-label': T.compare }, mode('all', T.together), mode('split', T.beforeAfter)),
    S.mode === 'split' && date))
  if (S.error && S.errorOf === 'measure') out.push(alertBox(S.error, h('button', { onclick: measure }, T.tryAgain)))
  if (S.error && S.errorOf === 'export') out.push(alertBox(S.error))
  if (S.saved) out.push(h('p', { className: 'note', role: 'status' }, T.saved(S.saved)))
  if (S.busy === 'measure' && !v) return [...out, h('p', { className: 'loading', role: 'status' }, spin(), T.readingBitbucket(c.prs))]
  if (!v) {
    out.push(h('p', { className: 'empty' }, T.notMeasured))
    return out
  }
  const g = v.groups
  const when = v.split ? day(v.split) : ''
  const days = g.some((x) => x.hours && Math.max(x.hours.median, x.hours.mean) >= 48)
  const hours = (x) => (days ? `${num(x / 24)} ${T.day}` : `${num(x)} h`)
  const cell = (s, f) => h('td', { className: 'num' }, s ? [h('span', { className: 'big' }, f(s.median)), h('span', { className: 'mean' }, T.mean(f(s.mean)))] : '–')
  const change = (k) => {
    if (g.length < 2) return null
    const [a, b] = [g[0][k], g[1][k]]
    if (!a || !b || !a.median) return h('td', { className: 'num' }, '–')
    const p = Math.round(((b.median - a.median) / a.median) * 100)
    return h('td', { className: `num ${p < 0 ? 'better' : p > 0 ? 'worse' : ''}` }, `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}${fr ? ' ' : ''}%`)
  }
  const metric = (label, k, f) => h('tr', {}, h('td', {}, label), g.map((x) => cell(x[k], f)), change(k))
  out.push(h('table', { className: `summary ${S.busy === 'measure' ? 'dim' : ''}` },
    h('colgroup', {}, h('col'), g.map(() => h('col', { style: 'width:128px' })), g.length > 1 && h('col', { style: 'width:76px' })),
    h('thead', {}, h('tr', {}, h('th', {}, T.median), g.map((x) => h('th', { className: 'num' }, T.group[x.name](when), h('span', { className: 'sub' }, T.count(x.count)))), g.length > 1 && h('th', { className: 'num' }, T.change))),
    h('tbody', {}, metric(T.delayRow, 'hours', hours), metric(T.commentsRow, 'comments', num), metric(T.roundsRow, 'rounds', num))))
  const rows = sorted(v.rows, 'prs', (r, k) => r[k])
  const body = []
  let marked = !v.split || !!S.sort.prs
  for (const r of rows) {
    if (!marked && r.merged < v.split) {
      body.push(h('tr', { className: 'split' }, h('td', { colSpan: 7 }, T.splitRow(day(v.split, true)))))
      marked = true
    }
    body.push(h('tr', { tabIndex: 0 },
      h('td', {}, h('a', { className: 'k', href: r.url, title: T.onBitbucket(r.id) }, `#${r.id}`)),
      h('td', { title: r.title }, r.title),
      h('td', { title: r.author }, r.author),
      h('td', { className: 'num' }, day(r.merged)),
      h('td', { className: 'num' }, delay(r.hours)),
      h('td', { className: 'num' }, String(r.comments)),
      h('td', { className: 'num' }, String(r.rounds))))
  }
  out.push(h('table', { className: S.busy === 'measure' ? 'dim' : '' },
    h('colgroup', {}, h('col', { style: 'width:48px' }), h('col'), h('col', { style: 'width:100px' }), h('col', { style: 'width:64px' }), h('col', { style: 'width:58px' }), h('col', { style: 'width:60px' }), h('col', { style: 'width:62px' })),
    h('thead', {}, h('tr', {}, sorter('prs', 'id', T.pr), sorter('prs', 'title', T.title), sorter('prs', 'author', T.author), sorter('prs', 'merged', T.merged, 'num'), sorter('prs', 'hours', T.delay, 'num'), sorter('prs', 'comments', T.comments, 'num'), sorter('prs', 'rounds', T.roundsCol, 'num'))),
    h('tbody', {}, body)))
  out.push(h('p', { className: 'foot-help' }, T.roundsHelp))
  return out
}

function render() {
  const y = scrollY
  const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null
  if (!S.cfg) return app.replaceChildren(h('p', { className: 'loading', role: 'status' }, spin(), T.loading))
  app.replaceChildren(h('section', { id: 'debts', 'aria-label': T.debt }, debtSection()), h('section', { id: 'rounds', 'aria-label': T.rounds }, roundSection()),
    h('p', { className: 'keys' }, T.keys.map(([k, t]) => h('span', {}, h('kbd', {}, k), ' ', t))))
  if (focused) document.querySelector(`tr[data-key="${focused}"]`)?.focus()
  scrollTo(0, y)
}

addEventListener('keydown', (e) => {
  if (e.target.matches('input') && e.key !== 'Escape') return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const rows = [...document.querySelectorAll('tbody tr[tabindex]')]
  const at = rows.indexOf(document.activeElement)
  const k = e.key.toLowerCase()
  if (e.key === '/') { e.preventDefault(); document.getElementById('filter')?.focus() }
  else if (k === 'j' || k === 'k') { e.preventDefault(); rows[Math.min(rows.length - 1, Math.max(0, at + (k === 'j' ? 1 : -1)))]?.focus() }
  else if (k === 'x' && at >= 0 && rows[at].dataset.key) toggle(rows[at].dataset.key)
  else if (e.key === 'Enter' && at >= 0) rows[at].querySelector('a')?.click()
  else if (k === 'r' && !S.busy && S.cfg?.jql && S.cfg?.accounts) list()
  else if (k === 'm' && !S.busy && S.cfg?.repo && S.cfg?.bitbucket) measure()
  else if (e.key === 'Escape') { S.picked.clear(); S.filter = ''; S.editing = false; e.target.blur?.(); render() }
})

squadron.on((m) => {
  if (!m || (m.to && m.to !== me)) return
  if (m.type === 'config') {
    const first = !S.cfg
    const had = S.cfg?.accounts
    S.cfg = m
    S.rounds = m.rounds
    if (m.split) S.mode = 'split'
    if (S.pending) { const f = S.pending; S.pending = null; return f() }
    if ((first || !had) && m.jql && m.accounts && !S.debts) return list()
  } else if (m.type === 'accounts') {
    return send('ready')
  } else if (m.type === 'debts') {
    S.busy = ''
    S.debts = m
  } else if (m.type === 'rounds') {
    S.busy = ''
    S.rounds = m
  } else if (m.type === 'inserted') {
    S.picked.clear()
    return say(T.inserted)
  } else if (m.type === 'saved') {
    S.saved = m.path
    clearTimeout(S.savedTimer)
    S.savedTimer = setTimeout(() => { S.saved = ''; render() }, 4000)
  } else if (m.type === 'error') {
    S.errorOf = m.of || S.busy || 'debts'
    if (S.busy === 'debts') S.debts = null
    S.busy = ''
    S.pending = null
    S.error = m.message
  } else return
  render()
})

squadron.language?.((l) => {
  if (l === lang || !TEXTS[l]) return
  speak(l)
  render()
  send('ready')
})

render()
send('ready')
