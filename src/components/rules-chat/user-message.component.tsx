import { MessagePrimitive } from "@assistant-ui/react";
import type { FC } from "react";

export const UserMessage: FC = () => {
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
};
