import { match } from "ts-pattern";
import type {
	IntervalTimerEventRecord,
	IntervalTimerEventRecordType,
} from "./interval-timer-event-record";

const eventLabel = (type: IntervalTimerEventRecordType): string =>
	match(type)
		.with("timer-started", () => "Started")
		.with("timer-paused", () => "Paused")
		.with("timer-reset", () => "Reset")
		.with("interval-completed", () => "Completed")
		.with("interval-skipped", () => "Skipped")
		.exhaustive();

type Day = {
	date: Date;
	focusMs: number;
	periods: { start: number; end: number }[];
	events: IntervalTimerEventRecord[];
};

const groupByDay = (events: IntervalTimerEventRecord[]) => {
	const days = new Map<number, Day>();
	const dayAt = (date: Date) => {
		const midnight = new Date(date);
		const key = midnight.setHours(0, 0, 0, 0);
		let day = days.get(key);
		if (!day) {
			day = { date: midnight, focusMs: 0, periods: [], events: [] };
			days.set(key, day);
		}
		return day;
	};

	let started: IntervalTimerEventRecord | null = null;
	for (const event of events) {
		const { occurredAt, state, type } = event;
		if (
			started &&
			event.task &&
			started.isFor(event.task) &&
			state === "focus" &&
			type !== "timer-started"
		) {
			let cursor = new Date(started.occurredAt);
			while (cursor < occurredAt) {
				const day = dayAt(cursor);
				const next = new Date(cursor);
				next.setHours(24, 0, 0, 0);
				const from = cursor.getTime();
				const end = Math.min(next.getTime(), occurredAt.getTime());
				day.periods.push({ start: from, end });
				day.focusMs += end - from;
				cursor = next;
			}
		}
		dayAt(occurredAt).events.push(event);
		started = type === "timer-started" && state === "focus" ? event : null;
	}
	return [...days.values()].reverse();
};

const duration = (ms: number) => {
	const minutes = Math.floor(ms / 60000);
	if (minutes === 0 && ms > 0) return "<1m";
	if (minutes < 60) return `${minutes}m`;
	return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

const clock = new Intl.DateTimeFormat(undefined, {
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

const minuteOfDay = (timestamp: number) => {
	const date = new Date(timestamp);
	return (
		date.getHours() * 60 +
		date.getMinutes() +
		date.getSeconds() / 60 +
		date.getMilliseconds() / 60000
	);
};

const Timeline = ({ periods }: { periods: Day["periods"] }) => (
	<span class="interval-timer-task-history-track">
		{periods.map(({ start, end }) => {
			const from = minuteOfDay(start);
			const to = minuteOfDay(end) || 1440;
			const endLabel = to === 1440 ? "24:00" : clock.format(end);
			return (
				<span
					key={start}
					role="img"
					aria-label={`Focus from ${clock.format(start)} to ${endLabel}`}
					title={`${clock.format(start)} – ${endLabel} · ${duration(end - start)}`}
					style={{
						left: `${(from / 1440) * 100}%`,
						width: `${(Math.max(0, to - from) / 1440) * 100}%`,
					}}
				/>
			);
		})}
	</span>
);

export const TaskHistory = ({
	events,
	showTasks = false,
}: {
	events: IntervalTimerEventRecord[];
	showTasks?: boolean;
}) => {
	const days = groupByDay(events);
	const total = days.reduce((sum, day) => sum + day.focusMs, 0);

	const completed = events.filter(
		(event) => event.type === "interval-completed",
	).length;
	const skipped = events.filter(
		(event) => event.type === "interval-skipped",
	).length;
	const date = new Intl.DateTimeFormat(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
	const time = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });
	return (
		<div class="interval-timer-task-history">
			<div class="interval-timer-task-history-stats">
				<span>
					Focus time<strong>{duration(total)}</strong>
				</span>
				<span>
					Completed<strong>{completed}</strong>
				</span>
				<span>
					Skipped<strong>{skipped}</strong>
				</span>
			</div>
			<div class="interval-timer-task-history-header">
				<strong>Focus timeline</strong>
				<div class="interval-timer-task-history-axis">
					<span>00:00</span>
					<span>06:00</span>
					<span>12:00</span>
					<span>18:00</span>
					<span>24:00</span>
				</div>
			</div>
			{days.map((day) => (
				<details key={day.date.getTime()}>
					<summary>
						<span>{date.format(day.date)}</span>
						<strong>{duration(day.focusMs)}</strong>
						<Timeline periods={day.periods} />
					</summary>
					{day.events.map((event) => (
						<div class="interval-timer-task-history-event">
							<time dateTime={event.occurredAt.toISOString()}>
								{time.format(event.occurredAt)}
							</time>
							<span>
								{eventLabel(event.type)} ({event.state})
								{showTasks && event.task && (
									<span class="interval-timer-task-history-name">
										{event.task.name}
										{event.task.occurrence > 1 &&
											` #${event.task.occurrence}`}
									</span>
								)}
							</span>
						</div>
					))}
				</details>
			))}
		</div>
	);
};
