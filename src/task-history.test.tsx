import { within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, describe, expect, it } from "vitest";
import {
	IntervalTimerEventRecord,
	type IntervalTimerEventRecordType,
} from "./interval-timer-event-record";
import { cleanup, render } from "./render-preact";
import { TaskHistory } from "./task-history";

const event = (type: IntervalTimerEventRecordType, minutes: number) => {
	const record = IntervalTimerEventRecord.parse({
		type,
		occurredAt: new Date(2026, 0, 1, 0, minutes).toISOString(),
		state: "focus",
		task: { name: "Review", path: "Tasks.md" },
	});
	assert(record);
	return record;
};

describe("TaskHistory", () => {
	afterEach(cleanup);

	it("excludes pauses and unfinished runs", () => {
		const view = within(
			render(
				<TaskHistory
					events={[
						event("timer-started", 0),
						event("timer-paused", 10),
						event("timer-started", 30),
						event("interval-completed", 45),
						event("timer-started", 60),
						event("interval-skipped", 65),
						event("timer-started", 70),
					]}
				/>,
			),
		);
		expect(view.getAllByText("30m")).toHaveLength(2);
		expect(view.getByText("Completed")).toHaveTextContent("Completed1");
		expect(view.getByText("Skipped")).toHaveTextContent("Skipped1");
		expect(view.getByText("Paused (focus)")).not.toBeVisible();
	});

	it("positions focus periods on the daily timeline with gaps for pauses and breaks", () => {
		const view = within(
			render(
				<TaskHistory
					events={[
						event("timer-started", 540),
						event("timer-paused", 585),
						event("timer-started", 630),
						event("interval-completed", 720),
						event("timer-started", 810),
						event("interval-completed", 855),
					]}
				/>,
			),
		);
		expect(
			view.getByRole("img", { name: "Focus from 09:00 to 09:45" }),
		).toHaveStyle({ left: "37.5%", width: "3.125%" });
		expect(
			view.getByRole("img", { name: "Focus from 10:30 to 12:00" }),
		).toHaveStyle({ left: "43.75%", width: "6.25%" });
		expect(
			view.getByRole("img", { name: "Focus from 13:30 to 14:15" }),
		).toHaveStyle({ left: "56.25%", width: "3.125%" });
	});

	it("shows individual events when a day is expanded", async () => {
		const user = userEvent.setup();
		const view = within(
			render(
				<TaskHistory
					events={[
						event("timer-started", 0),
						event("timer-paused", 10),
					]}
				/>,
			),
		);
		await user.click(within(view.getByRole("group")).getByText("10m"));
		expect(view.getByText("Paused (focus)")).toBeVisible();
	});

	it("splits focus time at local midnight and shows the newest day first", () => {
		const view = within(
			render(
				<TaskHistory
					events={[
						event("timer-started", 1430),
						event("timer-reset", 1460),
					]}
				/>,
			),
		);
		expect(
			view.getByRole("img", { name: "Focus from 23:50 to 24:00" }),
		).toBeVisible();
		expect(
			view.getByRole("img", { name: "Focus from 00:00 to 00:20" }),
		).toHaveStyle({ left: "0%" });
		expect(view.getByText("24:00")).toBeVisible();
		expect(view.getByText("00:00")).toBeVisible();
		expect(
			view.getAllByText(/^[0-9]+m$/).map((el) => el.textContent),
		).toEqual(["30m", "20m", "10m"]);
	});
});
