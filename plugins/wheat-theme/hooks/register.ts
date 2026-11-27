import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Colors live in ~/.claude/wheat-theme.json; the picker app and the
// /wheat-theme command write it, and the mod repaints whenever it changes.
let FILE = ''
const HEX = /^#[0-9a-f]{6}$/i

type Pair = { bg: string; text: string }
type Colors = { light: Pair; dark: Pair }

const DEFAULTS: Colors = {
  light: { bg: '#f5deb3', text: '#2b2114' },
  dark: { bg: '#211a10', text: '#f5e6c8' },
}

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

const lookFor = (colors: Colors) => {
  const { theme, problems } = makeColors({
    label: 'Wheat',
    roles: { accent: '#8a5a1f', danger: '#b0392b', success: '#4f7a2e', warning: '#b07410', pro: '#6e4f8f' },
    light: { gray: { anchors: anchorsFor('light', colors.light) } },
    dark: { gray: { anchors: anchorsFor('dark', colors.dark) } },
  })
  const blocker = problems.find(line => line.startsWith("Desktop won't paint"))
  const look: ThemeSetArgs = { colors: theme }
  return { look, blocker }
}

const parse = (raw: string): Colors | undefined => {
  try {
    const v = JSON.parse(raw)
    const ok = (p: unknown): p is Pair =>
      typeof p === 'object' && p !== null && HEX.test((p as Pair).bg) && HEX.test((p as Pair).text)
    return ok(v.light) && ok(v.dark) ? { light: v.light, dark: v.dark } : undefined
  } catch {
    return undefined
  }
}

export const register: Register = on => {
  let lastMtime = -1

  on('session.start', async ($, e, next) => {
    // Leave the status line stock: clear anything an earlier version put there.
    $.ui.status(undefined)
    FILE = `${(await $.env.get('HOME')) ?? ''}/.claude/wheat-theme.json`
    await $.command.register({
      name: 'wheat-theme',
      description: 'Set theme colors: light <bg> <text> dark <bg> <text>, or reset',
    })

    const apply = async (colors: Colors) => {
      try {
        const { look, blocker } = lookFor(colors)
        if (blocker !== undefined) {
          $.ui.toast(`Wheat theme not applied: ${blocker}`)
          return
        }
        await $.theme.set(look)
      } catch (error) {
        $.ui.toast(`Wheat theme not applied: ${String(error)}`)
      }
    }

    const check = async () => {
      const stat = await $.fs.stat(FILE).catch(() => undefined)
      const mtime = stat?.mtimeMs ?? 0
      if (mtime === lastMtime) return
      lastMtime = mtime
      const raw = stat === undefined ? undefined : await $.fs.read(FILE).catch(() => undefined)
      await apply((raw !== undefined && parse(raw)) || DEFAULTS)
    }

    await check()
    $.clock.every(1500, () => void check())

    return next(e)
  })

  on('command.run', { command: 'wheat-theme' }, async ($, e) => {
    const args = String(e.args ?? '').trim()
    if (args === 'reset') {
      await $.fs.write(FILE, JSON.stringify(DEFAULTS, null, 2))
      return { text: 'Wheat theme reset to defaults.' }
    }
    const m = args.match(/light\s+(#[0-9a-f]{6})\s+(#[0-9a-f]{6})\s+dark\s+(#[0-9a-f]{6})\s+(#[0-9a-f]{6})/i)
    if (m === null) {
      return { text: 'Usage: /wheat-theme light #bg #text dark #bg #text   (or: /wheat-theme reset)' }
    }
    const [, lb = "", lt = "", db = "", dt = ""] = m
    const colors: Colors = { light: { bg: lb, text: lt }, dark: { bg: db, text: dt } }
    const { blocker } = lookFor(colors)
    if (blocker !== undefined) {
      return { text: `Not applied, the app would refuse it: ${blocker}` }
    }
    await $.fs.write(FILE, JSON.stringify(colors, null, 2))
    return { text: 'Wheat theme colors applied.' }
  })
}
