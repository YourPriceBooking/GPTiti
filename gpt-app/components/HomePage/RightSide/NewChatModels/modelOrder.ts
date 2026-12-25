export function isModelOrder(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(id => typeof id === "string" && id.length > 0)
    && new Set(value).size === value.length;
}

// The live catalog owns availability. Saved IDs can only change the display
// order, and newly enabled models follow the existing choices.
export function orderedCards<T extends { id: string }>(cards: readonly T[], order: string[]): T[] {
  const remaining = new Map(cards.map(card => [card.id, card]));
  const result: T[] = [];
  for (const id of order) {
    const card = remaining.get(id);
    if (card) {
      result.push(card);
      remaining.delete(id);
    }
  }
  return result.concat([...remaining.values()]);
}

// Use the same destination for preview, drop animation and saved order.
// A vertical move advances one row at a time within the grabbed column.
// A diagonal move has no single axis, so only its two endpoints trade places.
export function modelCardSlot(index: number, from: number, to: number, columns: number) {
  if (index === from) return to;
  if (index < Math.min(from, to) || index > Math.max(from, to)) return index;

  const direction = Math.sign(to - from);
  if (Math.floor(from / columns) === Math.floor(to / columns)) return index - direction;
  if (from % columns === to % columns) {
    return index % columns === from % columns ? index - direction * columns : index;
  }
  return index === to ? from : index;
}

export function moveModelCard(ids: string[], from: number, to: number, columns: number) {
  const result = ids.slice();
  ids.forEach((id, index) => {
    result[modelCardSlot(index, from, to, columns)] = id;
  });
  return result;
}

// Preserve the slots of temporarily unavailable models across edits.
export function mergeModelOrder(saved: string[], visible: string[]) {
  const current = new Set(visible);
  let next = 0;
  const order = saved.map(id => current.has(id) ? visible[next++] : id);
  return order.concat(visible.slice(next));
}
