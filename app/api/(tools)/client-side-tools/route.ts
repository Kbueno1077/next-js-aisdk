import { aiErrorResponse, getAIErrorMessage } from "@/lib/ai-errors";
import { generateDemoImage } from "@/lib/ai-images";
import {
  UIMessage,
  UIDataTypes,
  streamText,
  tool,
  convertToModelMessages,
  stepCountIs,
  InferUITools,
} from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";

import ImageKit from "imagekit";

const uploadImage = async (image: string) => {
  const imagekit = new ImageKit({
    publicKey: process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY as string,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY as string,
    urlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT as string,
  });

  const response = await imagekit.upload({
    file: image, // File content to upload
    fileName: "generated_image.png", // Desired file name
  });

  return response.url;
};

const tools = {
  generateImage: tool({
    description: "Generate an image",
    inputSchema: z.object({
      prompt: z.string().describe("The prompt to generate an image for"),
    }),
    execute: async ({ prompt }) => {
      const imageBase64 = await generateDemoImage(prompt);

      const imageUrl = await uploadImage(imageBase64);

      return imageUrl;
    },
  }),

  changeBackground: tool({
    description:
      "Replace image background with AI-generated scenes based on text prompt",
    inputSchema: z.object({
      imageUrl: z.string().describe("URL of the uploaded image"),
      backgroundPrompt: z
        .string()
        .describe(
          'Description of the new background (e.g., "tropical beach sunset", "modern office", "mountain landscape")'
        ),
    }),
    outputSchema: z.string().describe("The transformed image URL"),
  }),

  removeBackground: tool({
    description: "Remove the background of an image",
    inputSchema: z.object({
      imageUrl: z.string().describe("URL of the uploaded image"),
    }),
    outputSchema: z.string().describe("The transformed image URL"),
  }),
};

export type ChatTools = InferUITools<typeof tools>;
export type ChatMessage = UIMessage<never, UIDataTypes, ChatTools>;

export async function POST(req: Request) {
  try {
    const { messages }: { messages: ChatMessage[] } = await req.json();

    const result = streamText({
      model: openai("gpt-6-luna"),
      providerOptions: {
        openai: {
          reasoningEffort: "none",
        },
      },
      messages: convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(3),
    });

    return result.toUIMessageStreamResponse({ onError: getAIErrorMessage });
  } catch (error) {
    return aiErrorResponse(error, "Failed to stream chat completion");
  }
}
