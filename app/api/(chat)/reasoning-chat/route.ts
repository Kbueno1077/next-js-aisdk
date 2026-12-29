import { aiErrorResponse, getAIErrorMessage } from "@/lib/ai-errors";
import { aj } from "@/arcject/config";
import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, streamText, UIDataTypes, UIMessage } from "ai";
import { NextRequest, NextResponse } from "next/server";

export type ChatMessages = UIMessage<never, UIDataTypes>;

export async function POST(req: NextRequest) {
  try {
    const { messages }: { messages: ChatMessages[] } = await req.json();

    if (!process.env.IS_DEV_MODE) {
      const decision = await aj.protect(req, {
        requested: 1,
      });

      if (decision.reason.isRateLimit()) {
        return NextResponse.json(
          {
            error: "Too Many Requests",
            message:
              "You have reached the rate limit for today. Please try again tomorrow.",
          },
          { status: 429 }
        );
      }
    }

    const result = streamText({
      model: openai.responses("gpt-6-luna"),
      messages: convertToModelMessages(messages),
      providerOptions: {
        openai: {
          reasoningEffort: "low",
          reasoningSummary: "auto",
        },
      },
    });

    result.usage.then((usage) => {
      console.log({
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        totalTokens: usage.totalTokens,
      });
    });

    return result.toUIMessageStreamResponse({
      sendReasoning: true,
      onError: getAIErrorMessage,
    });
  } catch (error) {
    return aiErrorResponse(error, "Failed to generate chat response");
  }
}
