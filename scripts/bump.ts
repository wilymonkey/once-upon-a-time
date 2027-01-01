// Sets the version in package.json and manifest.json, commits it and tags it.
// Usage: bun run bump 0.2.0
import { $ } from "bun";

const version = process.argv[2] ?? "";
const files = ["package.json", "manifest.json"];

function fail(message: string): never {
	console.error(message);
	process.exit(1);
}

// No leading "v": Obsidian needs the tag to equal the manifest version.
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
	fail("Usage: bun run bump <version>, for example 0.2.0 or 0.2.0-beta.1");
}
if (await $`git status --porcelain`.text()) fail("Commit or stash your changes first.");
if (await $`git tag --list ${version}`.text()) fail(`Tag ${version} already exists.`);

for (const file of files) {
	const json = await Bun.file(file).json();
	json.version = version;
	await Bun.write(file, JSON.stringify(json, null, "\t") + "\n");
}

// Nothing to commit when tagging the version the files already have.
if (await $`git status --porcelain`.text()) {
	await $`git commit -m ${`Release ${version}`} -- ${files}`;
}
await $`git tag -a ${version} -m ${version}`;

console.log(`Tagged ${version}. To release it: git push --follow-tags`);
