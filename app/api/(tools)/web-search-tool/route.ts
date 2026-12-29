import { aiErrorResponse, getAIErrorMessage } from "@/lib/ai-errors";
import { aj } from "@/arcject/config";
import { openai } from "@ai-sdk/openai";
import {
  InferUITools,
  UIDataTypes,
  UIMessage,
  convertToModelMessages,
  stepCountIs,
  streamText,
} from "ai";
import { NextRequest, NextResponse } from "next/server";

const tools = {
  web_search_preview: openai.tools.webSearch({}),

  //FOR ANTHROPIC
  // web_search: anthropic.tools.webSearch_20250305({
  // maxUses: 1,
  // }),
};

export type ChatTools = InferUITools<typeof tools>;
export type ChatMessages = UIMessage<never, UIDataTypes, ChatTools>;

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
      providerOptions: {
        openai: {
          reasoningEffort: "none",
        },
      },
      // model: anthropic("claude-sonnet-20250305"),
      messages: convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(1),
    });

    result.usage.then((usage) => {
      console.log({
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        totalTokens: usage.totalTokens,
      });
    });

    return result.toUIMessageStreamResponse({
      sendSources: true,
      onError: getAIErrorMessage,
    });
  } catch (error) {
    return aiErrorResponse(error, "Failed to generate chat response");
  }
}
