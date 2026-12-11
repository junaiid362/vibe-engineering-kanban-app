"use client";

import { useMemo, useReducer, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DragDropProvider, useDraggable, useDroppable } from "@dnd-kit/react";
import { Check, ChevronDown, GripVertical, LayoutGrid, Layers, LogOut, Moon, Plus, Sun, Trash2, Pencil, X } from "lucide-react";
import { useTheme } from "@/components/use-theme";
import { boardReducer, type Board, type Column, type Person, type Task } from "@/lib/board";
import { loadBoard } from "@/lib/data";
import { createClient } from "@/lib/supabase/client";

function fallbackPerson(id: string): Person {
  return { id, name: "Team member", initials: "TM", color: "violet" };
}

function Avatar({ person, small = false }: { person: Person; small?: boolean }) {
  return <span className={`avatar${small ? " avatar-small" : ""}`} data-color={person.color} title={person.name}>{person.initials}</span>;
}

function TaskCard({ task, person, onEdit, onDelete }: { task: Task; person: Person; onEdit: (task: Task) => void; onDelete: (id: string) => void }) {
  const { ref, handleRef, isDragging } = useDraggable({ id: task.id });
  return (
    <article ref={ref} className="task-card" data-dragging={isDragging} data-testid="task-card">
      <div className="task-title-row"><h3>{task.title}</h3><button type="button" ref={handleRef} className="drag-handle icon-button" aria-label={`Move ${task.title}`} title="Drag to another column. Or press Space, use arrow keys, and press Space to drop."><GripVertical size={17} aria-hidden="true" /></button></div>
      {task.details && <p className="task-details">{task.details}</p>}
      <div className="task-footer"><span className="assignee"><Avatar person={person} small /><span>{person.name}</span></span><span className="task-actions"><button type="button" className="edit-task icon-button" aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)} title="Edit task"><Pencil size={15} aria-hidden="true" /></button><button type="button" className="delete-task icon-button" aria-label={`Delete ${task.title}`} onClick={() => onDelete(task.id)} title="Delete task"><Trash2 size={15} aria-hidden="true" /></button></span></div>
    </article>
  );
}

function BoardColumn({ column, tasks, people, onAdd, onEdit, onDelete, onRename }: {
  column: Column; tasks: Task[]; people: Person[]; onAdd: (columnId: string) => void;
  onEdit: (task: Task) => void; onDelete: (id: string) => void; onRename: (id: string, title: string) => void;
}) {
  const { ref, isDropTarget } = useDroppable({ id: column.id });
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(column.title);
  const finished = useRef(false);
  function finishRename() {
    if (finished.current) return;
    finished.current = true;
    if (draft.trim()) onRename(column.id, draft);
    setRenaming(false);
  }
  return (
    <section ref={ref} className={`column${isDropTarget ? " column-drop-active" : ""}`} data-column={column.id} data-testid={`column-${column.id}`} aria-label={`${column.title} column`}>
      <div className="column-heading">
        <span className="column-indicator" aria-hidden="true">{column.id === "done" && <Check size={11} strokeWidth={3} />}</span>
        {renaming ? <input className="column-rename-input" aria-label="Column name" value={draft} maxLength={32} autoFocus onFocus={(event) => event.currentTarget.select()} onChange={(event) => setDraft(event.target.value)} onBlur={finishRename} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); finishRename(); }
          if (event.key === "Escape") { event.preventDefault(); finished.current = true; setRenaming(false); }
        }} /> : <button type="button" className="column-title-button" aria-label={`Rename ${column.title} column`} title="Click to rename column" onClick={() => { finished.current = false; setDraft(column.title); setRenaming(true); }}>{column.title}</button>}
        <span className="column-count" aria-label={`${tasks.length} tasks`}>{tasks.length}</span>
        <button type="button" className="column-add icon-button" aria-label={`Add card to ${column.title}`} onClick={() => onAdd(column.id)}><Plus size={17} aria-hidden="true" /></button>
      </div>
      <div className="task-list" data-testid={`task-list-${column.id}`}>
        {tasks.map((task) => <TaskCard key={task.id} task={task} person={people.find((person) => person.id === task.assigneeId) ?? fallbackPerson(task.assigneeId)} onEdit={onEdit} onDelete={onDelete} />)}
        {tasks.length === 0 && <div className="empty-column"><Layers size={24} strokeWidth={1.5} aria-hidden="true" /><p>A little room for what&apos;s next.</p><span>Drop a task here or add a new one.</span></div>}
        <button type="button" className="add-card-button" aria-label={`Add card to ${column.title}`} onClick={() => onAdd(column.id)}><Plus size={16} aria-hidden="true" /> Add task</button>
      </div>
    </section>
  );
}

export function BoardView({ initialBoard, userName }: { initialBoard: Board; userName: string }) {
  const [board, dispatch] = useReducer(boardReducer, initialBoard);
  const [theme, toggleTheme] = useTheme();
  const [activeColumn, setActiveColumn] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [saveError, setSaveError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  async function sync(work: PromiseLike<{ error: unknown }>) {
    setSaveError("");
    try {
      const { error } = await work;
      if (!error) return;
    } catch {
      // Fall through to rollback and visible error alert.
    }
    try {
      dispatch({ type: "load", board: await loadBoard(supabase) });
    } catch {
      // Keep current state if refresh fails while offline.
    }
    const message = "Could not save your change. Please try again.";
    setSaveError(message);
    setAnnouncement(message);
  }

  function openTask(columnId: string, task?: Task) {
    setActiveColumn(columnId);
    setEditingId(task?.id ?? null);
    const form = formRef.current;
    if (!form) return;
    form.reset();
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
    field("title")?.setCustomValidity("");
    if (task) {
      const titleField = field("title");
      const detailsField = field("details");
      const assigneeField = field("assignee");
      if (titleField) titleField.value = task.title;
      if (detailsField) detailsField.value = task.details;
      if (assigneeField) assigneeField.value = task.assigneeId;
    }
    dialogRef.current?.showModal();
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const titleInput = event.currentTarget.elements.namedItem("title") as HTMLInputElement | null;
    if (!title) { titleInput?.setCustomValidity("Please give your task a title."); titleInput?.reportValidity(); return; }
    const details = String(data.get("details") ?? "").trim();
    const assigneeId = String(data.get("assignee") ?? "");
    if (editingId) {
      dispatch({ type: "edit-task", taskId: editingId, title, details, assigneeId });
      setAnnouncement(`${title} updated.`);
      void sync(supabase.from("tasks").update({ title, details, assignee_id: assigneeId }).eq("id", editingId));
    } else if (activeColumn) {
      const id = crypto.randomUUID();
      dispatch({ type: "add-task", task: { id, title, details, assigneeId, columnId: activeColumn } });
      setAnnouncement(`${title} added.`);
      void sync(supabase.from("tasks").insert({ id, title, details, assignee_id: assigneeId, column_id: activeColumn }));
    }
    dialogRef.current?.close();
  }

  function deleteTask(taskId: string) {
    const task = board.tasks.find((candidate) => candidate.id === taskId);
    if (!task) return;
    dispatch({ type: "delete-task", taskId });
    setAnnouncement(`${task.title} deleted.`);
    void sync(supabase.from("tasks").delete().eq("id", taskId));
  }

  function moveTask(taskId: string, columnId: string) {
    const task = board.tasks.find((candidate) => candidate.id === taskId);
    if (!task || task.columnId === columnId) return;
    dispatch({ type: "move-task", taskId, columnId });
    setAnnouncement(`Task moved to ${board.columns.find((column) => column.id === columnId)?.title ?? columnId}.`);
    void sync(supabase.from("tasks").update({ column_id: columnId }).eq("id", taskId));
  }

  function renameColumn(columnId: string, title: string) {
    const trimmed = title.trim();
    const column = board.columns.find((candidate) => candidate.id === columnId);
    if (!trimmed || !column || column.title === trimmed) return;
    dispatch({ type: "rename-column", columnId, title: trimmed });
    void sync(supabase.from("board_columns").update({ title: trimmed }).eq("id", columnId));
  }

  async function signOut() {
    await supabase.auth.signOut({ scope: "local" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="workspace" data-theme={theme}>
      <a className="skip-link" href="#board">Skip to board</a>
      <aside className="rail" aria-label="Workspace navigation">
        <div className="monogram" aria-label="Meridian"><svg width="27" height="27" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4 25V7h5l7 11L23 7h5v18h-6V16l-6 9-6-9v9H4Z" fill="currentColor" /></svg></div>
        <div className="rail-line" /><a className="rail-board-icon" href="#board" aria-label="Project board" aria-current="page" title="Project board"><LayoutGrid size={21} aria-hidden="true" /></a><span className="rail-caption">BOARD</span>
        <div className="rail-bottom"><span className="workspace-mark" title="Meridian workspace">M</span></div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="brand-lockup"><span className="brand-name">meridian<span className="brand-dot">.</span></span><span className="brand-divider" /><span className="workspace-name">Team workspace</span></div>
          <div className="topbar-actions">
            <span className="user-pill" title={userName}>{userName}</span>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>{theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}<span className="theme-label">{theme === "light" ? "Dark" : "Light"}</span></button>
            <button type="button" className="theme-toggle" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17} aria-hidden="true" /><span className="theme-label">Sign out</span></button>
          </div>
        </header>
        <main id="board" tabIndex={-1}>
          <div className="board-heading"><div className="board-intro"><p className="eyebrow"><span className="eyebrow-line" /> A CLEARER WAY FORWARD</p><h1 aria-label="Product launch">Product launch<span className="heading-dot" aria-hidden="true">.</span></h1><p className="board-description">Big ideas, small steps. Let&apos;s make something great.</p></div><div className="board-heading-actions"><div className="team-summary"><div className="avatar-stack">{board.people.map((person) => <Avatar key={person.id} person={person} />)}</div><span>One team. Shared momentum.</span></div><button type="button" className="button-primary new-task-button" onClick={() => { const first = board.columns[0]?.id; if (first) openTask(first); }}><Plus size={19} aria-hidden="true" /> Add task</button></div></div>
          <div className="board-toolbar"><div className="board-tab"><LayoutGrid size={16} aria-hidden="true" /><span>Board</span><span className="total-count">{board.tasks.length}</span></div><p className="board-note"><GripVertical size={14} aria-hidden="true" /> Drag tasks to keep things moving</p></div>
          {saveError && (
            <div className="board-alert" role="alert">
              <span>{saveError}</span>
              <button type="button" className="board-alert-dismiss" aria-label="Dismiss error" onClick={() => setSaveError("")}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          )}
          <DragDropProvider onDragEnd={(event) => {
            if (event.canceled) return;
            const { source, target } = event.operation;
            if (source && target) moveTask(String(source.id), String(target.id));
          }}>
            <div className="board-area" aria-label="Kanban board" tabIndex={0}><div className="columns">{board.columns.map((column) => <BoardColumn key={column.id} column={column} tasks={board.tasks.filter((task) => task.columnId === column.id)} people={board.people} onAdd={openTask} onEdit={(task) => openTask(task.columnId, task)} onDelete={deleteTask} onRename={renameColumn} />)}</div></div>
          </DragDropProvider>
          <footer className="workspace-footer"><span>A little structure. A lot of possibility.</span><span className="keyboard-hint">Move with your keyboard: <kbd>Space</kbd> to pick up, arrow keys to move, <kbd>Space</kbd> to drop.</span></footer>
        </main>
      </div>
      <dialog ref={dialogRef} className="task-dialog" aria-labelledby="task-dialog-title" onClose={() => setActiveColumn(null)} onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const first = event.currentTarget.querySelector<HTMLButtonElement>(".dialog-close");
        const last = event.currentTarget.querySelector<HTMLButtonElement>('button[type="submit"]');
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }} onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
      }}>
        <div className="dialog-heading"><div><p className="dialog-kicker">{editingId ? "REFINE THE DETAILS" : "MAKE THE NEXT MOVE"}</p><h2 id="task-dialog-title">{editingId ? "Edit task" : "New task"}</h2></div><button type="button" className="dialog-close icon-button" aria-label="Close dialog" onClick={() => dialogRef.current?.close()}><X size={21} aria-hidden="true" /></button></div>
        <p className="dialog-description">A small step toward something great. {editingId ? "Editing in" : "Adding to"} <strong>{board.columns.find((column) => column.id === activeColumn)?.title}</strong>.</p>
        <form ref={formRef} className="task-form" onSubmit={saveTask}>
          <div className="field"><label htmlFor="task-title">Task title <span className="required-mark" aria-hidden="true">*</span></label><input id="task-title" name="title" placeholder="What needs to happen?" maxLength={120} required autoFocus onInput={(event) => event.currentTarget.setCustomValidity("")} /></div>
          <div className="field"><div className="field-label-row"><label htmlFor="task-details">Details</label><span className="field-hint">Optional</span></div><textarea id="task-details" name="details" placeholder="A little context goes a long way..." maxLength={2000} rows={4} /></div>
          <div className="field"><label htmlFor="task-assignee">Responsible person <span className="required-mark" aria-hidden="true">*</span></label><div className="select-wrap"><select id="task-assignee" name="assignee" required defaultValue=""><option value="" disabled>Choose a teammate</option>{board.people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select><ChevronDown size={17} aria-hidden="true" /></div></div>
          <div className="dialog-footer"><button type="button" className="button-secondary" onClick={() => dialogRef.current?.close()}>Cancel</button><button type="submit" className="button-primary">{editingId ? <><Check size={17} aria-hidden="true" /> Save changes</> : <><Plus size={17} aria-hidden="true" /> Create task</>}</button></div>
        </form>
      </dialog>
      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
    </div>
  );
}
