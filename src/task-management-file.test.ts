import { describe, expect, it } from "vitest";
import { TaskManagementFile } from "./task-management-file";

describe("TaskManagementFile", () => {
	it("increments the matched task line", () => {
		const file = new TaskManagementFile(
			`- [ ] write docs 1/3
- [ ] test code 0/2`,
		);

		const updated = file.toIncremented({
			name: "write docs",
			occurrence: 1,
			progress: null,
		});

		expect(updated?.toContent()).toBe(
			`- [ ] write docs 2/3
- [ ] test code 0/2`,
		);
	});

	it("returns null when target task does not exist", () => {
		const file = new TaskManagementFile("- [ ] write docs 1/3");

		expect(
			file.toIncremented({
				name: "unknown task",
				occurrence: 1,
				progress: null,
			}),
		).toBeNull();
	});

	it("increments the first match when task names are duplicated", () => {
		const file = new TaskManagementFile(
			`- [ ] write docs 1/3
- [ ] write docs 2/3`,
		);

		const updated = file.toIncremented({
			name: "write docs",
			occurrence: 1,
			progress: null,
		});

		expect(updated?.toContent()).toBe(
			`- [ ] write docs 2/3
- [ ] write docs 2/3`,
		);
	});

	it("increments a nested task line", () => {
		const file = new TaskManagementFile(
			`- [ ] parent task 0/1
	- [ ] child task 1/4`,
		);

		const updated = file.toIncremented({
			name: "child task",
			occurrence: 1,
			progress: null,
		});

		expect(updated?.toContent()).toBe(
			`- [ ] parent task 0/1
	- [ ] child task 2/4`,
		);
	});

	it("increments completed intervals while preserving carried-over intervals", () => {
		const file = new TaskManagementFile("- [ ] write docs 2,1/6");

		const updated = file.toIncremented({
			name: "write docs",
			occurrence: 1,
			progress: null,
		});

		expect(updated?.toContent()).toBe("- [ ] write docs 2,2/6");
	});

	it("increments only the targeted task line in a complex document", () => {
		const file = new TaskManagementFile(
			`# Daily Notes

Some free text paragraph.

- [ ] write docs 1/3
- [x] done task 5/5
	- [ ] nested but different 2/4

\`\`\`md
- [ ] write docs 99/99
\`\`\`

- [ ] test code 0/2`,
		);

		const updated = file.toIncremented({
			name: "write docs",
			occurrence: 1,
			progress: null,
		});

		expect(updated?.toContent()).toBe(
			`# Daily Notes

Some free text paragraph.

- [ ] write docs 2/3
- [x] done task 5/5
	- [ ] nested but different 2/4

\`\`\`md
- [ ] write docs 99/99
\`\`\`

- [ ] test code 0/2`,
		);
	});

	it.each([
		["backtick", "```md", "```"],
		["tilde", "~~~md", "~~~"],
	])(
		"does not increment a task inside a %s fenced code block",
		(_name, openingFence, closingFence) => {
			const file = new TaskManagementFile(
				`${openingFence}\n- [ ] example task 0/3\n${closingFence}`,
			);

			expect(
				file.toIncremented({
					name: "example task",
					occurrence: 1,
					progress: null,
				}),
			).toBeNull();
		},
	);

	it("increments a task after a fenced code block", () => {
		const file = new TaskManagementFile(
			`   \`\`\`md
- [ ] example task 0/3
   \`\`\`
- [ ] example task 1/3`,
		);

		expect(
			file
				.toIncremented({
					name: "example task",
					occurrence: 1,
					progress: null,
				})
				?.toContent(),
		).toBe(
			`   \`\`\`md
- [ ] example task 0/3
   \`\`\`
- [ ] example task 2/3`,
		);
	});

	it("keeps ignoring tasks when a shorter fence does not close the block", () => {
		const file = new TaskManagementFile(
			`\`\`\`\`md
- [ ] example task 0/3
\`\`\`
- [ ] example task 1/3`,
		);

		expect(
			file.toIncremented({
				name: "example task",
				occurrence: 1,
				progress: null,
			}),
		).toBeNull();
	});
});
