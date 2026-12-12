import { assert, beforeEach, describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { KeyValueStore } from "./key-value-store";
import { TaskTracker } from "./obsidian-task-tracker";

describe("TaskTracker", () => {
	beforeEach(() => {
		window.localStorage.clear();
	});

	it("does not track a task-looking line inside a fenced code block", () => {
		const content = `\`\`\`md
- [ ] example task 0/3
\`\`\``;
		const keyValueStore = new KeyValueStore("task-tracker-test");
		const taskTracker = new TaskTracker(
			createApp(content, 1),
			keyValueStore,
		);

		expect(taskTracker.trackTaskFromActiveLine()).toStrictEqual({
			ok: false,
			reason: "task_not_found",
		});
		expect(keyValueStore.get("current-task-name")).toBeNull();
		expect(keyValueStore.get("current-task-path")).toBeNull();
	});

	it("tracks a task line outside a fenced code block", () => {
		const content = `# Tasks

- [ ] example task 0/3`;
		const keyValueStore = new KeyValueStore("task-tracker-test");
		const taskTracker = new TaskTracker(
			createApp(content, 2),
			keyValueStore,
		);

		expect(taskTracker.trackTaskFromActiveLine()).toStrictEqual({
			ok: true,
			value: undefined,
		});
		expect(keyValueStore.get("current-task-name")?.as("string")).toBe(
			"example task",
		);
		expect(keyValueStore.get("current-task-path")?.as("string")).toBe(
			"tasks.md",
		);
	});

	it("tracks a task reference read while the editor still had focus", () => {
		// Arrange
		const content = `# Tasks

- [ ] example task 0/3`;
		const keyValueStore = new KeyValueStore("task-tracker-test");
		const taskTracker = new TaskTracker(
			createApp(content, 2),
			keyValueStore,
		);
		const task = taskTracker.getTaskReferenceFromActiveLine();
		assert(task, "Expected a task reference.");

		// Act
		taskTracker.trackTask(task);

		// Assert
		expect(keyValueStore.get("current-task-name")?.as("string")).toBe(
			"example task",
		);
		expect(keyValueStore.get("current-task-path")?.as("string")).toBe(
			"tasks.md",
		);
	});

	it.each([
		[
			"# Tasks\n- [ ] read 0/2\n- [ ] read 0/3\n- [ ] read 0/4",
			"# Tasks\n- [ ] read 0/2\n- [ ] read 1/3\n- [ ] read 0/4",
			true,
		],
		[
			"- [ ] read 0/4\n- [ ] read 0/2\n- [ ] read 0/3",
			"- [ ] read 0/4\n- [ ] read 0/2\n- [ ] read 0/3",
			false,
		],
		["- [ ] read 0/2", "- [ ] read 0/2", false],
	] as const)(
		"resolves the stored second occurrence in %s",
		async (edited, expected, success) => {
			const content =
				"- [ ] read 0/2\n~~~\n- [ ] read 0/2\n~~~\n- [ ] read 0/3";
			let saved: string = edited;
			const app = {
				workspace: createApp(content, 4).workspace,
				vault: {
					getFileByPath: () => ({ path: "tasks.md" }),
					process: (
						_file: unknown,
						update: (text: string) => string,
					) => {
						saved = update(saved);
					},
				},
			} as unknown as App;
			const store = new KeyValueStore("task-tracker-test");
			new TaskTracker(app, store).trackTaskFromActiveLine();
			const restored = new TaskTracker(app, store);
			const result = await restored.incrementTrackedTask();

			expect(restored.getTrackedTask()?.occurrence).toBe(2);
			expect(result.ok).toBe(success);
			expect(saved).toBe(expected);
		},
	);

	it("reads the task on the active line without tracking it", () => {
		// Arrange
		const content = `# Tasks

- [ ] example task 0/3`;
		const keyValueStore = new KeyValueStore("task-tracker-test");
		const taskTracker = new TaskTracker(
			createApp(content, 2),
			keyValueStore,
		);

		// Act
		const taskName = taskTracker.getTaskNameFromActiveLine();

		// Assert
		expect(taskName).toBe("example task");
		expect(keyValueStore.get("current-task-name")).toBeNull();
		expect(keyValueStore.get("current-task-path")).toBeNull();
	});
});

const createApp = (content: string, cursorLine: number): App => {
	const lines = content.split("\n");
	return {
		workspace: {
			activeEditor: {
				editor: {
					getCursor: () => ({ line: cursorLine, ch: 0 }),
					getLine: (line: number) => lines[line] ?? "",
					getValue: () => content,
				},
			},
			getActiveFile: () => ({ path: "tasks.md" }),
		},
	} as unknown as App;
};
