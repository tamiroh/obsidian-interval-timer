// eslint-disable-next-line import/no-extraneous-dependencies -- provided by obsidian
import { type Extension, RangeSetBuilder } from "@codemirror/state";
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by obsidian
import {
	Decoration,
	type DecorationSet,
	type EditorView,
	ViewPlugin,
	type ViewUpdate,
	WidgetType,
} from "@codemirror/view";
import { TaskLine } from "./task-line";
import { editorInfoField } from "obsidian";
import { type TaskReference, type TaskTracker } from "./obsidian-task-tracker";
import { TaskManagementFile } from "./task-management-file";

const createTaskLineHighlightDecoration = (isTracking: boolean): Decoration =>
	Decoration.line({
		class: isTracking
			? "interval-timer-task-line-highlight interval-timer-task-line-highlight-tracking"
			: "interval-timer-task-line-highlight",
	});

const startTaskButtonDecoration = Decoration.widget({
	side: 1,
	widget: new (class extends WidgetType {
		toDOM(): HTMLElement {
			const link = createEl("a");
			link.href = "#";
			link.className =
				"interval-timer-task-line-highlight-start-task-button";
			link.textContent = "Start";
			link.addEventListener("mousedown", (event) => {
				event.preventDefault();
			});
			return link;
		}
	})(),
});

const buildDecorations = (
	view: EditorView,
	trackedTask: TaskReference | null,
	isHighlightEnabled: boolean,
): DecorationSet => {
	const builder = new RangeSetBuilder<Decoration>();

	if (!isHighlightEnabled) {
		return builder.finish();
	}

	const taskLineHighlightDecoration = createTaskLineHighlightDecoration(
		trackedTask !== null,
	);
	const markdown = new TaskManagementFile(view.state.doc.toString());

	if (trackedTask !== null) {
		if (
			view.state.field(editorInfoField, false)?.file?.path ===
			trackedTask.path
		) {
			const match = markdown.find(
				trackedTask.name,
				trackedTask.occurrence,
				trackedTask.progress,
			);
			if (match) {
				const line = view.state.doc.line(match.index + 1);
				builder.add(line.from, line.from, taskLineHighlightDecoration);
			}
		}
		return builder.finish();
	}

	const line = view.state.doc.lineAt(view.state.selection.main.head);
	if (
		TaskLine.from(line.text) !== null &&
		!markdown.isLineInCodeBlock(line.number)
	) {
		builder.add(line.from, line.from, taskLineHighlightDecoration);
		builder.add(line.to, line.to, startTaskButtonDecoration);
	}

	return builder.finish();
};

export class TaskLineHighlighter {
	private readonly taskTracker: TaskTracker;

	private readonly isHighlightEnabled: () => boolean;

	private readonly onEditorUpdate: () => void;

	constructor(
		taskTracker: TaskTracker,
		isHighlightEnabled: () => boolean,
		onEditorUpdate: () => void,
	) {
		this.taskTracker = taskTracker;
		this.isHighlightEnabled = isHighlightEnabled;
		this.onEditorUpdate = onEditorUpdate;
	}

	public createExtension(): Extension {
		const getTrackedTask = this.taskTracker.getTrackedTask.bind(
			this.taskTracker,
		);
		const isHighlightEnabled = this.isHighlightEnabled.bind(this);
		const onEditorUpdate = this.onEditorUpdate.bind(this);

		return ViewPlugin.fromClass(
			class {
				public decorations: DecorationSet;

				constructor(view: EditorView) {
					this.decorations = buildDecorations(
						view,
						getTrackedTask(),
						isHighlightEnabled(),
					);
					onEditorUpdate();
				}

				update(update: ViewUpdate): void {
					this.decorations = buildDecorations(
						update.view,
						getTrackedTask(),
						isHighlightEnabled(),
					);
					if (update.selectionSet || update.docChanged) {
						onEditorUpdate();
					}
				}
			},
			{
				decorations: (value) => value.decorations,
			},
		);
	}
}
