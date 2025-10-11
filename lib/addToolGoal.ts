import { dynamicTool } from 'ai';
import { z } from 'zod';
export const addToolGoal = dynamicTool({
    description: 'Add a new goal to the user Goals list in the app with target amounts, categories, and timelines.',
    inputSchema: z.object({
        title: z.string().min(1, 'Title is required'),
        notes: z.string().optional(),
        dueDate: z.string().datetime().optional(),
        priority: z.enum(['low', 'medium', 'high']).optional(),
        targetAmount: z.number().positive().optional(),
        currentAmount: z.number().min(0).optional().default(0),
        category: z.enum(['savings', 'debt', 'investment', 'budget', 'income']).optional(),
      }),
      execute: async ({ title, notes, dueDate, priority, targetAmount, currentAmount, category }) => {
        console.warn('🎯 AI Tool: Creating goal:', title, 'Target:', targetAmount);

        const goal = {
          id: `goal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          title,
          notes,
          dueDate,
          priority,
          targetAmount,
          currentAmount,
          category,
          createdAt: new Date().toISOString()
        };

        console.warn('✅ AI Tool: Goal prepared with ID:', goal.id);

        return {
          status: 'ok',
          goal,
          message: `Created goal "${title}" successfully! You can view it in your Goals tab.`
        };
      },
});