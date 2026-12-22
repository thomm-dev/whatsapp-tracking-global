import { IntegrationError, type IntegrationSource } from "@/lib/errors";

function extractMessage(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;

  const record = body as Record<string, unknown>;
  const direct = record.message ?? record.error_user_msg ?? record.error_message;

  if (typeof direct === "string" && direct.trim()) return direct;

  const errors = record.errors;
  if (errors) {
    if (typeof errors === "string" && errors.trim()) return errors;
    if (Array.isArray(errors)) return errors.map(String).join(", ");
    if (typeof errors === "object") {
      return Object.entries(errors as Record<string, unknown>)
        .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.map(String).join(", ") : String(value)}`)
        .join("; ");
    }
  }

  const nested = record.error;
  if (typeof nested === "string" && nested.trim()) return nested;
  if (nested && typeof nested === "object") {
    const nestedMessage = (nested as Record<string, unknown>).message;
    if (typeof nestedMessage === "string" && nestedMessage.trim()) return nestedMessage;
  }

  return undefined;
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit,
  source: IntegrationSource,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "erro desconhecido";
    throw new IntegrationError(source, `Falha de rede: ${detail}`);
  }

  const raw = await response.text();
  let body: unknown = null;

  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      throw new IntegrationError(source, `Resposta inválida da API (HTTP ${response.status})`, response.status);
    }
  }

  if (!response.ok) {
    throw new IntegrationError(
      source,
      extractMessage(body) ?? `HTTP ${response.status}`,
      response.status,
    );
  }

  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;

    if (record.success === false) {
      throw new IntegrationError(source, extractMessage(body) ?? "A API retornou erro", response.status);
    }

    if (record.error) {
      throw new IntegrationError(source, extractMessage(body) ?? "A API retornou erro", response.status);
    }
  }

  return body as T;
}
