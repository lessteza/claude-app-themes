import type { ClientModule } from 'claude-code'

// The little light/dark switch beside the message box. A click asks the
// hooks module to move to the next scheme: auto -> light -> dark -> auto.
type Props = { scheme: 'auto' | 'light' | 'dark' }
type State = { isHover: boolean }

const GLYPH = { auto: '◐', light: '☀', dark: '☾' } as const

const ModeToggle: ClientModule<Props, State> = (props, surface) => {
  const { Text } = surface.elements

  if (surface.state === undefined) {
    surface.onPointer(event => {
      // A press only arrives inside the icon, so it is the click.
      if (event.type === 'down' && event.button === 'left') {
        surface.post({ toggle: true })
      } else if (event.type === 'enter') {
        surface.setState({ isHover: true })
      } else if (event.type === 'leave') {
        surface.setState({ isHover: false })
      }
    })
    surface.setState({ isHover: false })
  }

  return <Text dimColor={surface.state?.isHover !== true}>{GLYPH[props.scheme] ?? GLYPH.auto}</Text>
}

export default ModeToggle
