// netlify/edge-functions/gb-only.ts
import type { Config, Context } from "@netlify/edge-functions";

const ALLOWED_COUNTRIES = new Set(["GB"]);

export default async (request: Request, context: Context) => {
  const country = context.geo?.country?.code;

  // Fail closed in production if geo metadata is missing; adjust if you need monitoring/bot exceptions
  if (!country || !ALLOWED_COUNTRIES.has(country)) {
    return new Response("Access restricted to the United Kingdom.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return context.next();
};

export const config: Config = {
  path: ["/.netlify/functions/agentcore"],
};
