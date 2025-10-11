import { createMem0 } from "@mem0/vercel-ai-provider";

export const mem0 = createMem0({
  provider: "openai",
  mem0ApiKey: process.env.EXPO_PUBLIC_MEM0_API_KEY!,
  apiKey: process.env.EXPO_PUBLIC_OPENAI_API_KEY!,
  mem0Config: {
    user_id: "mohanad-123", 
    enable_graph: true, 
  },
});
