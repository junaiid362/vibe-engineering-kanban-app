export type Person = {
  id: string;
  name: string;
  initials: string;
  color: string;
};

export type Task = {
  id: string;
  title: string;
  details: string;
  assigneeId: string;
  columnId: string;
};

export type Column = { id: string; title: string };
export type Board = { columns: Column[]; tasks: Task[]; people: Person[] };

export type BoardAction =
  | { type: "load"; board: Board }
  | { type: "add-task"; task: Task }
  | { type: "edit-task"; taskId: string; title: string; details: string; assigneeId: string }
  | { type: "delete-task"; taskId: string }
  | { type: "move-task"; taskId: string; columnId: string }
  | { type: "rename-column"; columnId: string; title: string };

export function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const words = trimmed.split(/\s+/);
  const first = Array.from(words[0]);
  const last = Array.from(words.at(-1)!);
  const letters = words.length > 1 ? first[0] + last[0] : first.slice(0, 2).join("");
  return letters.toUpperCase();
}

export function boardReducer(state: Board, action: BoardAction): Board {
  switch (action.type) {
    case "load":
      return action.board;
    case "add-task": {
      const title = action.task.title.trim();
      if (
        !title ||
        !state.columns.some((column) => column.id === action.task.columnId) ||
        !state.people.some((person) => person.id === action.task.assigneeId) ||
        state.tasks.some((task) => task.id === action.task.id)
      ) {
        return state;
      }
      return {
        ...state,
        tasks: [
          ...state.tasks,
          { ...action.task, title, details: action.task.details.trim() },
        ],
      };
    }
    case "edit-task": {
      const title = action.title.trim();
      if (
        !title ||
        !state.tasks.some((task) => task.id === action.taskId) ||
        !state.people.some((person) => person.id === action.assigneeId)
      ) {
        return state;
      }
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId
            ? { ...task, title, details: action.details.trim(), assigneeId: action.assigneeId }
            : task,
        ),
      };
    }
    case "delete-task": {
      if (!state.tasks.some((task) => task.id === action.taskId)) return state;
      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.taskId),
      };
    }
    case "move-task": {
      const task = state.tasks.find((task) => task.id === action.taskId);
      if (
        !task ||
        task.columnId === action.columnId ||
        !state.columns.some((column) => column.id === action.columnId)
      ) {
        return state;
      }
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.taskId ? { ...task, columnId: action.columnId } : task,
        ),
      };
    }
    case "rename-column": {
      const title = action.title.trim();
      const column = state.columns.find((column) => column.id === action.columnId);
      if (!title || !column || column.title === title) return state;
      return {
        ...state,
        columns: state.columns.map((column) =>
          column.id === action.columnId ? { ...column, title } : column,
        ),
      };
    }
  }
}
