import { AbstractInputSuggest, App, PluginSettingTab, Setting, TFolder } from "obsidian";
import type OnceUponATimePlugin from "./main";

export interface JournalSettings {
	folder: string;
	autoOpen: boolean;
	/** Local time as "HH:MM". */
	autoOpenTime: string;
}

export const DEFAULT_SETTINGS: JournalSettings = {
	folder: "Once Upon a Time",
	autoOpen: true,
	autoOpenTime: "20:00",
};

class FolderSuggest extends AbstractInputSuggest<TFolder> {
	getSuggestions(query: string): TFolder[] {
		const lower = query.toLowerCase();
		return this.app.vault
			.getAllLoadedFiles()
			.filter((f): f is TFolder => f instanceof TFolder && !f.isRoot() && f.path.toLowerCase().includes(lower));
	}

	renderSuggestion(folder: TFolder, el: HTMLElement): void {
		el.setText(folder.path);
	}
}

export class JournalSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: OnceUponATimePlugin) {
		super(app, plugin);
	}

	display(): void {
		this.containerEl.empty();

		new Setting(this.containerEl)
			.setName("Journal folder")
			.setDesc(
				"Where the twelve month files are kept. Created when you save your first entry. " +
				"Leave empty for the vault root. Changing this does not move existing files.",
			)
			.addText((text) => {
				const save = async (value: string) => {
					this.plugin.settings.folder = value.trim();
					await this.plugin.saveSettings();
				};
				text
					.setPlaceholder("Vault root")
					.setValue(this.plugin.settings.folder)
					.onChange(save);
				const suggest = new FolderSuggest(this.app, text.inputEl);
				suggest.onSelect((folder) => {
					text.setValue(folder.path);
					void save(folder.path);
					suggest.close();
				});
			});

		new Setting(this.containerEl)
			.setName("Open automatically")
			.setDesc("Open the journal once a day at the time below, if you haven't written today's line yet.")
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.autoOpen).onChange(async (value) => {
					this.plugin.settings.autoOpen = value;
					await this.plugin.saveSettings();
				}),
			);

		new Setting(this.containerEl)
			.setName("Opening time")
			.setDesc("If Obsidian isn't running at this time, the journal opens when you next start it that day.")
			.addText((text) => {
				text.inputEl.type = "time";
				text.setValue(this.plugin.settings.autoOpenTime).onChange(async (value) => {
					if (!value) return; // The field is empty while a time is half typed.
					this.plugin.settings.autoOpenTime = value;
					await this.plugin.saveSettings();
				});
			});
	}
}
