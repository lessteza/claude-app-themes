import type { ClientModule } from 'claude-code'

// The light/dark switch beside the message box. A click asks the hooks module
// to move to the next scheme: auto -> light -> dark -> auto.
type Props = { scheme: 'auto' | 'light' | 'dark' }
type State = { isListening: true }

// Color emoji in a small rounded chip: the desktop app ignores text size here,
// so the chip is what makes the button bigger. (Plain ☀ falls back to a tiny
// text glyph, so the sun is 🌞.)
const GLYPH = { auto: '🌗', light: '🌞', dark: '🌙' } as const

const ModeToggle: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    surface.onPointer(event => {
      // A press only arrives inside the icon, so it is the click.
      if (event.type === 'down' && event.button === 'left') {
        surface.post({ toggle: true })
      }
    })
    surface.setState({ isListening: true })
  }

  return (
    <Box borderStyle="round" paddingX={1} alignItems="center" justifyContent="center">
      <Text bold>{GLYPH[props.scheme] ?? GLYPH.auto}</Text>
    </Box>
  )
}

export default ModeToggle
