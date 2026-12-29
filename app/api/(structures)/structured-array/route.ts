import { aiErrorResponse, structuredStreamResponse } from "@/lib/ai-errors";
import { aj } from "@/arcject/config";
import { NextRequest, NextResponse } from "next/server";
import { streamObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { pokemonSchema } from "./schema";

export async function POST(req: NextRequest) {
  try {
    const { type } = await req.json();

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
      output: "array",
      schema: pokemonSchema,
      prompt: `Generate a list of 5 ${type} type pokemon`,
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
