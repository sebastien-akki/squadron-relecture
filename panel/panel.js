const me = Math.random().toString(36).slice(2)
const lang = (navigator.language || 'en').toLowerCase()
const fr = lang.startsWith('fr')

const T = fr
  ? {
      title: 'Relecture',
      loading: 'Chargement…',
      debtsTab: 'Dette du projet',
      roundsTab: 'Allers-retours',
      jira: 'Projet Jira',
      label: 'Étiquette de la dette',
      list: 'Lister',
      reading: 'Lecture de Jira…',
      debtsHow: 'Les remarques de relecture que l’équipe a acceptées comme dette, chacune avec son ticket créé depuis la PR par l’outil relecture_dette des agents. Revoyez-les ensemble : à corriger maintenant, à garder, ou à fermer.',
      noJira: 'Pour lire et créer les tickets, ajoutez votre compte Jira dans Réglages › Extensions › Relecture.',
      emptyConfig: 'Indiquez la clé du projet Jira (par exemple RM) de ce projet.',
      open: 'Ouverts',
      closed: 'Fermés',
      month: 'Créés ce mois',
      ticket: 'Ticket',
      summary: 'Remarque',
      status: 'Statut',
      age: 'Âge',
      none: (label, jira) => `Aucun ticket avec l’étiquette ${label} dans ${jira}.`,
      repo: (r) => `Dépôt Bitbucket : ${r}`,
      noRepo: 'Le remote origin de ce projet n’est pas un dépôt Bitbucket.',
      noBitbucket: 'Pour lire les PR, ajoutez un compte Bitbucket (serveur api.bitbucket.org) dans Réglages › Extensions › Relecture.',
      prs: 'PR mergées',
      split: 'Comparer avant / après le',
      measure: 'Mesurer',
      measuring: 'Lecture de Bitbucket…',
      roundsHow: 'Un tour = des commentaires de relecteurs, ou une demande de modifications, puis de nouveaux commits poussés par l’auteur, lus dans l’activité Bitbucket de chaque PR. Délai = de l’ouverture de la PR à son merge.',
      notMeasured: 'Pas encore mesuré pour ce projet.',
      group: { all: 'Toutes', before: (d) => `Avant le ${d}`, after: (d) => `Depuis le ${d}` },
      pr: 'PR',
      delay: 'Délai ouverture → merge',
      comments: 'Commentaires',
      rounds: 'Tours',
      medMean: 'médiane · moyenne',
      author: 'Auteur',
      merged: 'Mergée le',
      detail: 'Les PR mesurées',
      hours: 'h',
      days: 'j',
      today: 'aujourd’hui',
      ago: (n) => `${n} j`,
    }
  : {
      title: 'Review',
      loading: 'Loading…',
      debtsTab: 'Project debt',
      roundsTab: 'Round trips',
      jira: 'Jira project',
      label: 'Debt label',
      list: 'List',
      reading: 'Reading Jira…',
      debtsHow: 'The review remarks the team accepted as debt, each with its ticket created from the pull request by the agents’ relecture_dette tool. Review them together: fix now, keep, or close.',
      noJira: 'To read and create the tickets, add your Jira account in Settings › Extensions › Review.',
      emptyConfig: 'Enter the Jira project key (for example RM) of this project.',
      open: 'Open',
      closed: 'Closed',
      month: 'Created this month',
      ticket: 'Ticket',
      summary: 'Remark',
      status: 'Status',
      age: 'Age',
      none: (label, jira) => `No ticket with the label ${label} in ${jira}.`,
      repo: (r) => `Bitbucket repository: ${r}`,
      noRepo: 'The origin remote of this project is not a Bitbucket repository.',
      noBitbucket: 'To read the pull requests, add a Bitbucket account (server api.bitbucket.org) in Settings › Extensions › Review.',
      prs: 'Merged pull requests',
      split: 'Compare before / after',
      measure: 'Measure',
      measuring: 'Reading Bitbucket…',
      roundsHow: 'A round = comments from reviewers, or a change request, then new commits pushed by the author, read from the Bitbucket activity of each pull request. Delay = from the opening of the pull request to its merge.',
      notMeasured: 'Not measured yet for this project.',
      group: { all: 'All', before: (d) => `Before ${d}`, after: (d) => `Since ${d}` },
      pr: 'PRs',
      delay: 'Opening → merge',
      comments: 'Comments',
      rounds: 'Rounds',
      medMean: 'median · mean',
      author: 'Author',
      merged: 'Merged on',
      detail: 'The pull requests measured',
      hours: 'h',
      days: 'd',
      today: 'today',
      ago: (n) => `${n} d`,
    }

const send = (type, extra = {}) => squadron.send({ ...extra, type, to: me, lang })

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

const number = (x) => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(x)
const delay = (hours) => (hours < 48 ? `${number(hours)} ${T.hours}` : `${number(hours / 24)} ${T.days}`)
const day = (iso) => new Date(iso.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).toLocaleDateString(lang)
const age = (iso) => {
  const n = Math.floor((Date.now() - Date.parse(iso.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))) / 864e5)
  return n < 1 ? T.today : T.ago(n)
}
const month = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const state = { cfg: null, busy: '', tab: 'debts' }

const values = () => ({ jira: jira.value, label: label.value, prs: Number(prs.value) || 30, split: split.value })
const save = () => send('save', values())
const jira = h('input', { id: 'jira', placeholder: 'RM', autocapitalize: 'characters', onchange: save, oninput: () => sync() })
const label = h('input', { id: 'label', placeholder: 'dette-technique', onchange: save })
const prs = h('input', { id: 'prs', type: 'number', min: 1, max: 100, onchange: save })
const split = h('input', { id: 'split', type: 'date', onchange: save })
const listButton = h('button', { className: 'primary', onclick: () => list() }, T.list)
const measureButton = h('button', { className: 'primary', onclick: () => measure() }, T.measure)
const status = h('span', { className: 'status muted', role: 'status' }, T.loading)
const error = h('p', { className: 'error', role: 'alert' })

const debtsNote = h('p', { className: 'hint' })
const debtsQuery = h('div')
const debtsBody = h('div', { className: 'debts' })
const roundsRepo = h('p', { className: 'hint' })
const roundsNote = h('p', { className: 'hint' })
const roundsBody = h('div', { className: 'rounds' })

const tab = (id, text) => h('button', { role: 'tab', id: `tab-${id}`, 'aria-controls': id, onclick: () => show(id) }, text)
const tabs = [tab('debts', T.debtsTab), tab('rounds', T.roundsTab)]
const debts = h('section', { id: 'debts', role: 'tabpanel', 'aria-labelledby': 'tab-debts' },
  h('div', { className: 'bar' }, h('label', {}, T.jira, jira), h('label', {}, T.label, label), listButton),
  debtsQuery, debtsNote, debtsBody, h('p', { className: 'hint muted' }, T.debtsHow))
const rounds = h('section', { id: 'rounds', role: 'tabpanel', 'aria-labelledby': 'tab-rounds' },
  roundsRepo,
  h('div', { className: 'bar' }, h('label', {}, T.prs, prs), h('label', {}, T.split, split), measureButton),
  roundsNote, h('p', { className: 'hint muted' }, T.roundsHow), roundsBody)

document.getElementById('app').append(h('header', { className: 'bar' }, h('strong', {}, T.title), h('nav', { role: 'tablist' }, tabs), status), error, debts, rounds)

function show(id) {
  state.tab = id
  for (const t of tabs) t.setAttribute('aria-selected', String(t.id === `tab-${id}`))
  debts.hidden = id !== 'debts'
  rounds.hidden = id !== 'rounds'
}

function sync() {
  const c = state.cfg
  listButton.disabled = !c || !!state.busy || !jira.value.trim() || !c.accounts
  measureButton.disabled = !c || !!state.busy || !c.repo || !c.bitbucket
  status.textContent = state.busy === 'debts' ? T.reading : state.busy === 'measure' ? T.measuring : c ? '' : T.loading
}

function list() {
  state.busy = 'debts'
  error.textContent = ''
  sync()
  send('debts', { month: month() })
}

function measure() {
  state.busy = 'measure'
  error.textContent = ''
  sync()
  send('measure', values())
}

const link = (url, text, className) => h('a', { href: url, target: '_blank', rel: 'noopener', className }, text)
const pair = (s, f) => (s ? `${f(s.median)} · ${f(s.mean)}` : '–')

function showDebts(d) {
  const c = state.cfg
  if (!d.rows.length) {
    debtsBody.replaceChildren(h('p', { className: 'hint muted' }, T.none(c.label, c.jira)))
    return
  }
  const stat = (name, n) => h('div', {}, h('dt', {}, name), h('dd', {}, String(n)))
  debtsBody.replaceChildren(
    h('dl', { className: 'stats' }, stat(T.open, d.open), stat(T.closed, d.closed), stat(T.month, d.month)),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, T.ticket), h('th', {}, T.summary), h('th', {}, T.status), h('th', { className: 'num' }, T.age))),
      h('tbody', {}, d.rows.map((r) => h('tr', { className: r.done ? 'done' : '' },
        h('td', {}, link(r.url, r.key, 'key')),
        h('td', {}, r.summary || ''),
        h('td', {}, h('span', { className: r.done ? 'tag ok' : 'tag' }, r.status || '')),
        h('td', { className: 'num', title: day(r.created) }, age(r.created)))))))
}

function showRounds(v) {
  if (!v) {
    roundsBody.replaceChildren(h('p', { className: 'hint muted' }, T.notMeasured))
    return
  }
  const when = v.split ? day(v.split) : ''
  const name = (g) => (g === 'all' ? T.group.all : T.group[g](when))
  const head = (text) => h('th', { className: 'num' }, text, h('span', { className: 'sub' }, T.medMean))
  roundsBody.replaceChildren(
    h('table', { className: 'summary' },
      h('thead', {}, h('tr', {}, h('th', {}), h('th', { className: 'num' }, T.pr), head(T.delay), head(T.comments), head(T.rounds))),
      h('tbody', {}, v.groups.map((g) => h('tr', {},
        h('td', {}, name(g.name)),
        h('td', { className: 'num' }, String(g.count)),
        h('td', { className: 'num' }, pair(g.hours, delay)),
        h('td', { className: 'num' }, pair(g.comments, number)),
        h('td', { className: 'num' }, pair(g.rounds, number)))))),
    h('h2', {}, T.detail),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, T.pr), h('th', {}, T.author), h('th', { className: 'num' }, T.merged), h('th', { className: 'num' }, T.delay), h('th', { className: 'num' }, T.comments), h('th', { className: 'num' }, T.rounds))),
      h('tbody', {}, v.rows.map((r) => h('tr', {},
        h('td', {}, link(r.url, `#${r.id}`, 'key'), ' ', r.title || ''),
        h('td', {}, r.author || ''),
        h('td', { className: 'num' }, day(r.merged)),
        h('td', { className: 'num' }, delay(r.hours)),
        h('td', { className: 'num' }, String(r.comments)),
        h('td', { className: 'num' }, String(r.rounds)))))))
}

function showConfig(c) {
  const first = !state.cfg
  state.cfg = c
  if (first) {
    jira.value = c.jira
    label.value = c.label
    prs.value = c.prs
    split.value = c.split
  }
  debtsQuery.replaceChildren(c.jql ? h('pre', {}, c.jql) : h('p', { className: 'hint muted' }, T.emptyConfig))
  debtsNote.textContent = c.accounts ? '' : T.noJira
  roundsRepo.textContent = c.repo ? T.repo(c.repo) : T.noRepo
  roundsNote.textContent = c.bitbucket ? '' : T.noBitbucket
  showRounds(c.rounds)
  sync()
  if (first && c.jql && c.accounts) list()
}

squadron.on((msg) => {
  if (!msg || msg.to !== me) return
  if (msg.type === 'config') {
    error.textContent = ''
    showConfig(msg)
  } else if (msg.type === 'debts') {
    state.busy = ''
    showDebts(msg)
    sync()
  } else if (msg.type === 'rounds') {
    state.busy = ''
    showRounds(msg)
    sync()
  } else if (msg.type === 'error') {
    state.busy = ''
    error.textContent = msg.message
    if (!state.cfg) showConfig({ jira: '', label: 'dette-technique', prs: 30, split: '', jql: '', accounts: 1, bitbucket: true, repo: null, rounds: null })
    sync()
  }
})

show('debts')
send('ready')
