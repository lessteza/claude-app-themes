import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

const BESIDE = {
  plugin: 'coat',
  component: 'BesidePrompt',
  requestId: 'beside',
  props: { maxColumns: 20, floatRows: 0, floatColumns: 0, isWorking: false, view: {} },
} as const

type Writes = { path: string; text: string }[]
type Sets = { overrideColorScheme?: string }[]

// Stands in for the engine and the disk: HOME, no saved files yet, and a theme
// that always draws. Returns what the mod wrote and which themes it set.
const engine = (on: Parameters<TestBody>[1], isOn = true, onlyOld = false) => {
  const writes: Writes = []
  const sets: Sets = []
  on('env.get', () => ({ value: '/home/test' }))
  on('ui.status', () => ({ value: undefined }))
  // Saved files exist but hold nothing usable, so the mod starts from Wheat and auto.
  // With onlyOld, just the files from before the rename (Wheat Theme) exist.
  on('fs.stat', (_, e) => {
    if (onlyOld && !e.path.includes('/wheat-theme')) throw new Error('ENOENT')
    return { value: { kind: 'file', size: 0, mtimeMs: 1, isLink: false } }
  })
  on('fs.read', (_, e) => {
    if (onlyOld) return { value: e.path.endsWith('wheat-theme-mode') ? 'dark' : '{"settings":{"modeToggle":true}}' }
    return { value: e.path.endsWith('.json') ? JSON.stringify({ settings: { modeToggle: isOn } }) : '' }
  })
  on('fs.write', (_, e) => {
    writes.push({ path: e.path, text: e.text })
    return { value: undefined }
  })
  on('theme.set', (_, e) => {
    sets.push({ overrideColorScheme: e.overrideColorScheme })
    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  on('command.register', () => ({ value: { command: 'coat' } }))
  on('clock.every', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { writes, sets }
}

test('the toggle cycles auto, light, dark and back, and every chat follows', async ($, on) => {
  const { writes, sets } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', in: 'scheme' }))?.text).toBe('🌗')

  for (const [glyph, scheme] of [['🌞', 'light'], ['🌙', 'dark'], ['🌗', 'auto']] as const) {
    await ui.pointer({ type: 'down', x: 0, y: 0, button: 'left' })
    expect((await ui.find({ type: 'Text', in: 'scheme' }))?.text).toBe(glyph)
    expect(writes.at(-1)).toEqual({ path: '/home/test/.claude/coat-mode', text: scheme })
    expect(sets.at(-1)?.overrideColorScheme).toBe(scheme === 'auto' ? undefined : scheme)
  }
  await ui.unmount()
})

test('the toggle stays off the terminal, which draws no theme', async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({ ...BESIDE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

test('the toggle stays hidden until it is turned on in the picker', async ($, on) => {
  engine(on, false)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

test('colors and the light/dark choice saved as Wheat Theme carry over', async ($, on) => {
  const { writes } = engine(on, true, true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(writes).toContainEqual({ path: '/home/test/.claude/coat.json', text: '{"settings":{"modeToggle":true}}' })
  expect(writes).toContainEqual({ path: '/home/test/.claude/coat-mode', text: 'dark' })
})
