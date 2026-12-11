import { describe, expect, it } from "vitest";
import {
  boardReducer,
  initials,
  type Board,
  type BoardAction,
  type Person,
  type Task,
} from "./board";

const TEST_PEOPLE: Person[] = [
  { id: "alex", name: "Alex Morgan", initials: "AM", color: "violet" },
  { id: "sarah", name: "Sarah Chen", initials: "SC", color: "teal" },
  { id: "james", name: "James Wilson", initials: "JW", color: "blue" },
  { id: "maya", name: "Maya Patel", initials: "MP", color: "rose" },
];

function sampleBoard(): Board {
  return {
    columns: [
      { id: "backlog", title: "Backlog" },
      { id: "planned", title: "Ready to start" },
      { id: "in-progress", title: "In progress" },
      { id: "review", title: "In review" },
      { id: "done", title: "Done" },
    ],
    people: TEST_PEOPLE.map((person) => ({ ...person })),
    tasks: [
      { id: "task-1", title: "Explore the onboarding journey", details: "Map the first five minutes.", assigneeId: "sarah", columnId: "backlog" },
      { id: "task-2", title: "Build the component library", details: "Create consistent buttons.", assigneeId: "james", columnId: "planned" },
      { id: "task-3", title: "Design the workspace", details: "Bring the board to life.", assigneeId: "alex", columnId: "in-progress" },
      { id: "task-4", title: "Review the visual identity", details: "Check typography and color.", assigneeId: "maya", columnId: "review" },
      { id: "task-5", title: "Set the product direction", details: "A shared vision.", assigneeId: "alex", columnId: "done" },
    ],
  };
}

function newTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "new-task",
    title: "Prepare launch announcement",
    details: "Write a clear overview for the product release.",
    assigneeId: "alex",
    columnId: "backlog",
    ...overrides,
  };
}

function freezeBoard(board: Board): Board {
  board.columns.forEach(Object.freeze);
  board.tasks.forEach(Object.freeze);
  board.people.forEach(Object.freeze);
  Object.freeze(board.columns);
  Object.freeze(board.tasks);
  Object.freeze(board.people);
  return Object.freeze(board);
}

describe("initials", () => {
  it("extracts two-letter initials from multi-word and single-word names", () => {
    expect(initials("Alex Morgan")).toBe("AM");
    expect(initials("  Sarah   Jane   Chen ")).toBe("SC");
    expect(initials("maya")).toBe("MA");
  });

  it("handles empty, whitespace, and single-character names", () => {
    expect(initials("")).toBe("");
    expect(initials("   \t ")).toBe("");
    expect(initials("x")).toBe("X");
  });

  it("preserves astral Unicode code points without unpaired surrogates", () => {
    const multiWord = initials("𠮷野 家");
    expect(multiWord).toBe("𠮷家");
    expect(multiWord.isWellFormed()).toBe(true);

    const singleWord = initials("𐍈𐍉");
    expect(singleWord).toBe("𐍈𐍉");
    expect(singleWord.isWellFormed()).toBe(true);

    const singleChar = initials("𐍈");
    expect(singleChar).toBe("𐍈");
    expect(singleChar.isWellFormed()).toBe(true);
  });
});

describe("loading board", () => {
  it("replaces the board state from database data", () => {
    const empty: Board = { columns: [], tasks: [], people: [] };
    const loaded = sampleBoard();
    expect(boardReducer(empty, { type: "load", board: loaded })).toBe(loaded);
  });
});

describe("adding cards", () => {
  it("adds a card with its responsible person to the chosen column", () => {
    const board = sampleBoard();
    const task = newTask({ columnId: "review", assigneeId: "sarah" });
    const next = boardReducer(board, { type: "add-task", task });
    expect(next.tasks).toHaveLength(board.tasks.length + 1);
    expect(next.tasks.at(-1)).toEqual(task);
  });

  it("trims the title and details without altering internal whitespace", () => {
    const next = boardReducer(sampleBoard(), {
      type: "add-task",
      task: newTask({ title: "  Launch  checklist  ", details: "\nFirst line\nSecond line  " }),
    });
    expect(next.tasks.at(-1)).toMatchObject({
      title: "Launch  checklist", details: "First line\nSecond line",
    });
  });

  it("allows empty details", () => {
    const next = boardReducer(sampleBoard(), {
      type: "add-task", task: newTask({ details: "   " }),
    });
    expect(next.tasks.at(-1)?.details).toBe("");
  });

  it.each(["", "   ", "\n\t"])("rejects a blank title (%j)", (title) => {
    const board = sampleBoard();
    expect(boardReducer(board, { type: "add-task", task: newTask({ title }) })).toBe(board);
  });

  it("rejects a nonexistent destination column", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "add-task", task: newTask({ columnId: "missing" }),
    })).toBe(board);
  });

  it("requires a known responsible person", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "add-task", task: newTask({ assigneeId: "missing" }),
    })).toBe(board);
  });

  it("rejects duplicate card IDs", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "add-task", task: newTask({ id: board.tasks[0].id }),
    })).toBe(board);
  });

  it("copies the added card instead of keeping the caller's object", () => {
    const task = newTask();
    const next = boardReducer(sampleBoard(), { type: "add-task", task });
    task.title = "Changed outside reducer";
    expect(next.tasks.at(-1)?.title).toBe("Prepare launch announcement");
  });
});

describe("editing cards", () => {
  const edit = (overrides: Partial<Extract<BoardAction, { type: "edit-task" }>> = {}): BoardAction => ({
    type: "edit-task", taskId: "task-1", title: "Updated title", details: "Updated details", assigneeId: "james", ...overrides,
  });

  it("updates title, details, and assignee while keeping id and column", () => {
    const board = sampleBoard();
    const next = boardReducer(board, edit());
    expect(next.tasks[0]).toEqual({
      id: "task-1", title: "Updated title", details: "Updated details", assigneeId: "james", columnId: "backlog",
    });
    expect(next.tasks.slice(1)).toEqual(board.tasks.slice(1));
    expect(next.columns).toBe(board.columns);
  });

  it("trims the title and details and allows empty details", () => {
    const next = boardReducer(sampleBoard(), edit({ title: "  Spaced  ", details: "   " }));
    expect(next.tasks[0]).toMatchObject({ title: "Spaced", details: "" });
  });

  it.each([
    ["a blank title", { title: "  " }],
    ["an unknown card", { taskId: "missing" }],
    ["an unknown person", { assigneeId: "missing" }],
  ])("rejects %s", (_, overrides) => {
    const board = sampleBoard();
    expect(boardReducer(board, edit(overrides))).toBe(board);
  });
});

describe("deleting cards", () => {
  it("removes only the specified card", () => {
    const board = sampleBoard();
    const taskId = board.tasks[0].id;
    const next = boardReducer(board, { type: "delete-task", taskId });
    expect(next.tasks).toEqual(board.tasks.filter((task) => task.id !== taskId));
    expect(next.columns).toBe(board.columns);
  });

  it("leaves the board unchanged for an unknown card", () => {
    const board = sampleBoard();
    expect(boardReducer(board, { type: "delete-task", taskId: "missing" })).toBe(board);
  });

  it("allows a column to become empty while keeping all five columns", () => {
    let board = sampleBoard();
    for (const task of board.tasks.filter((task) => task.columnId === "done")) {
      board = boardReducer(board, { type: "delete-task", taskId: task.id });
    }
    expect(board.tasks.filter((task) => task.columnId === "done")).toHaveLength(0);
    expect(board.columns).toHaveLength(5);
  });
});

describe("moving cards", () => {
  it("moves a card to a different column and preserves its content and assignee", () => {
    const board = sampleBoard();
    const task = board.tasks[0];
    const next = boardReducer(board, {
      type: "move-task", taskId: task.id, columnId: "done",
    });
    expect(next.tasks.find((candidate) => candidate.id === task.id)).toEqual({ ...task, columnId: "done" });
    expect(next.tasks).toHaveLength(board.tasks.length);
    expect(next.columns).toBe(board.columns);
  });

  it("preserves the identity of cards that were not moved", () => {
    const board = sampleBoard();
    const next = boardReducer(board, {
      type: "move-task", taskId: board.tasks[0].id, columnId: "done",
    });
    expect(next.tasks[1]).toBe(board.tasks[1]);
  });

  it("does nothing when dropped back into the original column", () => {
    const board = sampleBoard();
    const task = board.tasks[0];
    expect(boardReducer(board, {
      type: "move-task", taskId: task.id, columnId: task.columnId,
    })).toBe(board);
  });

  it("does nothing when the destination column does not exist", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "move-task", taskId: board.tasks[0].id, columnId: "missing",
    })).toBe(board);
  });

  it("does nothing when the source card does not exist", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "move-task", taskId: "missing", columnId: "done",
    })).toBe(board);
  });

  it("allows a card to move through all five stages without duplication", () => {
    let board = sampleBoard();
    const taskId = board.tasks[0].id;
    for (const column of board.columns) {
      board = boardReducer(board, { type: "move-task", taskId, columnId: column.id });
      expect(board.tasks.find((task) => task.id === taskId)?.columnId).toBe(column.id);
      expect(board.tasks.filter((task) => task.id === taskId)).toHaveLength(1);
    }
  });
});

describe("renaming columns", () => {
  it("changes only the chosen column's name and keeps its fixed ID", () => {
    const board = sampleBoard();
    const next = boardReducer(board, {
      type: "rename-column", columnId: "backlog", title: "Ideas",
    });
    expect(next.columns[0]).toEqual({ id: "backlog", title: "Ideas" });
    expect(next.columns.slice(1)).toEqual(board.columns.slice(1));
    expect(next.tasks).toBe(board.tasks);
    expect(next.columns).toHaveLength(5);
  });

  it("trims the new column name", () => {
    const next = boardReducer(sampleBoard(), {
      type: "rename-column", columnId: "review", title: "  Quality assurance  ",
    });
    expect(next.columns.find((column) => column.id === "review")?.title).toBe("Quality assurance");
  });

  it.each(["", " \n "])("rejects a blank column name (%j)", (title) => {
    const board = sampleBoard();
    expect(boardReducer(board, { type: "rename-column", columnId: "backlog", title })).toBe(board);
  });

  it("does not create a sixth column when given an unknown ID", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "rename-column", columnId: "missing", title: "New column",
    })).toBe(board);
  });

  it("returns the original board when the name has not changed", () => {
    const board = sampleBoard();
    expect(boardReducer(board, {
      type: "rename-column", columnId: "backlog", title: " Backlog ",
    })).toBe(board);
  });
});

describe("state immutability", () => {
  it.each<BoardAction>([
    { type: "add-task", task: newTask() },
    { type: "edit-task", taskId: "task-1", title: "Edited", details: "", assigneeId: "maya" },
    { type: "delete-task", taskId: "task-1" },
    { type: "move-task", taskId: "task-1", columnId: "done" },
    { type: "rename-column", columnId: "backlog", title: "Ideas" },
  ])("does not mutate the input board for $type", (action) => {
    const board = freezeBoard(sampleBoard());
    const snapshot = structuredClone(board);
    expect(() => boardReducer(board, action)).not.toThrow();
    expect(board).toEqual(snapshot);
  });
});
