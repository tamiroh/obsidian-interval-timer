import { assert, describe, expect, it } from "vitest";
import { IntervalTimerEventRecord } from "./interval-timer-event-record";

describe("IntervalTimerEventRecord", () => {
	const task = {
		name: "Review",
		path: "Tasks.md",
		occurrence: 2,
		progress: "0/3",
	};
	const event = {
		occurredAt: "2026-01-01T00:00:00.000Z",
		type: "interval-completed",
		state: "focus",
		task,
	};

	it("keeps the same task's history across progress changes", () => {
		const record = IntervalTimerEventRecord.parse(event);
		assert(record);
		expect(record.toJSON()).toStrictEqual(event);
		expect(record.isFor({ ...task, progress: "1/3" })).toBe(true);
		expect(record.isFor({ ...task, occurrence: 1 })).toBe(false);
		expect(record.isFor({ ...task, path: "Other.md" })).toBe(false);
		expect(record.isFor({ ...task, name: "Write" })).toBe(false);
	});

	it("assigns legacy events to the first occurrence only", () => {
		const record = IntervalTimerEventRecord.parse({
			...event,
			task: { name: task.name, path: task.path },
		});
		assert(record);
		expect(record.isFor({ ...task, occurrence: 1 })).toBe(true);
		expect(record.isFor(task)).toBe(false);
	});
});
