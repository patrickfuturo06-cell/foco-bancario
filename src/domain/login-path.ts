const studyPage = /^\/(?:|bloco(?:\/[a-zA-Z0-9_-]+)?|estudar|trilhas|professor|progresso|questoes|revisao|scanner)$/;

export function loginDestination(next: string | null) {
  if (!next || !studyPage.test(next.split(/[?#]/, 1)[0])) return "/";
  return next;
}
