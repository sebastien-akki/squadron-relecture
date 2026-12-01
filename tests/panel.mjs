import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const { chromium } = createRequire(import.meta.url)('playwright-core')
const root = fileURLToPath(new URL('..', import.meta.url))
const shots = process.env.SHOTS

function fake() {
  const row = (id, title, author, opened, merged, hours, comments, rounds) => ({ id, title, author, opened, merged, hours, comments, rounds, url: `https://bitbucket.org/acme/boutique/pull-requests/${id}` })
  const rows = [
    row(58, 'Filtre par marque dans le catalogue', 'Alex Martin', '2026-11-24T09:00:00+00:00', '2026-11-25T15:00:00+00:00', 30, 2, 0),
    row(55, 'Export CSV des commandes', 'Léa Roux', '2026-11-17T09:00:00+00:00', '2026-11-18T09:00:00+00:00', 24, 4, 1),
    row(51, 'Remise sur le panier', 'Alex Martin', '2026-11-03T09:00:00+00:00', '2026-11-10T09:00:00+00:00', 168, 9, 3),
    row(47, 'Recherche plein texte', 'Léa Roux', '2026-11-02T09:00:00+00:00', '2026-11-06T09:00:00+00:00', 96, 6, 2),
  ]
  const s = (median, mean) => ({ median, mean })
  const groups = {
    '': [{ name: 'all', count: 4, hours: s(63, 79.5), comments: s(5, 5.25), rounds: s(1.5, 1.5) }],
    '2026-11-15': [
      { name: 'before', count: 2, hours: s(132, 132), comments: s(7.5, 7.5), rounds: s(2.5, 2.5) },
      { name: 'after', count: 2, hours: s(27, 27), comments: s(3, 3), rounds: s(0.5, 0.5) },
    ],
  }
  const rounds = (split) => ({ type: 'rounds', repo: 'acme/boutique', split, groups: groups[split], rows })
  const config = (split) => ({ type: 'config', jira: 'DEMO', label: 'dette-technique', prs: 30, split, jql: 'project = DEMO AND labels = "dette-technique" ORDER BY created DESC', accounts: 1, bitbucket: true, repo: 'acme/boutique', rounds: rounds(split) })
  const debt = (key, summary, status, done, created) => ({ key, summary, status, done, created, url: `https://exemple.atlassian.net/browse/${key}` })
  const answers = {
    ready: () => config(''),
    save: (m) => config(m.split),
    measure: (m) => rounds(m.split),
    debts: () => ({ type: 'debts', open: 2, closed: 1, month: 1, rows: [
      debt('DEMO-14', 'Dette PR #51 : le total du panier est recalculé à chaque ligne', 'À faire', false, '2026-11-20T10:00:00.000+0100'),
      debt('DEMO-16', 'Dette PR #58 : pas d’index sur la colonne marque', 'En cours', false, '2026-12-01T09:00:00.000+0100'),
      debt('DEMO-9', 'Dette PR #47 : requête de recherche sans pagination', 'Terminé', true, '2026-10-30T10:00:00.000+0100'),
    ] }),
  }
  const listeners = []
  window.sent = []
  window.squadron = {
    on: (l) => listeners.push(l),
    send: (m) => {
      window.sent.push(m)
      const reply = answers[m.type]
      if (reply) setTimeout(() => listeners.forEach((l) => l({ ...reply(m), to: m.to })), 20)
    },
  }
}

const browser = await chromium.launch()
const errors = []

async function open(locale) {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 900 }, locale, timezoneId: 'Europe/Paris' })
  await ctx.route('http://panel.test/**', (route) => {
    const path = new URL(route.request().url()).pathname
    const file = path === '/_squadron/kit.css' ? `${root}tests/kit.css` : `${root}panel${path}`
    route.fulfill({ body: readFileSync(file), contentType: file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html' })
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install({ time: new Date('2026-12-01T10:00:00+01:00') })
  await page.addInitScript(fake)
  await page.goto('http://panel.test/index.html')
  return page
}

const shot = async (page, name) => {
  if (!shots) return
  mkdirSync(shots, { recursive: true })
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

try {
  const page = await open('fr-FR')
  const debts = page.locator('#debts')
  await debts.locator('tbody tr').first().waitFor()
  assert.equal(await page.locator('#jira').inputValue(), 'DEMO')
  assert.match(await debts.locator('pre').textContent(), /labels = "dette-technique"/)
  assert.equal(await debts.locator('tbody tr').count(), 3)
  assert.deepEqual(await debts.locator('.stats dd').allTextContents(), ['2', '1', '1'])
  assert.deepEqual(await debts.locator('tbody tr').first().locator('td').allTextContents(), ['DEMO-14', 'Dette PR #51 : le total du panier est recalculé à chaque ligne', 'À faire', '11 j'])
  assert.equal(await debts.locator('tbody tr.done').count(), 1)
  assert.equal(await debts.locator('a.key').first().getAttribute('href'), 'https://exemple.atlassian.net/browse/DEMO-14')
  assert.equal(await page.locator('#rounds').isVisible(), false)
  await shot(page, 'dette')

  await page.getByRole('tab', { name: 'Allers-retours' }).click()
  const rounds = page.locator('#rounds')
  assert.equal(await debts.isVisible(), false)
  assert.match(await rounds.textContent(), /Dépôt Bitbucket : acme\/boutique/)
  assert.match(await rounds.textContent(), /Un tour = des commentaires de relecteurs/)
  assert.deepEqual(await rounds.locator('.summary tbody tr').first().locator('td').allTextContents(), ['Toutes', '4', '2,6 j · 3,3 j', '5 · 5,3', '1,5 · 1,5'])
  assert.equal(await rounds.locator('table:not(.summary) tbody tr').count(), 4)

  await page.locator('#split').fill('2026-11-15')
  await page.locator('#split').dispatchEvent('change')
  await rounds.locator('.summary tbody tr').nth(1).waitFor()
  assert.deepEqual(await rounds.locator('.summary tbody td:first-child').allTextContents(), ['Avant le 15/11/2026', 'Depuis le 15/11/2026'])
  assert.deepEqual(await rounds.locator('.summary tbody tr').nth(1).locator('td').allTextContents(), ['Depuis le 15/11/2026', '2', '27 h · 27 h', '3 · 3', '0,5 · 0,5'])

  await page.getByRole('button', { name: 'Mesurer' }).click()
  await page.waitForFunction(() => window.sent.some((m) => m.type === 'measure'))
  const measure = await page.evaluate(() => window.sent.find((m) => m.type === 'measure'))
  assert.deepEqual([measure.jira, measure.label, measure.prs, measure.split], ['DEMO', 'dette-technique', 30, '2026-11-15'])
  await page.waitForFunction(() => !document.querySelector('#rounds button.primary').disabled)
  await shot(page, 'allers-retours')

  const en = await open('en-US')
  await en.locator('#debts tbody tr').first().waitFor()
  assert.equal(await en.getByRole('tab', { selected: true }).textContent(), 'Project debt')
  assert.deepEqual(errors, [])
  console.log('panel: ok')
} finally {
  await browser.close()
}
