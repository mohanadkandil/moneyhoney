import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Fonts } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { router } from "expo-router";
import { useGoalsStore } from "@/lib/store/goalsStore";

const { width } = Dimensions.get("window");

interface Goal {
  id: string;
  title: string;
  category: GoalCategory;
  currentAmount: number;
  targetAmount: number;
  targetDate: string;
  description: string;
  priority: "high" | "medium" | "low";
  aiAssistance: boolean;
}

type GoalCategory = "savings" | "debt" | "investment" | "budget" | "income";

const goalCategories = [
  {
    id: "savings" as GoalCategory,
    title: "Savings Goals",
    icon: "banknote",
    color: "#10B981",
    description: "Emergency fund, vacation, house down payment",
  },
  {
    id: "debt" as GoalCategory,
    title: "Debt Payoff",
    icon: "creditcard",
    color: "#EF4444",
    description: "Credit cards, loans, mortgage payoff",
  },
  {
    id: "investment" as GoalCategory,
    title: "Investment Goals",
    icon: "chart.line.uptrend.xyaxis",
    color: "#a855f7", // purple-500
    description: "Retirement, portfolio growth, stocks",
  },
  {
    id: "budget" as GoalCategory,
    title: "Budget Goals",
    icon: "list.clipboard",
    color: "#9333ea", // purple-700
    description: "Monthly spending limits, expense reduction",
  },
  {
    id: "income" as GoalCategory,
    title: "Income Goals",
    icon: "arrow.up.circle",
    color: "#8b5cf6", // purple-500 variant
    description: "Salary increase, side hustle income",
  },
];

interface NewGoalForm {
  title: string;
  category: GoalCategory;
  currentAmount: string;
  targetAmount: string;
  targetDate: string;
  description: string;
  priority: "high" | "medium" | "low";
  aiAssistance: boolean;
}

const STORAGE_KEY = "@financial_goals";

export default function GoalsScreen() {
  const colorScheme = useColorScheme();
  const zustandGoals = useGoalsStore((state) => state.goals);
  const addGoalToStore = useGoalsStore((state) => state.addGoal);

  const updateGoalInStore = useGoalsStore((state) => state.updateGoal);
  const deleteGoalFromStore = useGoalsStore((state) => state.deleteGoal);

  const goals: Goal[] = zustandGoals.map((g) => ({
    id: g.id,
    title: g.title,
    category: (g.category || "savings") as GoalCategory,
    currentAmount: g.currentAmount || 0,
    targetAmount: g.targetAmount || 1000,
    targetDate: g.dueDate || new Date().toISOString().split("T")[0],
    description: g.notes || "",
    priority: g.priority || "medium",
    aiAssistance: true,
  }));
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<GoalCategory | null>(
    null
  );
  const [newGoalForm, setNewGoalForm] = useState<NewGoalForm>({
    title: "",
    category: "savings",
    currentAmount: "0",
    targetAmount: "",
    targetDate: "",
    description: "",
    priority: "medium",
    aiAssistance: true,
  });

  const isDark = colorScheme === "dark";

  // Goals are now automatically loaded from Zustand store with persistence

  const createGoal = useCallback(async () => {
    if (
      !newGoalForm.title ||
      !newGoalForm.targetAmount ||
      !newGoalForm.targetDate
    ) {
      Alert.alert("Error", "Please fill in all required fields");
      return;
    }

    // Add to Zustand store (which persists automatically)
    addGoalToStore({
      title: newGoalForm.title,
      notes: newGoalForm.description,
      dueDate: newGoalForm.targetDate,
      priority: newGoalForm.priority,
    });

    resetForm();
    setShowCreateModal(false);
  }, [newGoalForm, addGoalToStore]);

  const updateGoal = async () => {
    if (!selectedGoal) return;

    const updatedGoal: Goal = {
      ...selectedGoal,
      currentAmount:
        parseFloat(newGoalForm.currentAmount) || selectedGoal.currentAmount,
    };

    updateGoalInStore(selectedGoal.id, {
      // Map back to the Zustand goal format
      title: updatedGoal.title,
      notes: updatedGoal.description,
      dueDate: updatedGoal.targetDate,
      priority: updatedGoal.priority,
    });

    setShowUpdateModal(false);
    setSelectedGoal(null);
  };

  const deleteGoal = async (goalId: string) => {
    Alert.alert("Delete Goal", "Are you sure you want to delete this goal?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          deleteGoalFromStore(goalId);
        },
      },
    ]);
  };

  const resetForm = () => {
    setNewGoalForm({
      title: "",
      category: selectedCategory || "savings",
      currentAmount: "0",
      targetAmount: "",
      targetDate: "",
      description: "",
      priority: "medium",
      aiAssistance: true,
    });
    setSelectedCategory(null);
  };

  const openUpdateModal = (goal: Goal) => {
    setSelectedGoal(goal);
    setNewGoalForm({
      title: goal.title,
      category: goal.category,
      currentAmount: goal.currentAmount.toString(),
      targetAmount: goal.targetAmount.toString(),
      targetDate: goal.targetDate,
      description: goal.description,
      priority: goal.priority,
      aiAssistance: goal.aiAssistance,
    });
    setShowUpdateModal(true);
  };

  const getProgressPercentage = (goal: Goal) => {
    if (goal.category === "debt") {
      return Math.max(
        0,
        ((goal.targetAmount - goal.currentAmount) / goal.targetAmount) * 100
      );
    }
    return Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const getCategoryColor = (category: GoalCategory) => {
    return (
      goalCategories.find((cat) => cat.id === category)?.color || "#6B7280"
    );
  };

  const ProgressCircle = ({ goal }: { goal: Goal }) => {
    const progress = getProgressPercentage(goal);
    const size = 90;
    const strokeWidth = 6;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const progressStroke = (progress / 100) * circumference;

    return (
      <View style={[styles.progressContainer, { width: size, height: size }]}>
        {/* Background circle */}
        <View
          style={[
            styles.progressCircle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: strokeWidth,
              borderColor: isDark ? "#374151" : "#E5E7EB",
            },
          ]}
        />
        {/* Progress circle using conic gradient simulation */}
        <View
          style={[
            styles.progressCircle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: strokeWidth,
              borderColor: "transparent",
              position: "absolute",
              borderTopColor: getCategoryColor(goal.category),
              borderRightColor:
                progress > 25 ? getCategoryColor(goal.category) : "transparent",
              borderBottomColor:
                progress > 50 ? getCategoryColor(goal.category) : "transparent",
              borderLeftColor:
                progress > 75 ? getCategoryColor(goal.category) : "transparent",
              transform: [{ rotate: "-90deg" }],
              opacity: progress > 0 ? 1 : 0,
            },
          ]}
        />
        {/* Center content */}
        <View style={styles.progressText}>
          <ThemedText style={styles.progressPercentage}>
            {Math.round(progress)}%
          </ThemedText>
        </View>
      </View>
    );
  };

  const GoalCard = ({ goal }: { goal: Goal }) => (
    <TouchableOpacity
      style={[
        styles.goalCard,
        { backgroundColor: isDark ? "#1F2937" : "#ffffff" },
      ]}
      onPress={() => {
        setSelectedGoal(goal);
        setShowDetailsModal(true);
      }}
      activeOpacity={0.7}
    >
      <View style={styles.goalHeader}>
        <View style={styles.goalInfo}>
          <ThemedText style={styles.goalTitle}>{goal.title}</ThemedText>
          <ThemedText style={styles.goalDescription}>
            {goal.description}
          </ThemedText>
        </View>
        <View style={styles.goalActions}>
          {goal.aiAssistance && (
            <TouchableOpacity
              style={styles.aiButton}
              onPress={() => {
                router.push("/chat");
              }}
            >
              <IconSymbol name="sparkles" size={16} color="#F59E0B" />
              <ThemedText style={styles.aiButtonText}>AI Help</ThemedText>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openUpdateModal(goal)}
          >
            <IconSymbol name="pencil" size={16} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => deleteGoal(goal.id)}
          >
            <IconSymbol name="trash" size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.goalProgress}>
        <ProgressCircle goal={goal} />
        <View style={styles.goalAmounts}>
          <View style={styles.amountRow}>
            <ThemedText style={styles.amountLabel}>Current:</ThemedText>
            <ThemedText
              style={[
                styles.amountValue,
                { color: getCategoryColor(goal.category) },
              ]}
            >
              {formatCurrency(goal.currentAmount)}
            </ThemedText>
          </View>
          <View style={styles.amountRow}>
            <ThemedText style={styles.amountLabel}>Target:</ThemedText>
            <ThemedText style={styles.amountValue}>
              {formatCurrency(goal.targetAmount)}
            </ThemedText>
          </View>
          <View style={styles.amountRow}>
            <ThemedText style={styles.amountLabel}>Due:</ThemedText>
            <ThemedText style={styles.amountValue}>
              {new Date(goal.targetDate).toLocaleDateString()}
            </ThemedText>
          </View>
        </View>
      </View>

      <View style={styles.goalFooter}>
        <View
          style={[
            styles.priorityBadge,
            {
              backgroundColor:
                goal.priority === "high"
                  ? "#fae8ff"
                  : goal.priority === "medium"
                    ? "#ede9fe"
                    : "#f3e8ff",
            },
          ]}
        >
          <ThemedText
            style={[
              styles.priorityText,
              {
                color:
                  goal.priority === "high"
                    ? "#c026d3"
                    : goal.priority === "medium"
                      ? "#a855f7"
                      : "#9333ea",
              },
            ]}
          >
            {goal.priority.toUpperCase()} PRIORITY
          </ThemedText>
        </View>
      </View>
    </TouchableOpacity>
  );

  const CategoryCard = ({
    category,
  }: {
    category: (typeof goalCategories)[0];
  }) => (
    <TouchableOpacity
      style={[
        styles.categoryCard,
        { backgroundColor: isDark ? "#1F2937" : "#ffffff" },
      ]}
      onPress={() => {
        resetForm();
        setSelectedCategory(category.id);
        setNewGoalForm((prev) => ({ ...prev, category: category.id }));
        setShowCreateModal(true);
      }}
    >
      <View
        style={[
          styles.categoryIcon,
          { backgroundColor: category.color + "20" },
        ]}
      >
        <IconSymbol name={category.icon} size={32} color={category.color} />
      </View>
      <ThemedText style={styles.categoryTitle}>{category.title}</ThemedText>
      <ThemedText style={styles.categoryDescription}>
        {category.description}
      </ThemedText>
    </TouchableOpacity>
  );

  const CreateGoalModal = () => (
    <Modal
      visible={showCreateModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        resetForm();
        setShowCreateModal(false);
      }}
    >
      <View
        style={[
          styles.modalContainer,
          { backgroundColor: isDark ? "#111827" : "#faf8ff" },
        ]}
      >
        <SafeAreaView style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                resetForm();
                setShowCreateModal(false);
              }}
            >
              <ThemedText style={styles.cancelButton}>Cancel</ThemedText>
            </TouchableOpacity>
            <ThemedText style={styles.modalTitle}>Create Goal</ThemedText>
            <TouchableOpacity onPress={createGoal}>
              <ThemedText style={[styles.saveButton, { color: "#10B981" }]}>
                Save
              </ThemedText>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.formContainer}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.formField}>
              <ThemedText style={styles.fieldLabel}>Goal Title *</ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                    color: isDark ? "#FFFFFF" : "#000000",
                    borderColor: isDark ? "#374151" : "#E5E7EB",
                  },
                ]}
                value={newGoalForm.title}
                onChangeText={(text) =>
                  setNewGoalForm((prev) => ({ ...prev, title: text }))
                }
                placeholder="Enter goal title"
                placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
              />
            </View>

            <View style={styles.formField}>
              <ThemedText style={styles.fieldLabel}>Category</ThemedText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.categorySelector}
              >
                {goalCategories.map((category) => (
                  <TouchableOpacity
                    key={category.id}
                    style={[
                      styles.categoryOption,
                      {
                        backgroundColor:
                          newGoalForm.category === category.id
                            ? category.color + "20"
                            : isDark
                              ? "#1F2937"
                              : "#FFFFFF",
                        borderColor:
                          newGoalForm.category === category.id
                            ? category.color
                            : isDark
                              ? "#374151"
                              : "#E5E7EB",
                      },
                    ]}
                    onPress={() =>
                      setNewGoalForm((prev) => ({
                        ...prev,
                        category: category.id,
                      }))
                    }
                  >
                    <IconSymbol
                      name={category.icon}
                      size={20}
                      color={category.color}
                    />
                    <ThemedText style={styles.categoryOptionText}>
                      {category.title}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formField, { flex: 1, marginRight: 8 }]}>
                <ThemedText style={styles.fieldLabel}>
                  Current Amount
                </ThemedText>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                      color: isDark ? "#FFFFFF" : "#000000",
                      borderColor: isDark ? "#374151" : "#E5E7EB",
                    },
                  ]}
                  value={newGoalForm.currentAmount}
                  onChangeText={(text) =>
                    setNewGoalForm((prev) => ({ ...prev, currentAmount: text }))
                  }
                  placeholder="0"
                  keyboardType="number-pad"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                />
              </View>

              <View style={[styles.formField, { flex: 1, marginLeft: 8 }]}>
                <ThemedText style={styles.fieldLabel}>
                  Target Amount *
                </ThemedText>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                      color: isDark ? "#FFFFFF" : "#000000",
                      borderColor: isDark ? "#374151" : "#E5E7EB",
                    },
                  ]}
                  value={newGoalForm.targetAmount}
                  onChangeText={(text) =>
                    setNewGoalForm((prev) => ({ ...prev, targetAmount: text }))
                  }
                  placeholder="10000"
                  keyboardType="number-pad"
                  placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
                />
              </View>
            </View>

            <View style={styles.formField}>
              <ThemedText style={styles.fieldLabel}>Target Date *</ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                    color: isDark ? "#FFFFFF" : "#000000",
                    borderColor: isDark ? "#374151" : "#E5E7EB",
                  },
                ]}
                value={newGoalForm.targetDate}
                onChangeText={(text) =>
                  setNewGoalForm((prev) => ({ ...prev, targetDate: text }))
                }
                placeholder="YYYY-MM-DD"
                placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
              />
            </View>

            <View style={styles.formField}>
              <ThemedText style={styles.fieldLabel}>Description</ThemedText>
              <TextInput
                style={[
                  styles.textInput,
                  styles.textArea,
                  {
                    backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                    color: isDark ? "#FFFFFF" : "#000000",
                    borderColor: isDark ? "#374151" : "#E5E7EB",
                  },
                ]}
                value={newGoalForm.description}
                onChangeText={(text) =>
                  setNewGoalForm((prev) => ({ ...prev, description: text }))
                }
                placeholder="Describe your goal..."
                multiline
                numberOfLines={3}
                placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
              />
            </View>

            <View style={styles.formField}>
              <ThemedText style={styles.fieldLabel}>Priority</ThemedText>
              <View style={styles.prioritySelector}>
                {(["high", "medium", "low"] as const).map((priority) => (
                  <TouchableOpacity
                    key={priority}
                    style={[
                      styles.priorityOption,
                      {
                        backgroundColor:
                          newGoalForm.priority === priority
                            ? priority === "high"
                              ? "#fae8ff"
                              : priority === "medium"
                                ? "#ede9fe"
                                : "#f3e8ff"
                            : "#ffffff",
                        borderColor:
                          newGoalForm.priority === priority
                            ? priority === "high"
                              ? "#c026d3"
                              : priority === "medium"
                                ? "#a855f7"
                                : "#9333ea"
                            : "#e9d5ff",
                      },
                    ]}
                    onPress={() =>
                      setNewGoalForm((prev) => ({ ...prev, priority }))
                    }
                  >
                    <ThemedText
                      style={[
                        styles.priorityOptionText,
                        {
                          color:
                            newGoalForm.priority === priority
                              ? priority === "high"
                                ? "#c026d3"
                                : priority === "medium"
                                  ? "#a855f7"
                                  : "#9333ea"
                              : "#8c52bd",
                        },
                      ]}
                    >
                      {priority.toUpperCase()}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formField}>
              <View style={styles.switchRow}>
                <View>
                  <ThemedText style={styles.fieldLabel}>
                    AI Assistance
                  </ThemedText>
                  <ThemedText style={styles.fieldSubtext}>
                    Get personalized advice and strategies
                  </ThemedText>
                </View>
                <TouchableOpacity
                  style={[
                    styles.switch,
                    {
                      backgroundColor: newGoalForm.aiAssistance
                        ? "#10B981"
                        : isDark
                          ? "#374151"
                          : "#D1D5DB",
                    },
                  ]}
                  onPress={() =>
                    setNewGoalForm((prev) => ({
                      ...prev,
                      aiAssistance: !prev.aiAssistance,
                    }))
                  }
                >
                  <View
                    style={[
                      styles.switchThumb,
                      {
                        transform: [
                          { translateX: newGoalForm.aiAssistance ? 20 : 2 },
                        ],
                        backgroundColor: "#FFFFFF",
                      },
                    ]}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );

  const UpdateProgressModal = () => (
    <Modal
      visible={showUpdateModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowUpdateModal(false)}
    >
      <View
        style={[
          styles.modalContainer,
          { backgroundColor: isDark ? "#111827" : "#faf8ff" },
        ]}
      >
        <SafeAreaView style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowUpdateModal(false)}>
              <ThemedText style={styles.cancelButton}>Cancel</ThemedText>
            </TouchableOpacity>
            <ThemedText style={styles.modalTitle}>Update Progress</ThemedText>
            <TouchableOpacity onPress={updateGoal}>
              <ThemedText style={[styles.saveButton, { color: "#10B981" }]}>
                Save
              </ThemedText>
            </TouchableOpacity>
          </View>

          <View style={styles.updateForm}>
            {selectedGoal && (
              <>
                <ThemedText style={styles.updateGoalTitle}>
                  {selectedGoal.title}
                </ThemedText>
                <View style={styles.formField}>
                  <ThemedText style={styles.fieldLabel}>
                    {selectedGoal.category === "debt"
                      ? "Remaining Amount"
                      : "Current Amount"}
                  </ThemedText>
                  <TextInput
                    style={[
                      styles.textInput,
                      styles.updateInput,
                      {
                        backgroundColor: isDark ? "#1F2937" : "#FFFFFF",
                        color: isDark ? "#FFFFFF" : "#000000",
                        borderColor: isDark ? "#374151" : "#E5E7EB",
                      },
                    ]}
                    value={newGoalForm.currentAmount}
                    onChangeText={(text) =>
                      setNewGoalForm((prev) => ({
                        ...prev,
                        currentAmount: text,
                      }))
                    }
                    keyboardType="number-pad"
                    autoFocus
                  />
                </View>

                <View style={styles.progressPreview}>
                  <ThemedText style={styles.previewLabel}>
                    New Progress:
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.previewValue,
                      { color: getCategoryColor(selectedGoal.category) },
                    ]}
                  >
                    {Math.round(
                      getProgressPercentage({
                        ...selectedGoal,
                        currentAmount:
                          parseFloat(newGoalForm.currentAmount) ||
                          selectedGoal.currentAmount,
                      })
                    )}
                    %
                  </ThemedText>
                </View>
              </>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );

  const GoalDetailsModal = () => {
    if (!selectedGoal) return null;

    const progressPercentage = getProgressPercentage(selectedGoal);
    const remainingAmount = selectedGoal.targetAmount - selectedGoal.currentAmount;
    const daysLeft = Math.ceil((new Date(selectedGoal.targetDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
    const monthlyTarget = daysLeft > 0 ? remainingAmount / (daysLeft / 30) : 0;

    return (
      <Modal
        visible={showDetailsModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowDetailsModal(false)}
      >
        <View style={[styles.detailsModalContainer, { backgroundColor: isDark ? "#000000" : "#faf8ff" }]}>
          {/* Header */}
          <View style={[styles.detailsHeader, { borderBottomColor: "#e9d5ff" }]}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowDetailsModal(false)}
            >
              <IconSymbol name="xmark" size={22} color="#8c52bd" />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>Goal Details</ThemedText>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => {
                setShowDetailsModal(false);
                openUpdateModal(selectedGoal);
              }}
            >
              <IconSymbol name="pencil" size={20} color="#a855f7" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.detailsContent} showsVerticalScrollIndicator={false}>
            {/* Hero Section */}
            <View style={styles.heroSection}>
              <View style={styles.heroContent}>
                <ThemedText style={styles.heroTitle}>{selectedGoal.title}</ThemedText>
                <ThemedText style={styles.heroSubtitle}>{selectedGoal.description || "No description"}</ThemedText>

                {/* Progress Display */}
                <View style={styles.progressDisplayContainer}>
                  <View style={styles.progressInfoRow}>
                    <ThemedText style={styles.progressPercentage}>{Math.round(progressPercentage)}%</ThemedText>
                    <ThemedText style={styles.progressLabel}>Complete</ThemedText>
                  </View>
                  <View style={styles.progressBarContainer}>
                    <View style={styles.progressBarTrack}>
                      <View style={[styles.progressBarFill, { width: `${progressPercentage}%` }]} />
                    </View>
                  </View>
                </View>
              </View>
            </View>

            {/* Stats Cards */}
            <View style={styles.statsSection}>
              <View style={styles.statCardLarge}>
                <ThemedText style={styles.statCardTitle}>Current Amount</ThemedText>
                <ThemedText style={[styles.statCardValue, { color: "#a855f7" }]}>
                  {formatCurrency(selectedGoal.currentAmount)}
                </ThemedText>
              </View>

              <View style={styles.statCardLarge}>
                <ThemedText style={styles.statCardTitle}>Target Amount</ThemedText>
                <ThemedText style={[styles.statCardValue, { color: "#7c3aed" }]}>
                  {formatCurrency(selectedGoal.targetAmount)}
                </ThemedText>
              </View>

              <View style={styles.statCardLarge}>
                <ThemedText style={styles.statCardTitle}>Remaining</ThemedText>
                <ThemedText style={[styles.statCardValue, { color: remainingAmount > 0 ? "#d946ef" : "#a855f7" }]}>
                  {remainingAmount > 0 ? formatCurrency(remainingAmount) : "Complete! 🎉"}
                </ThemedText>
              </View>
            </View>

            {/* AI Insights */}
            <View style={styles.insightsSection}>
              <View style={styles.sectionHeader}>
                <IconSymbol name="sparkles" size={20} color="#a855f7" />
                <ThemedText style={styles.sectionTitle}>AI Insights</ThemedText>
              </View>

              <View style={styles.insightCardNew}>
                <View style={[styles.insightIconContainer, { backgroundColor: "#ede9fe" }]}>
                  <IconSymbol name="lightbulb" size={18} color="#a855f7" />
                </View>
                <View style={styles.insightTextContainer}>
                  <ThemedText style={styles.insightTitleNew}>Monthly Target</ThemedText>
                  <ThemedText style={styles.insightContentNew}>
                    Save {formatCurrency(monthlyTarget)} per month to reach your goal
                  </ThemedText>
                </View>
              </View>

              <View style={styles.insightCardNew}>
                <View style={[styles.insightIconContainer, { backgroundColor: "#ede9fe" }]}>
                  <IconSymbol name="chart.bar" size={18} color="#7c3aed" />
                </View>
                <View style={styles.insightTextContainer}>
                  <ThemedText style={styles.insightTitleNew}>Progress Status</ThemedText>
                  <ThemedText style={styles.insightContentNew}>
                    {progressPercentage >= 100 ? "Congratulations! Goal achieved!" :
                     progressPercentage >= 75 ? "Almost there! Keep it up!" :
                     progressPercentage >= 50 ? "Great progress so far!" :
                     progressPercentage >= 25 ? "Good start, stay consistent!" :
                     "Just getting started, you got this!"}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.insightCardNew}>
                <View style={[styles.insightIconContainer, { backgroundColor: "#ede9fe" }]}>
                  <IconSymbol name="clock" size={18} color="#d946ef" />
                </View>
                <View style={styles.insightTextContainer}>
                  <ThemedText style={styles.insightTitleNew}>Timeline</ThemedText>
                  <ThemedText style={styles.insightContentNew}>
                    {daysLeft > 0 ? `${daysLeft} days remaining` : "Past target date"}
                  </ThemedText>
                </View>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionsSection}>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: "#3B82F6" }]}
                onPress={() => {
                  setShowDetailsModal(false);
                  openUpdateModal(selectedGoal);
                }}
              >
                <IconSymbol name="plus.circle" size={20} color="#FFFFFF" />
                <ThemedText style={styles.primaryButtonText}>Update Progress</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryButton, {
                  backgroundColor: isDark ? "#1F2937" : "#F3F4F6",
                  borderColor: isDark ? "#374151" : "#D1D5DB"
                }]}
                onPress={() => {
                  setShowDetailsModal(false);
                  router.push("/chat");
                }}
              >
                <IconSymbol name="sparkles" size={20} color="#F59E0B" />
                <ThemedText style={[styles.secondaryButtonText, { color: isDark ? "#F3F4F6" : "#374151" }]}>
                  Get AI Help
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? "#111827" : "#faf8ff" },
      ]}
    >
      <View style={styles.header}>
        <ThemedText style={[styles.headerTitle, { fontFamily: Fonts.rounded }]}>
          Financial Goals
        </ThemedText>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: "#a855f7" }]}
          onPress={() => {
            resetForm();
            setShowCreateModal(true);
          }}
        >
          <IconSymbol name="plus" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* AI Assistant Banner */}
        <TouchableOpacity
          style={[
            styles.aiBanner,
            { backgroundColor: isDark ? "#1E293B" : "#ffffff" },
          ]}
          onPress={() => router.push("/chat")}
        >
          <View style={styles.aiIconContainer}>
            <IconSymbol name="sparkles" size={24} color="#a855f7" />
          </View>
          <View style={styles.aiBannerContent}>
            <ThemedText style={styles.aiBannerTitle}>
              AI Financial Coach
            </ThemedText>
            <ThemedText style={styles.aiBannerText}>
              Get personalized advice and strategies to reach your goals faster
            </ThemedText>
          </View>
          <IconSymbol name="chevron.right" size={20} color="#8c52bd" />
        </TouchableOpacity>

        {/* Active Goals */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Active Goals</ThemedText>
          {goals.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol name="target" size={48} color="#6B7280" />
              <ThemedText style={styles.emptyStateTitle}>
                No Goals Yet
              </ThemedText>
              <ThemedText style={styles.emptyStateText}>
                Create your first financial goal to get started with AI-powered
                assistance
              </ThemedText>
            </View>
          ) : (
            goals.map((goal) => <GoalCard key={goal.id} goal={goal} />)
          )}
        </View>

        {/* Create New Goal Categories */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Create New Goal</ThemedText>
          <View style={styles.categoriesGrid}>
            {goalCategories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </View>
        </View>

        {/* AI Insights */}
        <TouchableOpacity
          style={[
            styles.insightsCard,
            { backgroundColor: isDark ? "#1F2937" : "#ffffff" },
          ]}
          onPress={() => router.push("/chat")}
        >
          <View style={styles.insightsHeader}>
            <IconSymbol name="chart.bar.xaxis" size={24} color="#a855f7" />
            <ThemedText style={styles.insightsTitle}>Goal Insights</ThemedText>
          </View>
          <ThemedText style={styles.insightsText}>
            You're on track to complete 2 of 3 goals by their target dates. Ask
            AI for optimization strategies.
          </ThemedText>
          <View style={styles.insightsFooter}>
            <ThemedText style={[styles.insightsLink, { color: "#a855f7" }]}>
              View Detailed Analysis →
            </ThemedText>
          </View>
        </TouchableOpacity>
      </ScrollView>

      <CreateGoalModal />
      <UpdateProgressModal />
      <GoalDetailsModal />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  aiBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  aiIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#efe1ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  aiBannerContent: {
    flex: 1,
  },
  aiBannerTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  aiBannerText: {
    fontSize: 14,
    opacity: 0.7,
  },
  section: {
    marginBottom: 40,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 20,
    color: "#6b21a8",
  },
  goalCard: {
    padding: 24,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  goalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  goalInfo: {
    flex: 1,
  },
  goalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#efe1ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  goalDescription: {
    fontSize: 14,
    opacity: 0.7,
  },
  aiButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#efe1ff",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  aiButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#a855f7",
    marginLeft: 4,
  },
  goalProgress: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  progressContainer: {
    position: "relative",
    marginRight: 20,
    justifyContent: "center",
    alignItems: "center",
    width: 90,
    height: 90,
  },
  progressCircle: {
    backgroundColor: "transparent",
  },
  progressText: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    width: 90,
    height: 90,
  },
  progressPercentage: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    color: "#a855f7",
  },
  goalAmounts: {
    flex: 1,
  },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  amountLabel: {
    fontSize: 14,
    opacity: 0.7,
  },
  amountValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  goalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priorityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: "600",
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  categoryCard: {
    width: (width - 52) / 2,
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  categoryIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  categoryDescription: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: "center",
    lineHeight: 16,
  },
  insightsCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  insightsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  insightsTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 12,
  },
  insightsText: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 20,
    marginBottom: 12,
  },
  insightsFooter: {
    alignItems: "flex-end",
  },
  insightsLink: {
    fontSize: 14,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    textAlign: "center",
    opacity: 0.7,
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  modalContainer: {
    flex: 1,
  },
  modalContent: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0, 0, 0, 0.1)",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  cancelButton: {
    fontSize: 16,
    color: "#6B7280",
  },
  saveButton: {
    fontSize: 16,
    fontWeight: "600",
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  formField: {
    marginBottom: 20,
  },
  formRow: {
    flexDirection: "row",
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  fieldSubtext: {
    fontSize: 14,
    opacity: 0.7,
    marginTop: 4,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    borderColor: "#e9d5ff",
    backgroundColor: "#ffffff",
    shadowColor: "#a855f7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  textArea: {
    height: 80,
    textAlignVertical: "top",
  },
  categorySelector: {
    flexDirection: "row",
  },
  categoryOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryOptionText: {
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 6,
  },
  prioritySelector: {
    flexDirection: "row",
    gap: 12,
  },
  priorityOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  priorityOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  switch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  updateForm: {
    padding: 20,
    flex: 1,
  },
  updateGoalTitle: {
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 20,
    textAlign: "center",
  },
  updateInput: {
    fontSize: 24,
    textAlign: "center",
    paddingVertical: 16,
  },
  progressPreview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.1)",
  },
  previewLabel: {
    fontSize: 18,
    fontWeight: "600",
  },
  previewValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  // Goal Details Modal Styles - New Clean Design
  detailsModalContainer: {
    flex: 1,
  },
  detailsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  detailsContent: {
    flex: 1,
  },
  heroSection: {
    paddingHorizontal: 20,
    paddingVertical: 32,
    alignItems: "center",
    backgroundColor: "#ffffff",
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  heroContent: {
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
    color: "#a855f7",
  },
  heroSubtitle: {
    fontSize: 16,
    opacity: 0.6,
    textAlign: "center",
    marginBottom: 32,
    color: "#8c52bd",
  },
  progressDisplayContainer: {
    width: "100%",
    marginTop: 20,
  },
  progressInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  progressPercentage: {
    fontSize: 32,
    fontWeight: "800",
    color: "#a855f7",
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#8c52bd",
    opacity: 0.8,
  },
  progressBarContainer: {
    width: "100%",
  },
  progressBarTrack: {
    width: "100%",
    height: 8,
    backgroundColor: "#ede9fe",
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#a855f7",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#a855f7",
    borderRadius: 12,
    shadowColor: "#a855f7",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  statsSection: {
    paddingHorizontal: 20,
    marginBottom: 32,
    gap: 12,
  },
  statCardLarge: {
    backgroundColor: "#ffffff",
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statCardTitle: {
    fontSize: 14,
    fontWeight: "600",
    opacity: 0.6,
    marginBottom: 8,
  },
  statCardValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  insightsSection: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginLeft: 8,
  },
  insightCardNew: {
    backgroundColor: "#ffffff",
    flexDirection: "row",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    shadowColor: "#a855f7",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  insightIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  insightTextContainer: {
    flex: 1,
  },
  insightTitleNew: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  insightContentNew: {
    fontSize: 14,
    opacity: 0.7,
    lineHeight: 18,
  },
  actionsSection: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
