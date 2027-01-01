// The Markdown format of a month file, and when to open the journal.
// No Obsidian imports, so it can be tested alone.

export interface Entry {
	year: number;
	text: string;
}

// Fixed English names: file names must not change with the display language.
const MONTHS = [
	"January", "February", "March", "April", "May", "June",
	"July", "August", "September", "October", "November", "December",
];

const ENTRY = /^[-*+]\s+(\d{4}):\s*(.*)$/;

function monthName(date: Date): string {
	return MONTHS[date.getMonth()]!;
}

export function monthFileName(date: Date): string {
	return `${String(date.getMonth() + 1).padStart(2, "0")} ${monthName(date)}.md`;
}

/** Collapses all whitespace, including line breaks, so an entry is always one line. */
export function toOneLine(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

/** Whether today's `time` ("HH:MM") was reached after `previous` and no later than `now`. */
export function timeReached(time: string, previous: Date, now: Date): boolean {
	const match = /^(\d{2}):(\d{2})/.exec(time);
	if (!match) return false;
	const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(match[1]), Number(match[2]));
	return previous < due && due <= now;
}

function headingDay(line: string, date: Date): number | null {
	const match = /^##\s+(\S+)\s+(\d{1,2})\s*$/.exec(line);
	if (match?.[1]?.toLowerCase() !== monthName(date).toLowerCase()) return null;
	return Number(match[2]);
}

/** Line range of the day's section body, excluding its heading. */
function findSection(lines: string[], date: Date): { start: number; end: number } | null {
	const heading = lines.findIndex((line) => headingDay(line, date) === date.getDate());
	if (heading === -1) return null;
	const next = lines.findIndex((line, i) => i > heading && /^#{1,2}\s/.test(line));
	return { start: heading + 1, end: next === -1 ? lines.length : next };
}

/** Every year's entry for the date's month and day, newest first. */
export function readEntries(content: string, date: Date): Entry[] {
	const lines = content.split(/\r?\n/);
	const section = findSection(lines, date);
	if (!section) return [];
	return lines
		.slice(section.start, section.end)
		.flatMap((line) => {
			const match = ENTRY.exec(line);
			return match ? [{ year: Number(match[1]), text: match[2]!.trim() }] : [];
		})
		.sort((a, b) => b.year - a.year);
}

/** Sets the date's entry, or removes it when the text is empty. Other lines are left alone. */
export function writeEntry(content: string, date: Date, rawText: string): string {
	const text = toOneLine(rawText);
	const year = date.getFullYear();
	const eol = content.includes("\r\n") ? "\r\n" : "\n";
	const lines = content.split(/\r?\n/);
	const newLine = `- ${String(year).padStart(4, "0")}: ${text}`;
	const section = findSection(lines, date);

	if (!section) {
		if (!text) return content;
		const block = [`## ${monthName(date)} ${date.getDate()}`, "", newLine, ""];
		const later = lines.findIndex((line) => (headingDay(line, date) ?? 0) > date.getDate());
		if (later !== -1) {
			if (later > 0 && lines[later - 1]!.trim()) block.unshift("");
			lines.splice(later, 0, ...block);
			return lines.join(eol);
		}
		while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop();
		if (lines.length) lines.push("");
		return [...lines, ...block].join(eol);
	}

	let lastEntry = -1;
	let firstOlder = -1;
	for (let i = section.start; i < section.end; i++) {
		const match = ENTRY.exec(lines[i]!);
		if (!match) continue;
		const lineYear = Number(match[1]);
		if (lineYear === year) {
			if (text) lines[i] = newLine;
			else lines.splice(i, 1);
			return lines.join(eol);
		}
		if (lineYear < year && firstOlder === -1) firstOlder = i;
		lastEntry = i;
	}
	if (!text) return content;

	if (firstOlder !== -1) {
		lines.splice(firstOlder, 0, newLine);
	} else if (lastEntry !== -1) {
		// Step past any indented lines that belong to the last entry.
		let at = lastEntry + 1;
		while (at < section.end && /^\s+\S/.test(lines[at]!)) at++;
		lines.splice(at, 0, newLine);
	} else {
		lines.splice(section.start, 0, "", newLine);
		const after = lines[section.start + 2];
		if (after === undefined || after.trim()) lines.splice(section.start + 2, 0, "");
	}
	return lines.join(eol);
}
