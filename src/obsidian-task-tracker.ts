import type { App } from "obsidian";
import { type KeyValueStore } from "./key-value-store";
import { type TaskLocator, TaskManagementFile } from "./task-management-file";
import { TaskLine } from "./task-line";
import { Markdown } from "./markdown";
import { err, ok, type Result } from "./result";
import { isBlank } from "./string";

export type TrackTaskResult = Result<
	void,
	"active_file_not_found" | "task_not_found"
>;

export type IncrementTrackedTaskResult = Result<
	void,
	"tracked_task_not_found" | "tracked_file_not_found" | "task_not_found"
>;

export type TaskReference = TaskLocator & {
	path: string;
};

export class TaskTracker {
	private readonly app: App;

	private readonly keyValueStore: KeyValueStore;

	constructor(app: App, keyValueStore: KeyValueStore) {
		this.app = app;
		this.keyValueStore = keyValueStore;
	}

	public trackTaskFromActiveLine(): TrackTaskResult {
		const task = this.readTaskFromActiveLine();
		if (!task.ok) return task;

		this.trackTask(task.value);
		return ok();
	}

	public getTaskReferenceFromActiveLine(): TaskReference | null {
		const task = this.readTaskFromActiveLine();
		return task.ok ? task.value : null;
	}

	public trackTask(task: TaskReference): void {
		this.keyValueStore.set("current-task-name", task.name);
		this.keyValueStore.set("current-task-path", task.path);
		this.keyValueStore.set("current-task-occurrence", task.occurrence);
		this.keyValueStore.set("current-task-progress", task.progress);
	}

	public getTaskNameFromActiveLine(): string | null {
		const editor = this.app.workspace.activeEditor?.editor;
		if (!editor) return null;

		const cursor = editor.getCursor();
		const taskLineOnCursor = TaskLine.from(editor.getLine(cursor.line));
		if (
			!taskLineOnCursor ||
			new Markdown(editor.getValue()).isLineInCodeBlock(cursor.line + 1)
		) {
			return null;
		}

		return taskLineOnCursor.taskName;
	}

	public getTrackedTask(): TaskReference | null {
		const name = this.getTrackedTaskName();
		const path = this.keyValueStore.get("current-task-path")?.as("string");
		if (isBlank(name) || isBlank(path)) return null;
		const occurrence =
			this.keyValueStore.get("current-task-occurrence")?.as("number") ??
			1;
		const progress =
			this.keyValueStore.get("current-task-progress")?.as("string") ??
			null;
		return { name, path, occurrence, progress };
	}

	public async incrementTrackedTask(): Promise<IncrementTrackedTaskResult> {
		const task = this.getTrackedTask();
		if (!task) return err("tracked_task_not_found");
		const file = this.app.vault.getFileByPath(task.path);
		if (file === null) {
			return err("tracked_file_not_found");
		}

		let result: IncrementTrackedTaskResult = err("task_not_found");
		await this.app.vault.process(file, (content) => {
			const incremented = new TaskManagementFile(content).toIncremented(
				task,
			);
			if (!incremented) return content;

			result = ok();
			return incremented.toContent();
		});

		return result;
	}

	public untrack(): void {
		this.keyValueStore.delete("current-task-name");
		this.keyValueStore.delete("current-task-path");
		this.keyValueStore.delete("current-task-occurrence");
		this.keyValueStore.delete("current-task-progress");
	}

	public getTrackedTaskName(): string | null {
		return (
			this.keyValueStore.get("current-task-name")?.as("string") ?? null
		);
	}

	public getTrackedTask(): TaskReference | null {
		const name = this.keyValueStore.get("current-task-name")?.as("string");
		const path = this.keyValueStore.get("current-task-path")?.as("string");
		return isBlank(name) || isBlank(path) ? null : { name, path };
	}

	private readTaskFromActiveLine(): Result<
		TaskReference,
		"active_file_not_found" | "task_not_found"
	> {
		const path = this.app.workspace.getActiveFile()?.path;
		if (isBlank(path)) return err("active_file_not_found");

		const editor = this.app.workspace.activeEditor?.editor;
		if (!editor) return err("task_not_found");
		const line = editor.getCursor().line;
		const taskLine = TaskLine.from(editor.getLine(line));
		if (!taskLine || isBlank(taskLine.taskName))
			return err("task_not_found");

		const name = taskLine.taskName;
		const occurrence = new TaskManagementFile(
			editor.getValue(),
		).getOccurrence(name, line);
		if (occurrence === null) return err("task_not_found");
		return ok({ name, path, occurrence, progress: taskLine.progressText });
	}
}
