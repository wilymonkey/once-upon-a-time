import { normalizePath, Plugin } from "obsidian";
import { type Entry, monthFileName, readEntries, writeEntry } from "./journal";
import { DEFAULT_SETTINGS, type JournalSettings, JournalSettingTab } from "./settings";
import { JournalView, VIEW_TYPE } from "./view";

export default class OnceUponATimePlugin extends Plugin {
	settings: JournalSettings = DEFAULT_SETTINGS;

	async onload(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };

		this.registerView(VIEW_TYPE, (leaf) => new JournalView(leaf, this));
		this.addSettingTab(new JournalSettingTab(this.app, this));
		this.addRibbonIcon("book-heart", "Open one line a day", () => void this.openJournal());
		this.addCommand({
			id: "open",
			name: "Open today's line",
			callback: () => void this.openJournal(),
		});

		this.app.workspace.onLayoutReady(async () => {
			if (!this.settings.openOnStartup) return;
			const today = new Date();
			const entries = await this.loadEntries(today);
			if (!entries.some((e) => e.year === today.getFullYear() && e.text)) await this.openJournal();
		});
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		for (const view of this.views()) void view.refresh();
	}

	private get folder(): string {
		const path = normalizePath(this.settings.folder);
		return path === "/" ? "" : path;
	}

	pathFor(date: Date): string {
		return normalizePath(`${this.folder}/${monthFileName(date)}`);
	}

	async loadEntries(date: Date): Promise<Entry[]> {
		const file = this.app.vault.getFileByPath(this.pathFor(date));
		return file ? readEntries(await this.app.vault.cachedRead(file), date) : [];
	}

	async saveEntry(date: Date, text: string): Promise<void> {
		const { vault } = this.app;
		const path = this.pathFor(date);
		const file = vault.getFileByPath(path);
		if (file) {
			await vault.process(file, (content) => writeEntry(content, date, text));
			return;
		}
		const content = writeEntry("", date, text);
		if (!content) return;
		let parent = "";
		for (const part of this.folder.split("/").filter(Boolean)) {
			parent = parent ? `${parent}/${part}` : part;
			if (!vault.getFolderByPath(parent)) await vault.createFolder(parent);
		}
		await vault.create(path, content);
	}

	private views(): JournalView[] {
		return this.app.workspace
			.getLeavesOfType(VIEW_TYPE)
			.map((leaf) => leaf.view)
			.filter((view): view is JournalView => view instanceof JournalView);
	}

	private async openJournal(): Promise<void> {
		const { workspace } = this.app;
		let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
		if (!leaf) {
			leaf = workspace.getLeaf("tab");
			await leaf.setViewState({ type: VIEW_TYPE, active: true });
		}
		await workspace.revealLeaf(leaf);
		workspace.setActiveLeaf(leaf, { focus: true });
		if (leaf.view instanceof JournalView) await leaf.view.goToToday();
	}
}
