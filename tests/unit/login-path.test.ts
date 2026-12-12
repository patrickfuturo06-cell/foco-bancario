import { it, expect } from "vitest";
import { loginDestination } from "@/domain/login-path";

it.each(["https://example.org", "//example.org", "/login?next=/login", "/%6Cogin", "/\\example.org", "/%2Fexample.org", "/api/health", "/../login", "/bloco/../../login"])("volta ao início se o destino for inválido %s", path => {
  expect(loginDestination(path)).toBe("/");
});

it.each(["/bloco?id=123#inicio", "/estudar?aba=edital", "/trilhas", "/professor", "/bloco/abc"])("retoma a página %s", path => {
  expect(loginDestination(path)).toBe(path);
});
