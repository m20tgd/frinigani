import { FC, useMemo, useRef, useState } from "react";
import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import { AssistantMessage } from "./assistant-message.component";
import { createSessionId, getFriendlyErrorMessage } from "./rules-chat.utils";
import { UserMessage } from "./user-message.component";
import { ChatComposer } from "./chat-composer.component";

const endpoint = "/.netlify/functions/agentcore";

export const RulesChat: FC = () => {
  const sessionIdRef = useRef<string>(createSessionId());
  const [chatError, setChatError] = useState<string | null>(null);

  const adapter = useMemo<ChatModelAdapter>(
    () => ({
      async *run({ messages, abortSignal }) {
        setChatError(null);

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
          const msg = "Please enter a rules question.";
          setChatError(msg);
          throw new Error(msg);
        }

        let responseStatus: number | undefined;

        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: abortSignal,
            body: JSON.stringify({
              prompt,
              sessionId: sessionIdRef.current,
            }),
          });

          responseStatus = res.status;

          if (!res.ok) {
            let serverMessage: string | undefined;
            try {
              const errData = (await res.json()) as {
                error?: string;
                message?: string;
              };
              serverMessage = errData.error || errData.message;
            } catch {
              // Non-JSON error body
            }

            throw new Error(serverMessage || `Request failed (${res.status})`);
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
        } catch (err) {
          setChatError(getFriendlyErrorMessage(err, responseStatus));
          throw err;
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
        style={{ maxWidth: "42rem", height: "100%", minHeight: 0 }}
      >
        <ThreadPrimitive.Viewport
          className="flex-grow-1 overflow-auto rounded-4 bg-light p-3 d-flex flex-column gap-2"
          style={{ minHeight: 0 }}
        >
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
              AssistantMessage: () => (
                <AssistantMessage errorMessage={chatError} />
              ),
            }}
          />
        </ThreadPrimitive.Viewport>

        <ChatComposer />
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
};
