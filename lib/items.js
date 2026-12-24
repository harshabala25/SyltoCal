export const ITEM_TYPES = ["Exam", "Project", "Assignment", "Quiz", "Presentation"];

// Dated items start checked; undated items start unchecked.
export function initItems(items) {
  return items.map((item) => ({ ...item, checked: item.date !== null }));
}

export function updateItem(items, id, patch) {
  return items.map((item) => {
    if (item.id !== id) return item;
    const next = { ...item, ...patch };
    if ("date" in patch) {
      // The user has looked at the date, so it no longer needs review.
      next.needsReview = false;
      // No date means it can't be exported; a newly added date checks it.
      if (next.date === null) next.checked = false;
      else if (item.date === null) next.checked = true;
    }
    return next;
  });
}

export function toggleItem(items, id) {
  return items.map((item) =>
    item.id === id && item.date !== null ? { ...item, checked: !item.checked } : item
  );
}

export function deleteItem(items, id) {
  return items.filter((item) => item.id !== id);
}

export function addItem(items, id) {
  return [
    ...items,
    { id, title: "New item", type: "Assignment", date: null, time: null, sourceText: "", needsReview: false, checked: false },
  ];
}

// Items that will be exported in Step F: checked and dated.
export function exportableItems(items) {
  return items.filter((item) => item.checked && item.date !== null);
}
