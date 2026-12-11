import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadBoard } from "./data";

type QueryResult = { data: unknown[] | null; error: unknown };

function mockSupabase(results: Record<"board_columns" | "tasks" | "profiles", QueryResult>): SupabaseClient {
  return {
    from(table: "board_columns" | "tasks" | "profiles") {
      return {
        select() {
          return {
            order: async () => results[table],
          };
        },
      };
    },
  } as unknown as SupabaseClient;
}

describe("loadBoard", () => {
  it("maps columns, tasks, and profiles into a Board", async () => {
    const supabase = mockSupabase({
      board_columns: {
        data: [
          { id: "backlog", title: "Backlog" },
          { id: "done", title: "Done" },
        ],
        error: null,
      },
      tasks: {
        data: [
          {
            id: "task-1",
            title: "Ship release",
            details: "Verify checklist.",
            assignee_id: "user-1",
            column_id: "backlog",
          },
        ],
        error: null,
      },
      profiles: {
        data: [
          { id: "user-1", full_name: "Alex Morgan", color: "violet" },
          { id: "user-2", full_name: "Sarah", color: "rose" },
        ],
        error: null,
      },
    });

    await expect(loadBoard(supabase)).resolves.toEqual({
      columns: [
        { id: "backlog", title: "Backlog" },
        { id: "done", title: "Done" },
      ],
      tasks: [
        {
          id: "task-1",
          title: "Ship release",
          details: "Verify checklist.",
          assigneeId: "user-1",
          columnId: "backlog",
        },
      ],
      people: [
        { id: "user-1", name: "Alex Morgan", initials: "AM", color: "violet" },
        { id: "user-2", name: "Sarah", initials: "SA", color: "rose" },
      ],
    });
  });

  it("handles empty tasks and profiles arrays", async () => {
    const supabase = mockSupabase({
      board_columns: { data: [{ id: "backlog", title: "Backlog" }], error: null },
      tasks: { data: [], error: null },
      profiles: { data: [], error: null },
    });

    await expect(loadBoard(supabase)).resolves.toEqual({
      columns: [{ id: "backlog", title: "Backlog" }],
      tasks: [],
      people: [],
    });
  });

  it.each(["board_columns", "tasks", "profiles"] as const)(
    "propagates errors from %s query",
    async (failingTable) => {
      const dbError = new Error(`failed on ${failingTable}`);
      const results: Record<"board_columns" | "tasks" | "profiles", QueryResult> = {
        board_columns: { data: [], error: null },
        tasks: { data: [], error: null },
        profiles: { data: [], error: null },
      };
      results[failingTable] = { data: null, error: dbError };

      await expect(loadBoard(mockSupabase(results))).rejects.toBe(dbError);
    },
  );
});
