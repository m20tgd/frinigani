import { MessagePrimitive, useAuiState } from "@assistant-ui/react";
import { FC } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface AssistantMessageProps {
  errorMessage?: string | null;
}

export const AssistantMessage: FC<AssistantMessageProps> = ({
  errorMessage,
}) => {
  const isRunning = useAuiState((s) => s.message.status?.type === "running");
  const status = useAuiState((s) => s.message.status);
  const isEmpty = useAuiState((s) => s.message.content.length === 0);

  const isError = status?.type === "incomplete" && status.reason === "error";

  return (
    <MessagePrimitive.Root className="d-flex justify-content-start">
      <div
        className={`rounded-5 px-3 py-2 markdown-body ${
          isError
            ? "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
            : "bg-body-secondary text-body"
        }`}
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
          <>
            <MessagePrimitive.Content
              components={{
                Text: ({ text, status: partStatus }) =>
                  partStatus.type === "running" && !text ? (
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
            {isError && (
              <p className={isEmpty ? "mb-0" : "mt-2 mb-0 small"}>
                {errorMessage ||
                  "Couldn't fetch a rules answer. Please try again."}
              </p>
            )}
          </>
        )}
      </div>
    </MessagePrimitive.Root>
  );
};
