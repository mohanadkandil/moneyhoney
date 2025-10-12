import { OpenAI } from 'openai';
import { config } from '../config.js';

const openai = new OpenAI({
  apiKey: config.openai.apiKey
});

/**
 * Financial Tools - Following Anthropic's ACI (Agent-Computer Interface) principles
 * These tools are designed to be easily understood and used by LLMs
 */

/**
 * Generate comprehensive financial summary
 * @param {Array} documents - Financial documents to analyze
 * @param {string} reportType - Type of report (monthly, quarterly, annual)
 * @returns {Object} Financial summary with insights
 */
export async function generateFinancialSummary(documents, reportType = 'monthly') {
  try {
    if (!documents || documents.length === 0) {
      return {
        success: false,
        message: 'No financial documents available for analysis'
      };
    }

    // Extract financial data from documents
    const financialData = extractFinancialData(documents);

    // Calculate key metrics
    const metrics = calculateKeyMetrics(financialData);

    // Generate AI insights
    const insights = await generateAIInsights(financialData, metrics, reportType);

    return {
      success: true,
      period: reportType,
      metrics: metrics,
      insights: insights,
      documentCount: documents.length,
      generatedAt: new Date().toISOString(),
      summary: formatSummary(metrics, insights)
    };

  } catch (error) {
    console.error('Financial summary generation error:', error);
    return {
      success: false,
      message: 'Error generating financial summary',
      error: error.message
    };
  }
}

/**
 * Analyze expense patterns and categorize spending
 * @param {Array} documents - Documents containing expense data
 * @param {string} timePeriod - Period to analyze (month, quarter, year)
 * @returns {Object} Expense analysis with patterns and categories
 */
export async function analyzeExpensePatterns(documents, timePeriod = 'month') {
  try {
    const expenseData = extractExpenseData(documents);

    if (expenseData.length === 0) {
      return {
        success: false,
        message: 'No expense data found in documents'
      };
    }

    // Categorize expenses
    const categories = categorizeExpenses(expenseData);

    // Identify patterns
    const patterns = identifySpendingPatterns(expenseData, timePeriod);

    // Calculate trends
    const trends = calculateExpenseTrends(expenseData, timePeriod);

    // Generate recommendations
    const recommendations = await generateExpenseRecommendations(categories, patterns, trends);

    return {
      success: true,
      period: timePeriod,
      totalExpenses: expenseData.reduce((sum, exp) => sum + exp.amount, 0),
      categories: categories,
      patterns: patterns,
      trends: trends,
      recommendations: recommendations,
      topExpenses: expenseData.sort((a, b) => b.amount - a.amount).slice(0, 5)
    };

  } catch (error) {
    console.error('Expense analysis error:', error);
    return {
      success: false,
      message: 'Error analyzing expense patterns',
      error: error.message
    };
  }
}

/**
 * Calculate specific financial metrics and ratios
 * @param {Array} documents - Financial documents
 * @param {Array} requestedMetrics - List of metrics to calculate
 * @returns {Object} Calculated metrics with explanations
 */
export async function calculateFinancialMetrics(documents, requestedMetrics = []) {
  try {
    const financialData = extractFinancialData(documents);

    const availableMetrics = {
      'total_income': () => calculateTotalIncome(financialData),
      'total_expenses': () => calculateTotalExpenses(financialData),
      'net_income': () => calculateNetIncome(financialData),
      'expense_ratio': () => calculateExpenseRatio(financialData),
      'savings_rate': () => calculateSavingsRate(financialData),
      'cash_flow': () => calculateCashFlow(financialData),
      'expense_growth': () => calculateExpenseGrowth(financialData),
      'income_growth': () => calculateIncomeGrowth(financialData)
    };

    const results = {};

    // Calculate requested metrics or all if none specified
    const metricsToCalculate = requestedMetrics.length > 0
      ? requestedMetrics
      : Object.keys(availableMetrics);

    for (const metric of metricsToCalculate) {
      if (availableMetrics[metric]) {
        results[metric] = availableMetrics[metric]();
      }
    }

    // Generate explanations
    const explanations = await generateMetricExplanations(results);

    return {
      success: true,
      metrics: results,
      explanations: explanations,
      calculatedAt: new Date().toISOString(),
      dataPoints: financialData.length
    };

  } catch (error) {
    console.error('Metric calculation error:', error);
    return {
      success: false,
      message: 'Error calculating financial metrics',
      error: error.message
    };
  }
}

/**
 * Extract financial data from documents
 */
function extractFinancialData(documents) {
  const financialData = [];

  documents.forEach(doc => {
    // Extract amounts from document content
    const amounts = extractAmountsFromText(doc.content || doc.summary || '');

    // Extract dates
    const dates = extractDatesFromText(doc.content || doc.summary || '');

    // Determine if income or expense based on document type and content
    const type = determineTransactionType(doc);

    amounts.forEach((amount, index) => {
      financialData.push({
        amount: parseFloat(amount.replace(/[^0-9.-]/g, '')),
        type: type,
        date: dates[index] || doc.uploadDate || new Date().toISOString(),
        source: doc.fileName,
        documentType: doc.documentType,
        category: categorizeFromContent(doc.content || doc.summary || '')
      });
    });
  });

  return financialData.filter(item => !isNaN(item.amount) && item.amount > 0);
}

/**
 * Extract expense-specific data
 */
function extractExpenseData(documents) {
  const expenseData = extractFinancialData(documents);
  return expenseData.filter(item => item.type === 'expense');
}

/**
 * Calculate key financial metrics
 */
function calculateKeyMetrics(financialData) {
  const income = financialData.filter(item => item.type === 'income');
  const expenses = financialData.filter(item => item.type === 'expense');

  const totalIncome = income.reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);

  return {
    totalIncome: totalIncome,
    totalExpenses: totalExpenses,
    netIncome: totalIncome - totalExpenses,
    expenseRatio: totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0,
    savingsRate: totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0,
    transactionCount: financialData.length,
    averageTransaction: financialData.length > 0 ? (totalIncome + totalExpenses) / financialData.length : 0
  };
}

/**
 * Categorize expenses into logical groups
 */
function categorizeExpenses(expenseData) {
  const categories = {};

  expenseData.forEach(expense => {
    const category = expense.category || 'Other';
    if (!categories[category]) {
      categories[category] = {
        total: 0,
        count: 0,
        items: []
      };
    }

    categories[category].total += expense.amount;
    categories[category].count += 1;
    categories[category].items.push(expense);
  });

  // Sort categories by total amount
  return Object.fromEntries(
    Object.entries(categories).sort(([,a], [,b]) => b.total - a.total)
  );
}

/**
 * Identify spending patterns
 */
function identifySpendingPatterns(expenseData, timePeriod) {
  const patterns = {
    highestSpendingDay: null,
    mostFrequentCategory: null,
    averageTransactionSize: 0,
    spendingTrend: 'stable'
  };

  if (expenseData.length === 0) return patterns;

  // Group by day to find highest spending day
  const dailySpending = {};
  expenseData.forEach(expense => {
    const day = new Date(expense.date).toLocaleDateString('en-US', { weekday: 'long' });
    dailySpending[day] = (dailySpending[day] || 0) + expense.amount;
  });

  patterns.highestSpendingDay = Object.entries(dailySpending)
    .sort(([,a], [,b]) => b - a)[0]?.[0];

  // Find most frequent category
  const categoryCount = {};
  expenseData.forEach(expense => {
    const category = expense.category || 'Other';
    categoryCount[category] = (categoryCount[category] || 0) + 1;
  });

  patterns.mostFrequentCategory = Object.entries(categoryCount)
    .sort(([,a], [,b]) => b - a)[0]?.[0];

  patterns.averageTransactionSize = expenseData.reduce((sum, exp) => sum + exp.amount, 0) / expenseData.length;

  return patterns;
}

/**
 * Calculate expense trends over time
 */
function calculateExpenseTrends(expenseData, timePeriod) {
  // Group expenses by time period
  const periodData = {};

  expenseData.forEach(expense => {
    const date = new Date(expense.date);
    let period;

    if (timePeriod === 'month') {
      period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    } else if (timePeriod === 'quarter') {
      const quarter = Math.floor(date.getMonth() / 3) + 1;
      period = `${date.getFullYear()}-Q${quarter}`;
    } else {
      period = String(date.getFullYear());
    }

    periodData[period] = (periodData[period] || 0) + expense.amount;
  });

  const periods = Object.keys(periodData).sort();
  const trend = periods.length > 1
    ? (periodData[periods[periods.length - 1]] - periodData[periods[0]]) / periodData[periods[0]] * 100
    : 0;

  return {
    periods: periodData,
    trend: trend,
    direction: trend > 5 ? 'increasing' : trend < -5 ? 'decreasing' : 'stable'
  };
}

// Utility functions for extracting data
function extractAmountsFromText(text) {
  const amountRegex = /\$?[\d,]+(?:\.\d{2})?/g;
  return text.match(amountRegex) || [];
}

function extractDatesFromText(text) {
  const dateRegex = /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/g;
  return text.match(dateRegex) || [];
}

function determineTransactionType(doc) {
  const content = (doc.content || doc.summary || '').toLowerCase();
  const fileName = doc.fileName.toLowerCase();

  if (content.includes('salary') || content.includes('income') ||
      fileName.includes('salary') || fileName.includes('income')) {
    return 'income';
  }

  return 'expense'; // Default to expense
}

function categorizeFromContent(content) {
  const lowerContent = content.toLowerCase();

  const categories = {
    'Food & Dining': ['restaurant', 'food', 'dining', 'meal', 'grocery'],
    'Transportation': ['uber', 'taxi', 'gas', 'fuel', 'transport', 'parking'],
    'Utilities': ['electric', 'gas', 'water', 'internet', 'phone', 'utility'],
    'Entertainment': ['movie', 'entertainment', 'game', 'music', 'streaming'],
    'Healthcare': ['medical', 'doctor', 'hospital', 'pharmacy', 'health'],
    'Shopping': ['shopping', 'store', 'retail', 'purchase', 'buy'],
    'Bills': ['bill', 'payment', 'subscription', 'monthly', 'rent']
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some(keyword => lowerContent.includes(keyword))) {
      return category;
    }
  }

  return 'Other';
}

// AI-powered functions
async function generateAIInsights(financialData, metrics, reportType) {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a financial advisor. Analyze the financial data and provide 3-4 key insights and actionable recommendations.'
        },
        {
          role: 'user',
          content: `Financial Summary for ${reportType}:
Total Income: $${metrics.totalIncome}
Total Expenses: $${metrics.totalExpenses}
Net Income: $${metrics.netIncome}
Expense Ratio: ${metrics.expenseRatio.toFixed(1)}%
Savings Rate: ${metrics.savingsRate.toFixed(1)}%
Transaction Count: ${metrics.transactionCount}

Provide insights and recommendations:`
        }
      ],
      max_tokens: 300,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('AI insights generation error:', error);
    return 'Unable to generate AI insights at this time.';
  }
}

async function generateExpenseRecommendations(categories, patterns, trends) {
  try {
    const topCategories = Object.entries(categories)
      .slice(0, 3)
      .map(([cat, data]) => `${cat}: $${data.total.toFixed(2)}`);

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a financial advisor specializing in expense optimization. Provide practical recommendations.'
        },
        {
          role: 'user',
          content: `Expense Analysis:
Top Categories: ${topCategories.join(', ')}
Spending Trend: ${trends.direction}
Most Frequent Category: ${patterns.mostFrequentCategory}
Average Transaction: $${patterns.averageTransactionSize?.toFixed(2)}

Provide 3 specific recommendations for expense optimization:`
        }
      ],
      max_tokens: 200,
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (error) {
    console.error('Recommendations generation error:', error);
    return 'Unable to generate recommendations at this time.';
  }
}

async function generateMetricExplanations(metrics) {
  const explanations = {};

  for (const [metric, value] of Object.entries(metrics)) {
    explanations[metric] = getMetricExplanation(metric, value);
  }

  return explanations;
}

function getMetricExplanation(metric, value) {
  const explanations = {
    'total_income': `Total income represents all money received during the period.`,
    'total_expenses': `Total expenses represent all money spent during the period.`,
    'net_income': value >= 0
      ? `Positive net income of $${value.toFixed(2)} means you earned more than you spent.`
      : `Negative net income of $${Math.abs(value).toFixed(2)} means you spent more than you earned.`,
    'expense_ratio': `Expense ratio of ${value.toFixed(1)}% shows what percentage of income goes to expenses.`,
    'savings_rate': value >= 0
      ? `Savings rate of ${value.toFixed(1)}% is the percentage of income you're saving.`
      : `Negative savings rate indicates spending exceeds income.`
  };

  return explanations[metric] || `${metric}: ${value}`;
}

function formatSummary(metrics, insights) {
  return `📊 Financial Summary:
• Total Income: $${metrics.totalIncome.toFixed(2)}
• Total Expenses: $${metrics.totalExpenses.toFixed(2)}
• Net Income: $${metrics.netIncome.toFixed(2)}
• Savings Rate: ${metrics.savingsRate.toFixed(1)}%

💡 Key Insights: ${insights}`;
}

// Individual metric calculators
function calculateTotalIncome(financialData) {
  return financialData
    .filter(item => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);
}

function calculateTotalExpenses(financialData) {
  return financialData
    .filter(item => item.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);
}

function calculateNetIncome(financialData) {
  const income = calculateTotalIncome(financialData);
  const expenses = calculateTotalExpenses(financialData);
  return income - expenses;
}

function calculateExpenseRatio(financialData) {
  const income = calculateTotalIncome(financialData);
  const expenses = calculateTotalExpenses(financialData);
  return income > 0 ? (expenses / income) * 100 : 0;
}

function calculateSavingsRate(financialData) {
  const income = calculateTotalIncome(financialData);
  const expenses = calculateTotalExpenses(financialData);
  return income > 0 ? ((income - expenses) / income) * 100 : 0;
}

function calculateCashFlow(financialData) {
  return calculateNetIncome(financialData);
}

function calculateExpenseGrowth(financialData) {
  // Simplified calculation - would need more sophisticated time-based analysis
  return 0;
}

function calculateIncomeGrowth(financialData) {
  // Simplified calculation - would need more sophisticated time-based analysis
  return 0;
}