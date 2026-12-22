export type IntegrationSource = "sendpulse" | "meta" | "lp" | "config" | "app";

export class IntegrationError extends Error {
  readonly source: IntegrationSource;
  readonly upstreamStatus?: number;

  constructor(source: IntegrationSource, message: string, upstreamStatus?: number) {
    super(message);
    this.name = "IntegrationError";
    this.source = source;
    this.upstreamStatus = upstreamStatus;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Erro desconhecido";
}

export function errorResponse(error: unknown): { payload: { error: { source: IntegrationSource; message: string } }; status: number } {
  if (error instanceof IntegrationError) {
    return {
      payload: { error: { source: error.source, message: error.message } },
      status: error.source === "config" ? 500 : 502,
    };
  }

  return {
    payload: { error: { source: "app", message: errorMessage(error) } },
    status: 500,
  };
}
