import { normalizePath, Plugin } from "obsidian";
import { type Entry, monthFileName, readEntries, timeReached, writeEntry } from "./journal";
import { DEFAULT_SETTINGS, type JournalSettings, JournalSettingTab } from "./settings";
import { JournalView, VIEW_TYPE } from "./view";

export default class OnceUponATimePlugin extends Plugin {
	settings: JournalSettings = DEFAULT_SETTINGS;
	/** Starts at the epoch, so the first check catches a time that passed before startup. */
	private lastAutoOpenCheck = new Date(0);

	async onload(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };

		this.registerView(VIEW_TYPE, (leaf) => new JournalView(leaf, this));
		this.addSettingTab(new JournalSettingTab(this.app, this));
		this.addRibbonIcon("book-heart", "Open Once Upon a Time", () => void this.openJournal());
		this.addCommand({
			id: "open",
			name: "Open today's line",
			callback: () => void this.openJournal(),
		});

		this.app.workspace.onLayoutReady(() => {
			void this.checkAutoOpen();
			this.registerInterval(window.setInterval(() => void this.checkAutoOpen(), 15_000));
		});
	}

	/** Opens the journal when the set time is reached, unless today's line is already written. */
	private async checkAutoOpen(): Promise<void> {
		const now = new Date();
		const previous = this.lastAutoOpenCheck;
		// Updated even when turned off, so changing the settings never opens the journal for a time already past.
		this.lastAutoOpenCheck = now;
		if (!this.settings.autoOpen || !timeReached(this.settings.autoOpenTime, previous, now)) return;
		try {
			const entries = await this.loadEntries(now);
			if (!entries.some((e) => e.year === now.getFullYear() && e.text)) await this.openJournal();
		} catch (error) {
			console.error("Once Upon a Time: could not open automatically", error);
		}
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
