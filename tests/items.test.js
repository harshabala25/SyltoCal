import { describe, it, expect } from "vitest";
import { initItems, updateItem, toggleItem, deleteItem, addItem, exportableItems, ITEM_TYPES } from "@/lib/items";

const base = [
  { id: "a", title: "Exam", type: "Exam", date: "2026-10-01", time: "09:00", sourceText: "x", needsReview: false },
  { id: "b", title: "Project", type: "Project", date: null, time: null, sourceText: "y", needsReview: true },
];

describe("items logic", () => {
  it("checks dated items and leaves undated unchecked", () => {
    const items = initItems(base);
    expect(items.map((i) => i.checked)).toEqual([true, false]);
  });

  it("does not mutate its input", () => {
    const items = initItems(base);
    const copy = JSON.parse(JSON.stringify(items));
    updateItem(items, "a", { title: "Changed" });
    toggleItem(items, "a");
    deleteItem(items, "a");
    addItem(items, "z");
    expect(items).toEqual(copy);
  });

  it("edits title, type and time", () => {
    const items = updateItem(initItems(base), "a", { title: "Final", type: "Quiz", time: "13:30" });
    expect(items[0]).toMatchObject({ title: "Final", type: "Quiz", time: "13:30" });
  });

  it("cannot check an undated item", () => {
    const items = toggleItem(initItems(base), "b");
    expect(items[1].checked).toBe(false);
  });

  it("toggles a dated item off and on", () => {
    let items = toggleItem(initItems(base), "a");
    expect(items[0].checked).toBe(false);
    items = toggleItem(items, "a");
    expect(items[0].checked).toBe(true);
  });

  it("checks an item and clears its review flag when a date is added", () => {
    const items = updateItem(initItems(base), "b", { date: "2026-11-05" });
    expect(items[1]).toMatchObject({ date: "2026-11-05", checked: true, needsReview: false });
  });

  it("unchecks an item when its date is removed", () => {
    const items = updateItem(initItems(base), "a", { date: null });
    expect(items[0].checked).toBe(false);
  });

  it("keeps a manual uncheck when the date is just changed", () => {
    let items = toggleItem(initItems(base), "a");
    items = updateItem(items, "a", { date: "2026-10-02" });
    expect(items[0].checked).toBe(false);
  });

  it("deletes an item", () => {
    expect(deleteItem(initItems(base), "a").map((i) => i.id)).toEqual(["b"]);
  });

  it("adds an undated, unchecked item with a valid type", () => {
    const items = addItem(initItems(base), "new1");
    const added = items[items.length - 1];
    expect(added).toMatchObject({ id: "new1", date: null, checked: false });
    expect(ITEM_TYPES).toContain(added.type);
  });

  it("exports only checked, dated items", () => {
    let items = addItem(initItems(base), "n");
    expect(exportableItems(items).map((i) => i.id)).toEqual(["a"]);
    items = toggleItem(items, "a");
    expect(exportableItems(items)).toEqual([]);
  });
});
