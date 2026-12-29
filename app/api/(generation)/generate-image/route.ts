import { aiErrorResponse } from "@/lib/ai-errors";
import { generateDemoImage } from "@/lib/ai-images";
import { aj } from "@/arcject/config";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();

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

    const imageBase64 = await generateDemoImage(prompt);

    return NextResponse.json(imageBase64);
  } catch (error) {
    return aiErrorResponse(error, "Failed to generate image");
  }
}
