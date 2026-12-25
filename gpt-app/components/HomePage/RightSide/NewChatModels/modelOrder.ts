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

// Preserve the slots of temporarily unavailable models across edits.
export function mergeModelOrder(saved: string[], visible: string[]) {
  const current = new Set(visible);
  let next = 0;
  const order = saved.map(id => current.has(id) ? visible[next++] : id);
  return order.concat(visible.slice(next));
}
