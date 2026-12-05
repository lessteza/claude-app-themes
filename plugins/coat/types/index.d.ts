export type Scheme = 'auto' | 'light' | 'dark'

declare module 'claude-code' {
  interface PluginState {
    'coat': { scheme: Scheme; showToggle: boolean }
  }
}
