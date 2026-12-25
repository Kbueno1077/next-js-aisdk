import { openai as originalOpenAI } from "@ai-sdk/openai";
import {
  customProvider,
  defaultSettingsMiddleware,
  wrapLanguageModel,
  createProviderRegistry,
} from "ai";

// import {anthropic} from "@ai-sdk/anthropic"

const customOpenai = customProvider({
  languageModels: {
    fast: wrapLanguageModel({
      model: originalOpenAI("gpt-6-luna"),
      middleware: defaultSettingsMiddleware({
        settings: {
          providerOptions: {
            openai: {
              reasoningEffort: "none",
            },
          },
        },
      }),
    }),
    smart: originalOpenAI("gpt-6.1-terra"),

    reasoning: wrapLanguageModel({
      model: originalOpenAI("gpt-6-luna"),
      middleware: defaultSettingsMiddleware({
        settings: {
          providerOptions: {
            openai: {
              reasoningEffort: "low",
              reasoningSummary: "auto",
            },
          },
        },
      }),
    }),
  },
  fallbackProvider: originalOpenAI,
});

const customAnthropic = customProvider({
  languageModels: {
    // fast: anthropic("claude-3-5-haiku-20250305"),
    // smart: anthropic("claude-sonnet-4-20250305"),
  },
  //   fallbackProvider: anthropic,
});

export const registry = createProviderRegistry({
  openai: customOpenai,
  anthropic: customAnthropic,
});
