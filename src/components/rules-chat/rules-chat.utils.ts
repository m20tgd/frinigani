export function getFriendlyErrorMessage(err: unknown, status?: number): string {
  if (status === 403) {
    return "Access restricted to the United Kingdom.";
  }

  if (status === 429) {
    return "Too many rules questions at once—give it a moment and try again.";
  }

  if (status === 504) {
    return "Rules lookup timed out. Try a shorter or more specific question.";
  }

  if (err instanceof DOMException && err.name === "TimeoutError") {
    return "Rules lookup timed out. Try a shorter or more specific question.";
  }

  if (err instanceof Error) {
    const cause = (err as Error & { cause?: unknown }).cause;
    if (
      (cause instanceof DOMException || cause instanceof Error) &&
      cause.name === "TimeoutError"
    ) {
      return "Rules lookup timed out. Try a shorter or more specific question.";
    }
    if (err.name === "AbortError") {
      return "Request was cancelled.";
    }
    if (err.message) {
      return err.message;
    }
  }

  return "Something went wrong while looking up the rules.";
}

export function createSessionId(): string {
  return `bg-${crypto.randomUUID()}`;
}
