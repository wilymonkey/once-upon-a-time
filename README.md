# Once Upon a Time

A daily journal plugin for Obsidian. Write a line about today and see what you wrote on the same date in previous years.

Open it from the ribbon icon or the **Open today's line** command. Enter saves; clearing a line and pressing Enter deletes it. The arrows go to earlier days.

The journal can also open by itself at a time you set (20:00 by default), if you haven't written today's line yet. If Obsidian isn't running then, the journal opens the next time you start it that day. Change the time or turn this off in the settings.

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

The build writes `dist/once-upon-a-time.tar.gz`. Extract it into your vault's plugins folder:

```sh
mkdir -p <vault>/.obsidian/plugins
tar -xzf dist/once-upon-a-time.tar.gz -C <vault>/.obsidian/plugins
```

Then enable the plugin under **Settings → Community plugins**.

## Release

```sh
bun run bump 0.2.0
git push --follow-tags
```

`bump` sets the version in `package.json` and `manifest.json`, commits it and tags it. When the tag reaches GitHub, a workflow builds the plugin and publishes a release that [BRAT](https://github.com/TfTHacker/obsidian42-brat) can install.
