import { atom, read, update } from 'claude-code'
import type { Register, ThemeSetArgs } from 'claude-code'

import type { Scheme } from '../types'
import { makeColors } from './make-colors.js'

// Colors live in ~/.claude/coat.json (written by the picker app and the
// /coat command). The light/dark choice lives in ~/.claude/coat-mode
// so every Claude Code chat follows the toggle. The mod repaints when either changes.
let FILE = ''
let MODE_FILE = ''
const HEX = /^#[0-9a-f]{6}$/i
const SCHEMES: readonly Scheme[] = ['auto', 'light', 'dark']

type Pair = { bg: string; text: string }
type Colors = { light: Pair; dark: Pair }
// Other settings, saved beside the colors. The light/dark switch is off unless turned on.
type Settings = { modeToggle: boolean }

const DEFAULTS: Colors = {
  light: { bg: '#f5deb3', text: '#2b2114' },
  dark: { bg: '#211a10', text: '#f5e6c8' },
}

const scheme = atom({ plugin: 'coat', key: 'scheme' } as const, 'auto' as Scheme)
const showToggle = atom({ plugin: 'coat', key: 'showToggle' } as const, false)

const toRgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb: number[]) =>
  '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
// t of the way from a toward b
const mix = (a: string, b: string, t: number) => {
  const x = toRgb(a)
  const y = toRgb(b)
  return toHex(x.map((v, i) => v + ((y[i] ?? v) - v) * t))
}

const anchorsFor = (mode: 'light' | 'dark', { bg, text }: Pair) => {
  const up = mode === 'light' ? '#ffffff' : text
  const [s1, s2, s3] = mode === 'light' ? [0.25, 0.5, 0.5] : [0.04, 0.08, 0.12]
  return {
    'surface-0': bg,
    'surface-1': mix(bg, up, s1),
    'surface-2': mix(bg, up, s2),
    ...(mode === 'dark' ? { 'surface-3': mix(bg, up, s3) } : {}),
    'text-primary': text,
    'text-secondary': mix(text, bg, 0.22),
    'text-muted': mix(text, bg, 0.34),
  }
}

const lookFor = (colors: Colors, mode: Scheme = 'auto') => {
  const { theme, problems } = makeColors({
    label: 'Claude Coat',
    roles: { accent: '#8a5a1f', danger: '#b0392b', success: '#4f7a2e', warning: '#b07410', pro: '#6e4f8f' },
    light: { gray: { anchors: anchorsFor('light', colors.light) } },
    dark: { gray: { anchors: anchorsFor('dark', colors.dark) } },
  })
  const blocker = problems.find(line => line.startsWith("Desktop won't paint"))
  const look: ThemeSetArgs = mode === 'auto' ? { colors: theme } : { colors: theme, overrideColorScheme: mode }
  return { look, blocker }
}

const parse = (raw: string): { colors?: Colors; settings: Settings } => {
  try {
    const v = JSON.parse(raw)
    const ok = (p: unknown): p is Pair =>
      typeof p === 'object' && p !== null && HEX.test((p as Pair).bg) && HEX.test((p as Pair).text)
    return {
      colors: ok(v.light) && ok(v.dark) ? { light: v.light, dark: v.dark } : undefined,
      settings: { modeToggle: v.settings?.modeToggle === true },
    }
  } catch {
    return { settings: { modeToggle: false } }
  }
}

const parseScheme = (raw: string | undefined): Scheme => {
  const word = (raw ?? '').trim()
  return (SCHEMES as readonly string[]).includes(word) ? (word as Scheme) : 'auto'
}

export const register: Register = on => {
  let lastStamp = ''
  let colors: Colors = DEFAULTS
  let settings: Settings = { modeToggle: false }

  on('session.start', async ($, e, next) => {
    // Leave the status line stock: clear anything an earlier version put there.
    $.ui.status(undefined)
    const home = (await $.env.get('HOME')) ?? ''
    FILE = `${home}/.claude/coat.json`
    MODE_FILE = `${home}/.claude/coat-mode`
    // Carry over colors and the light/dark choice saved before the rename.
    for (const [from, to] of [
      [`${home}/.claude/wheat-theme.json`, FILE],
      [`${home}/.claude/wheat-theme-mode`, MODE_FILE],
    ] as const) {
      const isNew = (await $.fs.stat(to).catch(() => undefined)) === undefined
      const old = isNew ? await $.fs.read(from).catch(() => undefined) : undefined
      if (old !== undefined) await $.fs.write(to, old)
    }
    await $.command.register({
      name: 'coat',
      description: 'Set theme colors: light <bg> <text> dark <bg> <text>, or reset',
    })

    const apply = async () => {
      try {
        // With the switch hidden, the theme follows the Mac, whatever it was left on.
        const current = settings.modeToggle ? await read($, scheme) : 'auto'
        const { look, blocker } = lookFor(colors, current)
        if (blocker !== undefined) {
          $.ui.toast(`Claude Coat not applied: ${blocker}`)
          return
        }
        await $.theme.set(look)
      } catch (error) {
        $.ui.toast(`Claude Coat not applied: ${String(error)}`)
      }
    }

    const check = async () => {
      const [colorStat, modeStat] = await Promise.all([
        $.fs.stat(FILE).catch(() => undefined),
        $.fs.stat(MODE_FILE).catch(() => undefined),
      ])
      const stamp = `${colorStat?.mtimeMs ?? 0}:${modeStat?.mtimeMs ?? 0}`
      if (stamp === lastStamp) return
      lastStamp = stamp
      const raw = colorStat === undefined ? undefined : await $.fs.read(FILE).catch(() => undefined)
      const saved = raw === undefined ? { settings: { modeToggle: false } } : parse(raw)
      colors = saved.colors ?? DEFAULTS
      settings = saved.settings
      await update($, showToggle, () => settings.modeToggle)
      const rawMode = modeStat === undefined ? undefined : await $.fs.read(MODE_FILE).catch(() => undefined)
      await update($, scheme, () => parseScheme(rawMode))
      await apply()
    }

    await check()
    $.clock.every(1500, () => void check())

    return next(e)
  })

  // The toggle: a small glyph in the gutter beside the message box (desktop app).
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.maxColumns < 6 || !(await read($, showToggle))) {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const current = await read($, scheme)
    return (
      <Box>
        <Client key="scheme" module="./mode-toggle.tsx" props={{ scheme: current }} />
      </Box>
    )
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'scheme') {
      return next(e)
    }
    const current = await read($, scheme)
    const nextScheme = SCHEMES[(SCHEMES.indexOf(current) + 1) % SCHEMES.length] ?? 'auto'
    // Writing the file is what tells every other Claude Code chat to follow.
    await $.fs.write(MODE_FILE, nextScheme)
    await update($, scheme, () => nextScheme)
    try {
      const { look, blocker } = lookFor(colors, nextScheme)
      if (blocker === undefined) await $.theme.set(look)
    } catch {
      // The poller tries again within a couple of seconds.
    }
    return { props: { scheme: nextScheme } }
  })

  on('command.run', { command: 'coat' }, async ($, e) => {
    const args = String(e.args ?? '').trim()
    // Keep the other settings when the command saves colors.
    const keep = (extra?: Partial<Settings>) => ({ settings: { ...settings, ...extra } })
    const toggleArg = /\btoggle\s+(on|off)\b/i.exec(args)?.[1]?.toLowerCase()
    const toggle = toggleArg === undefined ? undefined : { modeToggle: toggleArg === 'on' }
    if (args === 'reset') {
      await $.fs.write(FILE, JSON.stringify({ ...DEFAULTS, ...keep() }, null, 2))
      return { text: 'Claude Coat reset to Wheat.' }
    }
    const m = args.match(/light\s+(#[0-9a-f]{6})\s+(#[0-9a-f]{6})\s+dark\s+(#[0-9a-f]{6})\s+(#[0-9a-f]{6})/i)
    if (m === null && toggle !== undefined) {
      await $.fs.write(FILE, JSON.stringify({ ...colors, ...keep(toggle) }, null, 2))
      return { text: `Light/dark switch turned ${toggleArg}.` }
    }
    if (m === null) {
      return { text: 'Usage: /coat light #bg #text dark #bg #text [toggle on|off]   (or: /coat reset, /coat toggle on|off)' }
    }
    const [, lb = '', lt = '', db = '', dt = ''] = m
    const next: Colors = { light: { bg: lb, text: lt }, dark: { bg: db, text: dt } }
    const { blocker } = lookFor(next)
    if (blocker !== undefined) {
      return { text: `Not applied, the app would refuse it: ${blocker}` }
    }
    await $.fs.write(FILE, JSON.stringify({ ...next, ...keep(toggle) }, null, 2))
    return { text: 'Claude Coat colors applied.' }
  })
}
