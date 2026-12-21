import { useMemo, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useLocalRuntime,
  useAuiState,
  type ChatModelAdapter,
} from "@assistant-ui/react";

const endpoint = "/.netlify/functions/agentcore";

function UserMessage() {
  return (
    <MessagePrimitive.Root className="d-flex justify-content-end">
      <div
        className="rounded-5 px-3 py-2 bg-info text-dark"
        style={{ whiteSpace: "pre-wrap", maxWidth: "80%" }}
      >
        <MessagePrimitive.Content
          components={{
            Text: ({ text }) => <p className="mb-0">{text}</p>,
          }}
        />
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  const isRunning = useAuiState((s) => s.message.status?.type === "running");
  const isEmpty = useAuiState((s) => s.message.content.length === 0);

  return (
    <MessagePrimitive.Root className="d-flex justify-content-start">
      <div
        className="rounded-5 px-3 py-2 bg-body-secondary text-body markdown-body"
        style={{ maxWidth: "90%" }}
      >
        {isRunning && isEmpty ? (
          <div className="d-flex align-items-center gap-2">
            <span
              className="spinner-border spinner-border-sm"
              role="status"
              aria-hidden="true"
            />
            <span>Thinking...</span>
          </div>
        ) : (
          <MessagePrimitive.Content
            components={{
              Text: ({ text, status }) =>
                status.type === "running" && !text ? (
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-label="Loading"
                  />
                ) : (
                  <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown>
                ),
            }}
          />
        )}
      </div>
    </MessagePrimitive.Root>
  );
}

function createSessionId(): string {
  return `bg-${crypto.randomUUID()}`;
}

export function RulesChat() {
  const sessionIdRef = useRef<string>(createSessionId());

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async *run({ messages, abortSignal }) {
        // Grab the latest user message text
        const lastUser = [...messages].reverse().find((m) => m.role === "user");

        const prompt =
          lastUser?.content
            .filter(
              (part): part is { type: "text"; text: string } =>
                part.type === "text",
            )
            .map((part) => part.text)
            .join("\n")
            .trim() ?? "";

        if (!prompt) {
          throw new Error("Please enter a rules question.");
        }

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortSignal,
          body: JSON.stringify({
            prompt,
            sessionId: sessionIdRef.current,
          }),
        });

        if (!res.ok) {
          let message = `Request failed (${res.status})`;
          try {
            const errData = (await res.json()) as {
              error?: string;
              message?: string;
            };
            message = errData.error || errData.message || message;
          } catch {
            // Fall back to default status message if body isn't JSON
          }
          throw new Error(message);
        }

        if (!res.body) {
          throw new Error("No response stream returned from server.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            accumulated += decoder.decode(value, { stream: true });
            yield {
              content: [{ type: "text", text: accumulated }],
            };
          }

          const tail = decoder.decode();
          if (tail) {
            accumulated += tail;
          }

          yield {
            content: [{ type: "text", text: accumulated }],
          };
        } finally {
          reader.releaseLock();
        }
      },
    }),
    [],
  );

  const runtime = useLocalRuntime(adapter);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className="d-flex flex-column flex-grow-1 border rounded-4 bg-body mb-2"
        style={{ maxWidth: "42rem" }}
      >
        <ThreadPrimitive.Viewport className="flex-grow-1 overflow-auto rounded-4 bg-light p-3 d-flex flex-column gap-2">
          <div className="d-flex justify-content-start">
            <div
              className="rounded-5 px-3 py-2 bg-body-secondary text-body"
              style={{ whiteSpace: "pre-wrap", maxWidth: "80%" }}
            >
              Hi! I'm your board game buddy to assist with questions about board
              game rules. Ask me about the rules for a specific game or ask for
              a list of the games I know the rules for.
            </div>
          </div>
          <ThreadPrimitive.Messages
            components={{
              UserMessage,
              AssistantMessage,
            }}
          />
        </ThreadPrimitive.Viewport>

        <ComposerPrimitive.Root className="d-flex gap-2 border-top p-2">
          <ComposerPrimitive.Input
            placeholder="Ask a question..."
            className="form-control"
          />
          <ComposerPrimitive.Send className="btn btn-secondary px-4">
            Send
          </ComposerPrimitive.Send>
        </ComposerPrimitive.Root>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
