import { type App, Modal, Notice } from "obsidian";
import { h, render } from "preact";
import type { EventStore } from "./event-store";
import type { IntervalTimerEventRecord } from "./interval-timer-event-record";
import { TaskHistory } from "./task-history";
import type { TaskReference } from "./obsidian-task-tracker";

export class TaskEventModal extends Modal {
	private readonly task: TaskReference;

	private readonly eventStore: EventStore<IntervalTimerEventRecord>;

	constructor(
		app: App,
		task: TaskReference,
		eventStore: EventStore<IntervalTimerEventRecord>,
	) {
		super(app);
		this.task = task;
		this.eventStore = eventStore;
	}

	public override onOpen(): void {
		this.setTitle(`Timer events: ${this.task.name}`);
		this.eventStore
			.find()
			.then((records) => {
				const events = records.filter((record) =>
					record.isFor(this.task),
				);
				if (events.length === 0) {
					this.contentEl.createEl("p", {
						text: "No timer events found.",
					});
					return;
				}
				render(h(TaskHistory, { events }), this.contentEl);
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
