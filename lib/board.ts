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
export type Board = { columns: Column[]; tasks: Task[] };

export type BoardAction =
  | { type: "add-task"; task: Task }
  | { type: "edit-task"; taskId: string; title: string; details: string; assigneeId: string }
  | { type: "delete-task"; taskId: string }
  | { type: "move-task"; taskId: string; columnId: string }
  | { type: "rename-column"; columnId: string; title: string };

export const PEOPLE: Person[] = [
  { id: "alex", name: "Alex Morgan", initials: "AM", color: "violet" },
  { id: "sarah", name: "Sarah Chen", initials: "SC", color: "teal" },
  { id: "james", name: "James Wilson", initials: "JW", color: "blue" },
  { id: "maya", name: "Maya Patel", initials: "MP", color: "rose" },
];

const INITIAL_COLUMNS: Column[] = [
  { id: "backlog", title: "Backlog" },
  { id: "planned", title: "Ready to start" },
  { id: "in-progress", title: "In progress" },
  { id: "review", title: "In review" },
  { id: "done", title: "Done" },
];

const INITIAL_TASKS: Task[] = [
  {
    id: "task-1",
    title: "Explore the onboarding journey",
    details: "Map the first five minutes and find opportunities to make every step feel effortless.",
    assigneeId: "sarah",
    columnId: "backlog",
  },
  {
    id: "task-2",
    title: "Define our product voice",
    details: "Bring clarity and personality to the words people see across the product.",
    assigneeId: "maya",
    columnId: "backlog",
  },
  {
    id: "task-3",
    title: "Research customer workflows",
    details: "Gather feedback from early customers to understand how their teams work best.",
    assigneeId: "alex",
    columnId: "backlog",
  },
  {
    id: "task-4",
    title: "Build the component library",
    details: "Create a consistent foundation of buttons, inputs, and navigation patterns.",
    assigneeId: "james",
    columnId: "planned",
  },
  {
    id: "task-5",
    title: "Plan the launch story",
    details: "Shape a compelling narrative that connects the product to the people it is built for.",
    assigneeId: "maya",
    columnId: "planned",
  },
  {
    id: "task-6",
    title: "Design the workspace",
    details: "Bring the core board experience to life with a focused, intuitive layout.",
    assigneeId: "sarah",
    columnId: "in-progress",
  },
  {
    id: "task-7",
    title: "Develop the landing page",
    details: "Turn the approved designs into a fast, responsive first impression.",
    assigneeId: "james",
    columnId: "in-progress",
  },
  {
    id: "task-8",
    title: "Prepare the launch checklist",
    details: "Align the team on the final details, from quality checks to release communications.",
    assigneeId: "alex",
    columnId: "in-progress",
  },
  {
    id: "task-9",
    title: "Review the visual identity",
    details: "Check typography, color, and brand elements for a cohesive look across every touchpoint.",
    assigneeId: "maya",
    columnId: "review",
  },
  {
    id: "task-10",
    title: "Test the mobile experience",
    details: "Walk through the key flows on smaller screens and capture any rough edges.",
    assigneeId: "james",
    columnId: "review",
  },
  {
    id: "task-11",
    title: "Set the product direction",
    details: "A shared vision for a calmer, clearer way to move meaningful work forward.",
    assigneeId: "alex",
    columnId: "done",
  },
  {
    id: "task-12",
    title: "Meet our first customers",
    details: "Completed discovery conversations with the teams helping us shape what comes next.",
    assigneeId: "sarah",
    columnId: "done",
  },
];

export function createInitialBoard(): Board {
  return {
    columns: INITIAL_COLUMNS.map((column) => ({ ...column })),
    tasks: INITIAL_TASKS.map((task) => ({ ...task })),
  };
}

export function boardReducer(state: Board, action: BoardAction): Board {
  switch (action.type) {
    case "add-task": {
      const title = action.task.title.trim();
      if (
        !title ||
        !state.columns.some((column) => column.id === action.task.columnId) ||
        !PEOPLE.some((person) => person.id === action.task.assigneeId) ||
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
        !PEOPLE.some((person) => person.id === action.assigneeId)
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
