import { assertSendPulseAuth, getEnv, type AppEnv } from "@/lib/env";
import { fetchJson } from "@/lib/http";
import type { SpEnvelope } from "@/lib/sendpulse/types";

interface TokenCache {
  token: string;
  expiresAt: number;
}

let tokenCache: TokenCache | undefined;

function apiRoot(env: AppEnv): string {
  return env.sendpulseApiBaseUrl.replace(/\/whatsapp\/?$/i, "").replace(/\/$/, "");
}

async function accessToken(env: AppEnv): Promise<string> {
  if (env.sendpulseApiKey) return env.sendpulseApiKey;

  const clientId = env.sendpulseClientId;
  const clientSecret = env.sendpulseClientSecret;

  if (!clientId || !clientSecret) {
    throw new Error("Credenciais OAuth da SendPulse ausentes");
  }

  if (tokenCache && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });

  const token = await fetchJson<{ access_token: string; expires_in: number }>(
    `${apiRoot(env)}/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    },
    "sendpulse",
  );

  if (!token.access_token) {
    throw new Error("A SendPulse não retornou access_token");
  }

  tokenCache = {
    token: token.access_token,
    expiresAt: Date.now() + (token.expires_in || 3600) * 1000,
  };

  return token.access_token;
}

async function authHeaders(env: AppEnv): Promise<Record<string, string>> {
  const token = await accessToken(env);

  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

export async function sendpulseRequest<T>(
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<T> {
  const env = getEnv();
  assertSendPulseAuth(env);

  const url = new URL(`${apiRoot(env)}/whatsapp${path}`);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const envelope = await fetchJson<SpEnvelope<T>>(
    url.toString(),
    { headers: await authHeaders(env) },
    "sendpulse",
  );

  return envelope.data;
}

export async function sendpulsePost<T>(path: string, body: unknown): Promise<T> {
  const env = getEnv();
  assertSendPulseAuth(env);

  const envelope = await fetchJson<SpEnvelope<T>>(
    `${apiRoot(env)}/whatsapp${path}`,
    {
      method: "POST",
      headers: await authHeaders(env),
      body: JSON.stringify(body),
    },
    "sendpulse",
  );

  return envelope.data;
}
