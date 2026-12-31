# Once Upon a Time

An Obsidian plugin for a one-line-a-day journal. Write a line about today and see what you wrote on the same date in previous years.

Open it from the ribbon icon or the **Open today's line** command. Enter saves; clearing a line and pressing Enter deletes it. The arrows go to earlier days.

## Storage

Entries are kept in twelve Markdown files, one per month, in a folder you choose in the settings:

```markdown
## December 31

- 2026: Started building a journal plugin.
- 2025: Fireworks from the balcony.
```

You can edit these files by hand. Keep the `## Month day` headings and the `- year: text` lines in this form; anything else is ignored and left as it is.

## Build and install

```sh
bun install
bun test
bun run build
```

Copy `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/once-upon-a-time/`, then enable the plugin under **Settings → Community plugins**.
