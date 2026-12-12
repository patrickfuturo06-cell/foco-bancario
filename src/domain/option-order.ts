/** Índices originais em ordem de exibição. Mesma sessão e questão, mesmo gabarito visual. */
export function optionOrder(sessionId: string, questionId: string): number[] {
  let hash = 2166136261;
  for (const char of `${sessionId}\0${questionId}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  }

  // Fisher-Yates com as 5! permutações indexadas pelo hash.
  const order = [0, 1, 2, 3, 4];
  for (let size = order.length; size > 1; size--) {
    const j = hash % size;
    [order[size - 1], order[j]] = [order[j], order[size - 1]];
    hash = Math.floor(hash / size);
  }
  return order;
}
