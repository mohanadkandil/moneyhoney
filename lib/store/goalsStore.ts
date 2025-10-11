import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Goal = {
  id: string;
  title: string;
  notes?: string;
  dueDate?: string;   // ISO date
  priority?: 'low' | 'medium' | 'high';
  targetAmount?: number;
  currentAmount?: number;
  category?: 'savings' | 'debt' | 'investment' | 'budget' | 'income';
  createdAt: string;  // ISO date
};

type GoalsState = {
  goals: Goal[];
  addGoal: (g: Omit<Goal,'id'|'createdAt'>) => Goal;
  updateGoal: (id: string, updates: Partial<Omit<Goal, 'id' | 'createdAt'>>) => boolean;
  deleteGoal: (id: string) => boolean;
};

export const useGoalsStore = create<GoalsState>()(
  persist(
    (set, get) => ({
      goals: [],
      addGoal: (g) => {
        const goal: Goal = {
          ...g,
          id: `goal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date().toISOString(),
        };
        set({ goals: [goal, ...get().goals] });
        return goal;
      },

      updateGoal: (id, updates) => {
        const { goals } = get();
        const goalIndex = goals.findIndex(g => g.id === id);

        if (goalIndex === -1) {
          return false;
        }

        const updatedGoals = [...goals];
        updatedGoals[goalIndex] = {
          ...updatedGoals[goalIndex],
          ...updates,
        };

        set({ goals: updatedGoals });
        return true;
      },

      deleteGoal: (id) => {
        const { goals } = get();
        const filteredGoals = goals.filter(g => g.id !== id);

        if (filteredGoals.length === goals.length) {
          return false; // Goal not found
        }

        set({ goals: filteredGoals });
        return true;
      },
    }),
    {
      name: 'goals-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
