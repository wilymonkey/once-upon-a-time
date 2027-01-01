import { expect, test } from "bun:test";
import { monthFileName, readEntries, timeReached, writeEntry } from "./journal";

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

test("month files are numbered and named", () => {
	expect(monthFileName(day(2026, 2, 1))).toBe("02 February.md");
});

test("creates the first entry", () => {
	expect(writeEntry("", day(2026, 12, 31), "Hello")).toBe("## December 31\n\n- 2026: Hello\n");
});

test("keeps days in order and years newest first, whatever the writing order", () => {
	let md = "";
	for (const [y, d, t] of [[2025, 20, "c"], [2024, 5, "a"], [2026, 5, "b"], [2025, 5, "m"], [2025, 31, "z"], [2023, 5, "o"]] as const) {
		md = writeEntry(md, day(y, 12, d), t);
	}
	expect(md).toBe(
		"## December 5\n\n- 2026: b\n- 2025: m\n- 2024: a\n- 2023: o\n\n" +
		"## December 20\n\n- 2025: c\n\n## December 31\n\n- 2025: z\n",
	);
	expect(readEntries(md, day(2026, 12, 5)).map((e) => e.year)).toEqual([2026, 2025, 2024, 2023]);
});

test("replaces an entry and flattens line breaks", () => {
	const md = writeEntry("## May 1\n\n- 2026: old\n- 2025: keep\n", day(2026, 5, 1), " new\n\nline ");
	expect(md).toBe("## May 1\n\n- 2026: new line\n- 2025: keep\n");
});

test("empty text removes only that year's entry", () => {
	const md = "## May 1\n\n- 2026: x\n- 2025: keep\n";
	expect(writeEntry(md, day(2026, 5, 1), " ")).toBe("## May 1\n\n- 2025: keep\n");
	expect(writeEntry(md, day(2024, 5, 1), "")).toBe(md);
});

test("preserves frontmatter, notes and CRLF", () => {
	const md = "---\r\ntag: x\r\n---\r\nIntro\r\n## May 9\r\nMy note\r\n- 2025: a\r\n  - detail\r\n";
	expect(writeEntry(md, day(2024, 5, 9), "b")).toBe(md.replace("  - detail\r\n", "  - detail\r\n- 2024: b\r\n"));
	expect(writeEntry(md, day(2026, 5, 2), "c")).toBe(
		md.replace("## May 9", "\r\n## May 2\r\n\r\n- 2026: c\r\n\r\n## May 9"),
	);
});

test("text containing special characters round-trips", () => {
	const text = "$& 10:30: [[Link]] # not a heading";
	const md = writeEntry("## May 1\n\n- 2026: old\n", day(2026, 5, 1), text);
	expect(readEntries(md, day(2026, 5, 1))).toEqual([{ year: 2026, text }]);
});

test("the opening time is reached once a day, including when it passed before startup", () => {
	const at = (d: number, h: number, m: number, s = 0) => new Date(2026, 4, d, h, m, s);
	const startup = new Date(0);
	expect(timeReached("20:00", startup, at(1, 19, 59, 59))).toBe(false);
	expect(timeReached("20:00", startup, at(1, 22, 0))).toBe(true);
	expect(timeReached("20:00", at(1, 19, 59, 50), at(1, 20, 0, 5))).toBe(true);
	expect(timeReached("20:00", at(1, 20, 0), at(1, 20, 0, 15))).toBe(false);
	// Asleep from before one day's time until the next morning: wait for the new day's time.
	expect(timeReached("20:00", at(1, 19, 0), at(2, 9, 0))).toBe(false);
	expect(timeReached("20:00", at(2, 9, 0), at(2, 20, 0))).toBe(true);
	// Moved to an earlier time that has already passed today.
	expect(timeReached("09:00", at(1, 14, 0), at(1, 14, 0, 15))).toBe(false);
	expect(timeReached("", startup, at(1, 22, 0))).toBe(false);
});
