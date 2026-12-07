import { redirect } from "next/navigation";
import { BoardView } from "@/components/board";
import { loadBoard } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const board = await loadBoard(supabase);
  const userName = board.people.find((person) => person.id === user.id)?.name ?? user.email ?? "Team member";
  return <BoardView initialBoard={board} userName={userName} />;
}
