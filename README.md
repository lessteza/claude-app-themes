# Claude App Themes

Give Claude Code in the Claude desktop app your own colors: a wheat background, Brown Fest, Hot Pink, Cyber Teal, or anything you pick.

<img src="mac-app/icon.png" width="96" alt="Theme Picker icon: a smiling paintbrush">

It comes in two parts:

- **The theme mod** (`plugins/wheat-theme`): a Claude Code plugin that paints the colors. It reads them from `~/.claude/wheat-theme.json` and repaints within a couple of seconds whenever that file changes.
- **Theme Picker** (`mac-app`): a small Mac app to choose colors, with 27 premade themes, a live preview, and an **Apply to Claude** button that saves them to that file.

Themes apply to Claude Code chats only, not regular Claude chats.

| | |
|---|---|
| ![Theme Picker in Wheat, light mode](docs/screenshots/wheat-light.png) | ![Theme Picker in Hot Pink, light mode](docs/screenshots/hot-pink-light.png) |
| ![Theme Picker in Orange Crush, dark mode](docs/screenshots/orange-crush-dark.png) | ![Theme Picker in Cyber Teal, dark mode](docs/screenshots/cyber-teal-dark.png) |

The picker takes on the colors you choose, so you see the theme before you apply it.

## Install the theme mod

In a Claude Code session, type:

```
/plugin install wheat-theme --marketplace mbehrooz/claude-app-themes
```

Answer `y` to add the marketplace, then pick a scope. The default look is wheat in light mode and warm brown in dark mode.

## Pick colors

**With the Mac app:** download **Wheat.Theme.Picker.zip** from the [latest release](https://github.com/mbehrooz/claude-app-themes/releases/latest), unzip it, and open **Wheat Theme Picker.app** (or build it yourself, below). The app isn't notarized, so the first time, right-click it and choose **Open**. Choose a preset or your own background and text colors for light and dark mode, then press **Apply to Claude**.

**Without the app:** open `theme-picker/index.html` in a browser, choose colors, and paste the command it gives you into Claude Code:

```
/wheat-theme light #f5deb3 #2b2114 dark #211a10 #f5e6c8
```

`/wheat-theme reset` goes back to wheat.

## Switch light and dark from Claude

Turn on **Light/dark switch** under **Other settings** in the picker (or run `/wheat-theme toggle on`). It's off by default. A small icon then sits beside the message box in Claude Code. Click it to cycle:

- 🌗 **Auto**: follow your Mac's light or dark setting
- ☀️ **Light**: always light
- 🌙 **Dark**: always dark

Every Claude Code chat follows the choice. It's saved in `~/.claude/wheat-theme-mode`. Turning the switch off puts the theme back to following your Mac.

The picker won't let you apply colors that Claude would refuse to paint (when colored text such as links or errors would be too hard to read).

## Build the Mac app

Needs macOS 12 or later and the Xcode command line tools (`xcode-select --install`).

```
./mac-app/build.sh
```

This makes `mac-app/build/Wheat Theme Picker.app` (Apple Silicon and Intel) and a zip to share. The app isn't notarized, so the first time you open it, right-click it and choose **Open**.

## How it fits together

- `theme-picker/src/page.html` is the picker's page. `mac-app/build-page.py` inlines the color checker and icon into `theme-picker/index.html`, which the app shows in its window.
- `mac-app/main.swift` is the app: a window around that page that reads and writes `~/.claude/wheat-theme.json`.
- `plugins/wheat-theme/hooks/register.ts` is the mod. `make-colors.js` comes from Claude Code's mod toolkit and turns two colors into a full palette.

## License

MIT
