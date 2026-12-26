export function cloneEditorState(value) {
  return JSON.parse(JSON.stringify(value));
}

export function getEditorHistoryAction(event, isMac = false) {
  if (!event || (!event.ctrlKey && !event.metaKey)) return null;
  if (isMac ? !event.metaKey : !event.ctrlKey) return null;

  const key = String(event.key ?? "").toLowerCase();
  if (key === "z") return event.shiftKey ? "redo" : "undo";
  if (!isMac && key === "y" && !event.shiftKey) return "redo";
  return null;
}

export function createEditorHistory(initialDraft, limit = 50) {
  let present = cloneEditorState(initialDraft);
  const past = [];
  const future = [];

  return {
    push(draft, cursor = null) {
      const next = cloneEditorState(draft);
      if (JSON.stringify(present) === JSON.stringify(next)) return false;
      past.push({ draft: cloneEditorState(present), cursor: null });
      present = next;
      if (past.length > limit) past.shift();
      future.length = 0;
      return true;
    },
    updateCurrent(draft) {
      present = cloneEditorState(draft);
    },
    undo(currentDraft, cursor = null) {
      if (past.length === 0) return null;
      future.push({ draft: cloneEditorState(present), cursor: cursor ? { ...cursor } : null });
      present = past.pop().draft;
      return { draft: cloneEditorState(present), cursor };
    },
    redo(currentDraft, cursor = null) {
      if (future.length === 0) return null;
      const target = future.pop();
      past.push({ draft: cloneEditorState(present), cursor: cursor ? { ...cursor } : null });
      present = target.draft;
      return { draft: cloneEditorState(present), cursor: target.cursor };
    },
    canUndo() {
      return past.length > 0;
    },
    canRedo() {
      return future.length > 0;
    },
  };
}
