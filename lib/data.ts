import type { SupabaseClient } from "@supabase/supabase-js";
import { initials, type Board } from "./board";

export async function loadBoard(supabase: SupabaseClient): Promise<Board> {
  const [columns, tasks, people] = await Promise.all([
    supabase.from("board_columns").select("id, title").order("position"),
    supabase.from("tasks").select("id, title, details, assignee_id, column_id").order("created_at"),
    supabase.from("profiles").select("id, full_name, color").order("full_name"),
  ]);
  if (columns.error) throw columns.error;
  if (tasks.error) throw tasks.error;
  if (people.error) throw people.error;
  return {
    columns: columns.data,
    tasks: tasks.data.map((task) => ({
      id: task.id, title: task.title, details: task.details, assigneeId: task.assignee_id, columnId: task.column_id,
    })),
    people: people.data.map((person) => ({
      id: person.id, name: person.full_name, initials: initials(person.full_name), color: person.color,
    })),
  };
}
