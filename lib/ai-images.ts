import { openai } from "@ai-sdk/openai";
import { experimental_generateImage as generateImage } from "ai";

export async function generateDemoImage(prompt: string) {
  const { image } = await generateImage({
    model: openai.imageModel("gpt-image-2.6-flare"),
    prompt,
    size: "1024x1024",
    providerOptions: {
      openai: { quality: "low", outputFormat: "png" },
    },
  });

  return image.base64;
}
