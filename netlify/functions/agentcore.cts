import {
  BedrockAgentCoreClient,
  InvokeHarnessCommand,
  InvokeHarnessStreamOutput,
} from "@aws-sdk/client-bedrock-agentcore";
import type { Config } from "@netlify/functions";
import { z } from "zod";

export const config: Config = {
  path: "/.netlify/functions/agentcore",
  rateLimit: {
    windowLimit: 20,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};

const region = process.env.AGENTCORE_AWS_REGION || "eu-west-2";
const harnessArn = process.env.AGENTCORE_ARN;
const accessKeyId = process.env.AGENTCORE_ACCESS_KEY_ID;
const secretAccessKey = process.env.AGENTCORE_SECRET_ACCESS_KEY;

const STREAM_TIMEOUT_MS = 30_000;

const client = new BedrockAgentCoreClient({
  region,
  credentials:
    accessKeyId && secretAccessKey
      ? { accessKeyId, secretAccessKey }
      : undefined,
});

const ChatRequestBodySchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "prompt is required")
    .max(1000, "prompt must be at most 1000 characters"),
  sessionId: z
    .string()
    .trim()
    .min(33, "sessionId must be at least 33 characters"),
});

function harnessStreamToByteStream(
  stream: AsyncIterable<InvokeHarnessStreamOutput>,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const onAbort = () => {
        controller.error(
          signal.reason ?? new DOMException("Stream aborted", "AbortError"),
        );
      };

      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
      try {
        for await (const chunk of stream) {
          if (signal.aborted) break;
          if ("contentBlockDelta" in chunk) {
            const delta = chunk.contentBlockDelta?.delta?.text;
            if (delta) {
              controller.enqueue(encoder.encode(delta));
            }
          }
        }
        if (!signal.aborted) {
          controller.close();
        }
      } catch (err) {
        if (!signal.aborted) {
          controller.error(err);
        }
      } finally {
        signal.removeEventListener("abort", onAbort);
      }
    },
    cancel(reason) {
      signal.removeEventListener?.("abort", () => {});
      void reason;
    },
  });
}

export default async (request: Request): Promise<Response> => {
  if (!harnessArn) {
    return Response.json(
      { ok: false, error: "Missing AGENTCORE_ARN" },
      { status: 500 },
    );
  }

  if (request.method !== "POST") {
    return Response.json(
      { ok: false, error: "Only POST requests are allowed" },
      { status: 405 },
    );
  }

  let prompt = "";
  let sessionId = "";

  try {
    const body = await request.json();
    const parsed = ChatRequestBodySchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { ok: false, error: "Invalid request body" },
        { status: 400 },
      );
    }

    prompt = parsed.data.prompt;
    sessionId = parsed.data.sessionId;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const timeoutSignal = AbortSignal.timeout(STREAM_TIMEOUT_MS);
  const combinedSignal = AbortSignal.any([request.signal, timeoutSignal]);

  try {
    const command = new InvokeHarnessCommand({
      harnessArn,
      runtimeSessionId: sessionId,
      messages: [
        {
          role: "user",
          content: [{ text: prompt }],
        },
      ],
    });
    const response = await client.send(command, {
      abortSignal: combinedSignal,
    });

    if (!response.stream) {
      return Response.json(
        { ok: false, error: "No stream returned from AgentCore" },
        { status: 502 },
      );
    }

    return new Response(
      harnessStreamToByteStream(response.stream, combinedSignal),
      {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      },
    );
  } catch (err) {
    if (timeoutSignal.aborted) {
      return Response.json(
        { ok: false, code: "TIMEOUT", error: "Rules lookup timed out." },
        { status: 504 },
      );
    }
    const error = err as {
      name?: string;
      message?: string;
      $metadata?: unknown;
    };
    return Response.json(
      {
        ok: false,
        name: error?.name ?? "Error",
        message: error?.message ?? String(err),
        metadata: error?.$metadata,
      },
      { status: 502 },
    );
  }
};
