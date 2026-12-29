import { APICallError, RetryError, createTextStreamResponse } from "ai";

const billingMessage =
  "The OpenAI API account has no available credits. Add credits or check the usage limits in OpenAI API billing.";

function isBillingError(error: unknown): boolean {
  if (RetryError.isInstance(error)) return isBillingError(error.lastError);
  if (APICallError.isInstance(error)) return isBillingError(error.data);
  if (typeof error !== "object" || error === null) return false;

  if ("code" in error) {
    return (
      error.code === "credit_balance_exhausted" ||
      error.code === "insufficient_quota"
    );
  }

  return "error" in error && isBillingError(error.error);
}

export function getAIErrorMessage(error: unknown): string {
  return isBillingError(error) ? billingMessage : "An error occurred.";
}

export function aiErrorResponse(error: unknown, fallback: string): Response {
  if (isBillingError(error)) {
    return Response.json({ error: billingMessage }, { status: 429 });
  }

  return Response.json({ error: fallback }, { status: 500 });
}

type ObjectStreamPart =
  | { type: "text-delta"; textDelta: string }
  | { type: "error"; error: unknown }
  | { type: "object" | "finish" };

// Wait for the first JSON chunk so provider errors can still return an HTTP error.
export async function structuredStreamResponse(
  fullStream: ReadableStream<ObjectStreamPart>
): Promise<Response> {
  const reader = fullStream
    .pipeThrough(
      new TransformStream<ObjectStreamPart, string>({
        transform(part, controller) {
          if (part.type === "error") throw part.error;
          if (part.type === "text-delta") controller.enqueue(part.textDelta);
        },
      })
    )
    .getReader();
  const first = await reader.read();

  return createTextStreamResponse({
    textStream: new ReadableStream<string>({
      start(controller) {
        if (first.done) controller.close();
        else controller.enqueue(first.value);
      },
      async pull(controller) {
        const next = await reader.read();
        if (next.done) controller.close();
        else controller.enqueue(next.value);
      },
      cancel(reason) {
        return reader.cancel(reason);
      },
    }),
  });
}
