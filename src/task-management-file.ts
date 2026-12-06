import { TaskLine } from "./task-line";
import { Markdown } from "./markdown";

export class TaskManagementFile extends Markdown {
	public toIncremented(
		taskName: string,
		occurrence: number,
		expectedProgress?: string | null,
	): TaskManagementFile | null {
		const target = this.find(taskName, occurrence, expectedProgress);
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

	public find(
		taskName: string,
		occurrence: number,
		expectedProgress?: string | null,
	): { index: number; taskLine: TaskLine } | null {
		for (const match of this.matches(taskName)) {
			if (match.occurrence !== occurrence) continue;
			if (
				expectedProgress != null &&
				match.taskLine.progressText !== expectedProgress
			)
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
