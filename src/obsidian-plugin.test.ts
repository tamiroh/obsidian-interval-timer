import { within } from "@testing-library/dom";
import {
	afterEach,
	assert,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import type { App, PluginManifest } from "obsidian";
import { Notice } from "./obsidian-fake";
import { TaskEventModal } from "./obsidian-task-event-modal";
import { Plugin } from "./obsidian-plugin";

describe("Plugin", () => {
	beforeEach(() => {
		window.localStorage.clear();
		Notice.messages = [];
	});

	afterEach(() => {
		vi.restoreAllMocks();
		window.localStorage.clear();
	});

	it("loads and unloads with default settings", async () => {
		const plugin = createPlugin();

		await plugin.onload();
		plugin.onunload();

		expect(Notice.messages).toEqual([]);
	});

	it.each([
		[0, "Tasks.md", 3],
		[1, "Review", 1],
	] as const)(
		"shows the appropriate event history on line %i",
		async (line, title, count) => {
			const lines = [
				"# Tasks",
				"- [ ] Review 1/3",
				"- [ ] Review 2/3",
				"- [ ] Write 1/2",
			];
			const task = { path: "Tasks.md", name: "Review", occurrence: 1 };
			const tasks = [
				task,
				{ ...task, occurrence: 2 },
				{ ...task, name: "Write" },
				{ ...task, path: "Other.md" },
				null,
			];
			const plugin = createPlugin(
				{
					getActiveFile: () => ({
						path: "Tasks.md",
						extension: "md",
					}),
					activeEditor: {
						editor: {
							getCursor: () => ({ line }),
							getLine: (index: number) => lines[index],
							getValue: () => lines.join("\n"),
						},
					},
				},
				{
					exists: () => true,
					list: () => ({
						files: tasks.map((_, index) => `${index}.json`),
					}),
					read: (path: string) =>
						JSON.stringify({
							occurredAt: "2026-01-01T12:00:00.000Z",
							state: "focus",
							type: "interval-completed",
							task: tasks[parseInt(path, 10)],
						}),
				},
			);
			const commands = vi.spyOn(plugin, "addCommand");
			const open = vi.spyOn(TaskEventModal.prototype, "open");
			const setTitle = vi.spyOn(TaskEventModal.prototype, "setTitle");
			await plugin.onload();
			const command = commands.mock.calls.find(
				([item]) => item.id === "view-task-events",
			)?.[0];
			const available = command?.checkCallback?.(true);
			command?.checkCallback?.(false);
			const modal = open.mock.contexts[0];
			assert(modal instanceof TaskEventModal);
			const view = within(modal.contentEl);
			const entries = await view.findAllByText("Completed (focus)");
			plugin.onunload();
			expect(available).toBe(true);
			expect(open).toHaveBeenCalledTimes(1);
			expect(setTitle).toHaveBeenCalledWith(`Timer events: ${title}`);
			expect(entries).toHaveLength(count);
			expect(view.queryAllByText("Review #2")).toHaveLength(
				line === 0 ? 1 : 0,
			);
			expect(view.queryAllByText("Write")).toHaveLength(
				line === 0 ? 1 : 0,
			);
		},
	);
});

const createPlugin = (workspace = {}, adapter = {}): Plugin => {
	const app = {
		workspace: { ...workspace, updateOptions: () => {} },
		vault: { adapter, configDir: "test-config" },
	} as unknown as App;
	const manifest = { id: "interval-timer-test" } as unknown as PluginManifest;
	return new Plugin(app, manifest);
};
