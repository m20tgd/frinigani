import { useAuiState, ComposerPrimitive } from "@assistant-ui/react";
import type { FC } from "react";

import "./chat-composer.style.scss";

export const ChatComposer: FC = () => {
  const isRunning = useAuiState((s) => s.thread.isRunning);

  return (
    <ComposerPrimitive.Root className="d-flex gap-2 border-top p-2">
      <ComposerPrimitive.Input
        placeholder="Ask a question..."
        className="form-control rules-composer-input"
      />
      <ComposerPrimitive.Send
        className="btn btn-secondary px-4"
        disabled={isRunning}
      >
        {isRunning ? (
          <span
            className="spinner-border spinner-border-sm"
            role="status"
            aria-label="Sending"
          />
        ) : (
          "Send"
        )}
      </ComposerPrimitive.Send>
    </ComposerPrimitive.Root>
  );
};
