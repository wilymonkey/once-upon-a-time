import { ItemView, Notice, setIcon, type WorkspaceLeaf } from "obsidian";
import { toOneLine } from "./journal";
import type OnceUponATimePlugin from "./main";

export const VIEW_TYPE = "once-upon-a-time";

function startOfToday(): Date {
	const now = new Date();
	return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export class JournalView extends ItemView {
	navigation = false;

	private date = startOfToday();
	private today = this.date;
	/** What the file holds for this date; anything else in the input is an unsaved draft. */
	private savedText = "";

	private weekdayEl!: HTMLElement;
	private dateEl!: HTMLElement;
	private nextButton!: HTMLButtonElement;
	private todayButton!: HTMLButtonElement;
	private input!: HTMLTextAreaElement;
	private statusEl!: HTMLElement;
	private pastEl!: HTMLElement;

	constructor(leaf: WorkspaceLeaf, private plugin: OnceUponATimePlugin) {
		super(leaf);
	}

	getViewType(): string {
		return VIEW_TYPE;
	}

	getDisplayText(): string {
		return "Once Upon a Time";
	}

	getIcon(): string {
		return "book-heart";
	}

	async onOpen(): Promise<void> {
		this.contentEl.empty();
		const page = this.contentEl.createDiv({ cls: "ouat-page" });

		const header = page.createDiv({ cls: "ouat-header" });
		const heading = header.createDiv();
		this.weekdayEl = heading.createDiv({ cls: "ouat-weekday" });
		this.dateEl = heading.createEl("h1", { cls: "ouat-date" });

		const nav = header.createDiv({ cls: "ouat-nav" });
		this.todayButton = nav.createEl("button", { text: "Today" });
		this.registerDomEvent(this.todayButton, "click", () => void this.goToToday());
		this.navButton(nav, "chevron-left", "Previous day", -1);
		this.nextButton = this.navButton(nav, "chevron-right", "Next day", 1);

		this.input = page.createEl("textarea", { cls: "ouat-input", attr: { rows: 1 } });
		this.registerDomEvent(this.input, "input", () => this.updateInput());
		this.registerDomEvent(this.input, "keydown", (event) => {
			// Enter also confirms text in input methods such as Japanese; leave that alone.
			if (event.key !== "Enter" || event.isComposing) return;
			event.preventDefault();
			void this.save();
		});
		this.statusEl = page.createDiv({ cls: "ouat-status", attr: { "aria-live": "polite" } });
		this.pastEl = page.createDiv({ cls: "ouat-past" });

		const { vault, workspace } = this.app;
		const onFileChange = (...paths: string[]) => {
			if (paths.includes(this.plugin.pathFor(this.date))) void this.refresh();
		};
		this.registerEvent(vault.on("modify", (file) => onFileChange(file.path)));
		this.registerEvent(vault.on("create", (file) => onFileChange(file.path)));
		this.registerEvent(vault.on("delete", (file) => onFileChange(file.path)));
		this.registerEvent(vault.on("rename", (file, oldPath) => onFileChange(file.path, oldPath)));
		this.registerEvent(workspace.on("quit", (tasks) => tasks.add(() => this.saveDraft())));
		this.registerInterval(window.setInterval(() => void this.checkForNewDay(), 30_000));

		await this.show(this.date);
	}

	async onClose(): Promise<void> {
		await this.saveDraft();
	}

	onResize(): void {
		this.fitInput();
	}

	async goToToday(): Promise<void> {
		await this.goTo(startOfToday());
		this.input.focus();
	}

	/** Reloads from the file, without touching an unsaved draft. */
	async refresh(): Promise<void> {
		const date = this.date;
		let entries;
		try {
			entries = await this.plugin.loadEntries(date);
		} catch (error) {
			console.error("Once Upon a Time: could not read entries", error);
			new Notice("Could not read your journal.");
			return;
		}
		if (date !== this.date) return; // Moved to another day while reading.

		const year = date.getFullYear();
		const hadDraft = this.hasDraft();
		this.savedText = entries.find((e) => e.year === year)?.text ?? "";
		if (!hadDraft) this.input.value = this.savedText;
		this.updateInput();

		this.pastEl.empty();
		const past = entries.filter((e) => e.year < year && e.text);
		if (!past.length) {
			this.pastEl.createDiv({
				cls: "ouat-empty",
				text: "Nothing from previous years yet. What you write here will be waiting for you next year.",
			});
		}
		for (const entry of past) {
			const ago = year - entry.year;
			const row = this.pastEl.createDiv({ cls: "ouat-entry" });
			const label = row.createDiv({ cls: "ouat-entry-label" });
			label.createDiv({ cls: "ouat-year", text: String(entry.year) });
			label.createDiv({ cls: "ouat-ago", text: ago === 1 ? "1 year ago" : `${ago} years ago` });
			row.createDiv({ cls: "ouat-text", text: entry.text });
		}
	}

	private navButton(parent: HTMLElement, icon: string, label: string, days: number): HTMLButtonElement {
		const button = parent.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
		setIcon(button, icon);
		this.registerDomEvent(button, "click", () => {
			const { date } = this;
			void this.goTo(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
		});
		return button;
	}

	private async goTo(date: Date): Promise<void> {
		this.today = startOfToday();
		if (date > this.today) return;
		if (date.getTime() !== this.date.getTime()) {
			if (!(await this.saveDraft())) return;
			await this.show(date);
		} else {
			this.renderHeader();
		}
	}

	private async show(date: Date): Promise<void> {
		this.date = date;
		this.savedText = "";
		this.input.value = "";
		this.renderHeader();
		await this.refresh();
	}

	private renderHeader(): void {
		const isToday = this.date.getTime() === this.today.getTime();
		this.weekdayEl.setText(this.date.toLocaleDateString(undefined, { weekday: "long" }));
		this.dateEl.setText(
			this.date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }),
		);
		this.nextButton.disabled = isToday;
		this.todayButton.toggle(!isToday);
		const prompt = isToday ? "What are your thoughts and feelings today?" : "What do you remember about this day?";
		this.input.placeholder = prompt;
		this.input.setAttribute("aria-label", prompt);
	}

	/** If the journal is left open on today overnight, move it to the new day. */
	private async checkForNewDay(): Promise<void> {
		const today = startOfToday();
		if (today.getTime() === this.today.getTime()) return;
		const wasOnToday = this.date.getTime() === this.today.getTime();
		// Don't pull the page away from someone writing past midnight.
		if (wasOnToday && this.hasDraft()) return;
		this.today = today;
		if (wasOnToday) await this.show(today);
		else this.renderHeader();
	}

	private hasDraft(): boolean {
		return toOneLine(this.input.value) !== this.savedText;
	}

	private updateInput(): void {
		this.fitInput();
		if (!this.hasDraft()) this.statusEl.setText(this.savedText ? "Saved" : "");
		else if (toOneLine(this.input.value)) this.statusEl.setText("Press Enter to save");
		else this.statusEl.setText("Press Enter to delete this entry");
	}

	private fitInput(): void {
		if (!this.input) return;
		this.input.setCssStyles({ height: "auto" });
		this.input.setCssStyles({ height: `${this.input.scrollHeight}px` });
	}

	/** Used when leaving a day. A cleared input is not a draft: only Enter deletes an entry. */
	private async saveDraft(): Promise<boolean> {
		if (!this.input || !toOneLine(this.input.value)) return true;
		return this.save();
	}

	private async save(): Promise<boolean> {
		if (!this.hasDraft()) return true;
		const date = this.date;
		const text = toOneLine(this.input.value);
		try {
			await this.plugin.saveEntry(date, text);
		} catch (error) {
			console.error("Once Upon a Time: could not save entry", error);
			new Notice("Could not save your line. It is still in the journal tab.");
			return false;
		}
		if (date === this.date) {
			this.savedText = text;
			this.updateInput();
		}
		return true;
	}
}
