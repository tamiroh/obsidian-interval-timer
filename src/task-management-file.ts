import { TaskLine } from "./task-line";
import { Markdown } from "./markdown";

export type TaskLocator = {
	name: string;
	occurrence: number;
	progress: string | null;
};

export type TaskReference = TaskLocator & {
	path: string;
};

export class TaskManagementFile extends Markdown {
	public toIncremented(locator: TaskLocator): TaskManagementFile | null {
		const target = this.find(locator);
		if (target == null) {
			return null;
		}

		return new TaskManagementFile(
			this.lines
				.slice()
				.map((line, index) =>
					index === target.index
						? target.taskLine.toIncremented().toString()
						: line,
				)
				.join("\n"),
		);
	}

	public getOccurrence(taskName: string, lineIndex: number): number | null {
		for (const match of this.matches(taskName)) {
			if (match.index === lineIndex) return match.occurrence;
			if (match.index > lineIndex) break;
		}
		return null;
	}

	public find({
		name,
		occurrence,
		progress,
	}: TaskLocator): { index: number; taskLine: TaskLine } | null {
		for (const match of this.matches(name)) {
			if (match.occurrence !== occurrence) continue;
			if (progress != null && match.taskLine.progressText !== progress)
				return null;
			return match;
		}
		return null;
	}

	private *matches(taskName: string) {
		let occurrence = 0;
		for (const [index, line] of this.lines.entries()) {
			const taskLine = TaskLine.from(line);
			if (
				taskLine?.taskName === taskName &&
				!this.isLineInCodeBlock(index + 1)
			) {
				occurrence += 1;
				yield { index, taskLine, occurrence };
			}
		}
	}
}
