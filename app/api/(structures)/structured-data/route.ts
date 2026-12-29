import { aiErrorResponse, structuredStreamResponse } from "@/lib/ai-errors";
import { aj } from "@/arcject/config";
import { NextRequest, NextResponse } from "next/server";
import { recipeSchema } from "./schema";
import { streamObject } from "ai";
import { openai } from "@ai-sdk/openai";

export async function POST(req: NextRequest) {
  try {
    const { dish } = await req.json();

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

    const result = streamObject({
      model: openai("gpt-6-luna"),
      providerOptions: {
        openai: {
          reasoningEffort: "none",
        },
      },
      schema: recipeSchema,
      prompt: `Generate a recipe for ${dish}`,
      onFinish: ({ usage, error }) => {
        if (error) return;
        console.log({
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          totalTokens: usage.totalTokens,
        });
      },
    });

    return await structuredStreamResponse(result.fullStream);
  } catch (error) {
    return aiErrorResponse(error, "Failed to generate structured data response");
  }
}
