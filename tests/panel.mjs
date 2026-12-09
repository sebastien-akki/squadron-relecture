import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const root = fileURLToPath(new URL('..', import.meta.url))
const shots = process.env.SHOTS

function fake(first) {
  const row = (id, title, author, opened, merged, hours, comments, rounds) => ({ id, title, author, opened, merged, hours, comments, rounds, url: `https://bitbucket.org/acme/boutique/pull-requests/${id}` })
  const rows = [
    row(58, 'Filtre par marque dans le catalogue', 'Alex Martin', '2026-11-24T09:00:00+00:00', '2026-11-25T15:00:00+00:00', 30, 2, 0),
    row(55, 'Export CSV des commandes', 'Léa Roux', '2026-11-17T09:00:00+00:00', '2026-11-18T09:00:00+00:00', 24, 4, 1),
    row(51, 'Remise sur le panier', 'Alex Martin', '2026-11-03T09:00:00+00:00', '2026-11-10T09:00:00+00:00', 168, 9, 3),
    row(47, 'Recherche plein texte', 'Léa Roux', '2026-11-02T09:00:00+00:00', '2026-11-06T09:00:00+00:00', 96, 6, 2),
  ]
  const s = (median, mean) => ({ median, mean })
  const all = [{ name: 'all', count: 4, hours: s(63, 79.5), comments: s(5, 5.25), rounds: s(1.5, 1.5) }]
  const split = [
    { name: 'before', count: 2, hours: s(132, 132), comments: s(7.5, 7.5), rounds: s(2.5, 2.5) },
    { name: 'after', count: 2, hours: s(27, 27), comments: s(3, 3), rounds: s(0.5, 0.5) },
  ]
  const st = { jira: first ? '' : 'DEMO', split: '', accounts: first ? 0 : 1, bitbucket: !first, measured: !first }
  const rounds = () => ({ type: 'rounds', repo: 'acme/boutique', split: st.split, groups: st.split ? split : all, rows })
  const config = () => ({ type: 'config', jira: st.jira, label: 'dette-technique', prs: 30, split: st.split, jql: st.jira ? `project = ${st.jira} AND labels = "dette-technique" ORDER BY created DESC` : '', accounts: st.accounts, bitbucket: st.bitbucket, repo: 'acme/boutique', rounds: st.measured ? rounds() : null })
  const debt = (key, summary, status, done, created) => ({ key, summary, status, done, created, url: `https://exemple.atlassian.net/browse/${key}` })
  const answers = {
    ready: () => config(),
    save: (m) => ((st.jira = m.jira), (st.split = m.split), config()),
    measure: (m) => ((st.split = m.split), (st.measured = true), rounds()),
    debts: () => ({ type: 'debts', open: 2, closed: 1, month: 1, rows: [
      debt('DEMO-14', 'Dette PR #51 : le total du panier est recalculé à chaque ligne', 'À faire', false, '2026-11-20T10:00:00.000+0100'),
      debt('DEMO-16', 'Dette PR #58 : pas d’index sur la colonne marque', 'En cours', false, '2026-12-01T09:00:00.000+0100'),
      debt('DEMO-9', 'Dette PR #47 : requête de recherche sans pagination', 'Terminé', true, '2026-10-30T10:00:00.000+0100'),
    ] }),
    prompt: () => ({ type: 'inserted' }),
    export: () => ({ type: 'exporting' }),
    account: () => ({ type: 'account-form' }),
  }
  const listeners = []
  window.sent = []
  window.post = (m) => listeners.forEach((l) => l(m))
  window.squadron = {
    on: (l) => listeners.push(l),
    language: (f) => (window.setLanguage = f),
    send: (m) => {
      window.sent.push(m)
      const reply = answers[m.type]
      if (reply) setTimeout(() => window.post({ ...reply(m), to: m.to }), 20)
    },
  }
}

const browser = await chromium.launch()
const errors = []

async function open(locale, first = false) {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 900 }, locale, timezoneId: 'Europe/Paris' })
  await ctx.route('http://panel.test/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const file = path === '/_squadron/kit.css' ? `${root}tests/kit.css` : `${root}panel${path}`
    route.fulfill({ body: readFileSync(file), contentType: file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html' })
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install({ time: new Date('2026-12-01T10:00:00+01:00') })
  await page.addInitScript(fake, first)
  await page.goto('http://panel.test/index.html')
  return page
}

const shot = async (page, name) => {
  if (!shots) return
  mkdirSync(shots, { recursive: true })
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}
const sent = (page, type) => page.evaluate((t) => window.sent.filter((m) => m.type === t), type)

try {
  const page = await open('fr-FR')
  const debts = page.locator('#debts')
  await debts.locator('tbody tr').first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'fr')
  assert.equal((await debts.locator('.facts').textContent()).replace(/\s+/g, ' '), '2 ouverts · 1 fermé · 1 nouveau ce mois-ci')
  assert.equal(await debts.locator('.src').textContent(), 'DEMO · dette-technique')
  assert.equal(await debts.locator('tbody tr').count(), 2, 'open tickets first')
  assert.deepEqual(await debts.locator('tbody tr').first().locator('td').allTextContents(), ['', 'DEMO-14', 'le total du panier est recalculé à chaque ligne', '#51', 'À faire', '11 j'])
  assert.equal(await debts.locator('a.k').first().getAttribute('href'), 'https://exemple.atlassian.net/browse/DEMO-14')
  assert.equal(await debts.locator('td.pr a').first().getAttribute('href'), 'https://bitbucket.org/acme/boutique/pull-requests/51')
  await page.getByRole('button', { name: 'Tous 3' }).click()
  assert.equal(await debts.locator('tbody tr.done').count(), 1)
  await page.getByRole('button', { name: 'Âge' }).click()
  assert.deepEqual(await debts.locator('tbody tr td:nth-child(2)').allTextContents(), ['DEMO-16', 'DEMO-14', 'DEMO-9'])

  await page.getByRole('checkbox', { name: 'Sélectionner DEMO-14' }).check()
  await page.getByRole('button', { name: 'Demander à l’agent de corriger' }).click()
  await page.getByText('Ajouté à votre message à l’agent').waitFor()
  assert.deepEqual((await sent(page, 'prompt'))[0].keys, ['DEMO-14'])

  await page.getByRole('button', { name: 'Modifier le projet Jira et l’étiquette' }).click()
  assert.equal(await page.locator('#jira').inputValue(), 'DEMO')
  assert.match(await page.locator('.options code').textContent(), /labels = "dette-technique"/)
  await page.getByRole('button', { name: 'Annuler' }).click()
  await shot(page, 'dette')

  const rounds = page.locator('#rounds')
  assert.match(await rounds.locator('.facts').textContent(), /acme\/boutique · 4 PR mergées/)
  assert.deepEqual(await rounds.locator('.summary .big').allTextContents(), ['2,6 j', '5', '1,5'])
  assert.equal(await rounds.locator('.summary .mean').first().textContent(), 'moyenne 3,3 j')
  assert.equal(await rounds.locator('table:not(.summary) tbody tr').count(), 4)

  await page.getByRole('button', { name: 'Avant / après' }).click()
  await page.getByLabel('Date de comparaison').waitFor()
  await page.getByLabel('Date de comparaison').fill('2026-11-15')
  await page.getByLabel('Date de comparaison').dispatchEvent('change')
  await rounds.getByText('Avant le 15 nov.').waitFor()
  assert.deepEqual(await rounds.locator('.summary th').allTextContents(), ['Médiane', 'Avant le 15 nov.2 PR', 'Depuis le 15 nov.2 PR', 'Évolution'])
  assert.equal(await rounds.locator('.summary tbody tr').nth(2).locator('td').last().textContent(), '−80 %')
  assert.match(await rounds.locator('tr.split').textContent(), /Date de comparaison · 15 nov\. 2026/)

  await page.getByRole('button', { name: 'Mesurer à nouveau' }).click()
  await page.waitForFunction(() => window.sent.some((m) => m.type === 'measure'))
  const measure = (await sent(page, 'measure'))[0]
  assert.deepEqual([measure.jira, measure.label, measure.prs, measure.split], ['DEMO', 'dette-technique', 30, '2026-11-15'])
  await page.waitForFunction(() => !document.querySelector('#rounds .head button.primary').disabled)
  await page.getByRole('button', { name: 'CSV' }).click()
  assert.equal((await sent(page, 'export')).length, 1)
  await page.evaluate(() => window.post({ type: 'saved', path: '~/Téléchargements/round-trips-boutique.csv' }))
  await page.getByText('Enregistré dans ~/Téléchargements/round-trips-boutique.csv').waitFor()
  await shot(page, 'allers-retours')

  const readies = (await sent(page, 'ready')).length
  await page.evaluate(() => window.post({ type: 'accounts' }))
  await page.waitForFunction((n) => window.sent.filter((m) => m.type === 'ready').length > n, readies)
  await page.evaluate(() => window.setLanguage('en'))
  await page.getByRole('heading', { name: 'Debt' }).waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
  assert.equal((await sent(page, 'ready')).at(-1).lang, 'en', 'the WebAssembly gets Squadron’s language')

  const en = await open('en-US', true)
  await en.getByRole('heading', { name: 'Where is this project’s debt?' }).waitFor()
  assert.equal(await en.getByRole('button', { name: 'List the debt' }).isDisabled(), true)
  await en.getByRole('button', { name: 'Add a Jira account' }).click()
  await en.getByRole('button', { name: 'Add a Bitbucket account' }).click()
  assert.deepEqual((await sent(en, 'account')).map((m) => m.kind), ['jira', 'bitbucket'])
  assert.equal(await en.getByRole('button', { name: /^Measure/ }).isDisabled(), true)
  await shot(en, 'first-run')

  assert.deepEqual(errors, [])
  console.log('panel: ok')
} finally {
  await browser.close()
}
