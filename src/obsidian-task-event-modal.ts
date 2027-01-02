import { type App, Modal, Notice } from "obsidian";
import { h, render } from "preact";
import type { EventStore } from "./event-store";
import type { IntervalTimerEventRecord } from "./interval-timer-event-record";
import { TaskHistory } from "./task-history";
import type { TaskReference } from "./obsidian-task-tracker";

export class TaskEventModal extends Modal {
	private readonly target: TaskReference | string;

	private readonly eventStore: EventStore<IntervalTimerEventRecord>;

	constructor(
		app: App,
		target: TaskReference | string,
		eventStore: EventStore<IntervalTimerEventRecord>,
	) {
		super(app);
		this.target = target;
		this.eventStore = eventStore;
	}

	public override onOpen(): void {
		const target = this.target;
		const isNote = typeof target === "string";
		this.setTitle(`Timer events: ${isNote ? target : target.name}`);
		this.eventStore
			.find()
			.then((records) => {
				const events = records.filter((record) =>
					isNote
						? record.task?.path === target
						: record.isFor(target),
				);
				if (events.length === 0) {
					this.contentEl.createEl("p", {
						text: "No timer events found.",
					});
					return;
				}
				render(
					h(TaskHistory, { events, showTasks: isNote }),
					this.contentEl,
				);
			})
			.catch((error: unknown) => {
				console.error(
					"Interval Timer: failed to load timer events.",
					error,
				);
				this.close();
				new Notice("Failed to load timer events.");
			});
	}

	public override onClose(): void {
		render(null, this.contentEl);
		this.contentEl.empty();
	}
}
