export type Scheme = 'auto' | 'light' | 'dark'

declare module 'claude-code' {
  interface PluginState {
    'wheat-theme': { scheme: Scheme; showToggle: boolean }
  }
}
