import { OpenAI } from 'openai';
import { config } from '../config.js';
import { queryDocuments } from './queryService.js';
import { generateFinancialSummary, analyzeExpensePatterns, calculateFinancialMetrics } from './financialTools.js';

const openai = new OpenAI({
  apiKey: config.openai.apiKey
});

/**
 * Financial Agent Orchestrator
 * Implements Anthropic's orchestrator-workers pattern for financial analysis
 */
export class FinancialAgent {
  constructor(userId) {
    this.userId = userId;
    this.conversationHistory = [];
    this.tools = this.initializeTools();
  }

  initializeTools() {
    return {
      document_search: {
        name: 'document_search',
        description: 'Search through user financial documents for specific information',
        parameters: {
          query: 'string - the search query',
          document_type: 'string - optional filter (invoice, statement, receipt, etc.)'
        },
        execute: async (params) => {
          return await queryDocuments(params.query, this.userId);
        }
      },

      expense_analysis: {
        name: 'expense_analysis',
        description: 'Analyze expense patterns and categorize spending',
        parameters: {
          time_period: 'string - time period to analyze (month, quarter, year)',
          category_filter: 'string - optional category to focus on'
        },
        execute: async (params) => {
          const documents = await queryDocuments('expenses costs spending', this.userId);
          return await analyzeExpensePatterns(documents, params.time_period);
        }
      },

      financial_summary: {
        name: 'financial_summary',
        description: 'Generate comprehensive financial summary and insights',
        parameters: {
          report_type: 'string - type of summary (monthly, quarterly, annual)',
          focus_areas: 'array - specific areas to focus on'
        },
        execute: async (params) => {
          const documents = await queryDocuments('income revenue expenses', this.userId);
          return await generateFinancialSummary(documents, params.report_type);
        }
      },

      metric_calculation: {
        name: 'metric_calculation',
        description: 'Calculate specific financial metrics and ratios',
        parameters: {
          metrics: 'array - list of metrics to calculate (profit_margin, cash_flow, etc.)',
          time_period: 'string - period for calculation'
        },
        execute: async (params) => {
          const documents = await queryDocuments('financial data metrics', this.userId);
          return await calculateFinancialMetrics(documents, params.metrics);
        }
      }
    };
  }

  /**
   * Main agent entry point - implements routing workflow
   */
  async processQuery(userQuery) {
    try {
      // Step 1: Route the query to appropriate workflow
      const queryClassification = await this.classifyQuery(userQuery);

      // Step 2: Execute appropriate workflow based on classification
      switch (queryClassification.type) {
        case 'simple_search':
          return await this.simpleSearchWorkflow(userQuery, queryClassification);

        case 'financial_analysis':
          return await this.financialAnalysisWorkflow(userQuery, queryClassification);

        case 'complex_multi_step':
          return await this.orchestratorWorkflow(userQuery, queryClassification);

        case 'comparative_analysis':
          return await this.evaluatorOptimizerWorkflow(userQuery, queryClassification);

        default:
          return await this.fallbackWorkflow(userQuery);
      }

    } catch (error) {
      console.error('Financial agent error:', error);
      return {
        success: false,
        error: 'I encountered an error while processing your request. Please try again.',
        type: 'error'
      };
    }
  }

  /**
   * Workflow: Query Classification (Routing Pattern)
   */
  async classifyQuery(query) {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `You are a financial query classifier. Analyze the user's question and classify it into one of these types:

1. simple_search: Direct search for specific information (documents, amounts, dates)
2. financial_analysis: Requires calculation, analysis, or pattern recognition
3. complex_multi_step: Needs multiple tools and analysis steps
4. comparative_analysis: Comparing different periods, categories, or metrics

Return JSON with:
{
  "type": "classification_type",
  "confidence": 0.9,
  "reasoning": "why this classification",
  "suggested_tools": ["tool1", "tool2"],
  "complexity": "low|medium|high"
}`
        },
        {
          role: 'user',
          content: query
        }
      ],
      max_tokens: 300,
      temperature: 0.2
    });

    try {
      return JSON.parse(completion.choices[0].message.content);
    } catch (error) {
      return {
        type: 'simple_search',
        confidence: 0.5,
        reasoning: 'Failed to parse classification, defaulting to simple search',
        suggested_tools: ['document_search'],
        complexity: 'low'
      };
    }
  }

  /**
   * Workflow: Simple Search (Direct query)
   */
  async simpleSearchWorkflow(query, classification) {
    const searchResults = await this.tools.document_search.execute({ query });

    if (searchResults.length === 0) {
      return {
        success: true,
        response: "I couldn't find any relevant documents for your query. Try uploading more financial documents first.",
        type: 'no_results'
      };
    }

    const answer = await this.generateAnswer(query, searchResults, 'simple');

    return {
      success: true,
      response: answer,
      sources: searchResults.slice(0, 3),
      type: 'simple_search'
    };
  }

  /**
   * Workflow: Financial Analysis (Prompt Chaining)
   */
  async financialAnalysisWorkflow(query, classification) {
    // Step 1: Gather relevant documents
    const documents = await this.tools.document_search.execute({
      query: query + ' financial data'
    });

    // Step 2: Analyze the data
    const analysis = await this.tools.expense_analysis.execute({
      time_period: 'recent',
      category_filter: null
    });

    // Step 3: Generate insights
    const insights = await this.generateFinancialInsights(query, documents, analysis);

    // Step 4: Create comprehensive response
    const response = await this.synthesizeAnalysisResponse(query, insights, analysis);

    return {
      success: true,
      response: response,
      analysis: analysis,
      sources: documents.slice(0, 3),
      type: 'financial_analysis'
    };
  }

  /**
   * Workflow: Orchestrator-Workers (Complex Multi-step)
   */
  async orchestratorWorkflow(query, classification) {
    // Orchestrator decides what tasks are needed
    const taskPlan = await this.planTasks(query, classification);

    const results = [];

    // Execute tasks in parallel where possible
    for (const task of taskPlan.tasks) {
      if (task.parallel && taskPlan.tasks.filter(t => t.parallel).length > 1) {
        // Execute parallel tasks
        const parallelTasks = taskPlan.tasks.filter(t => t.parallel);
        const parallelResults = await Promise.all(
          parallelTasks.map(t => this.executeTask(t))
        );
        results.push(...parallelResults);
        break; // Skip other parallel tasks as they're already executed
      } else {
        // Execute sequential tasks
        const result = await this.executeTask(task);
        results.push(result);
      }
    }

    // Synthesize all results
    const finalResponse = await this.synthesizeResults(query, results);

    return {
      success: true,
      response: finalResponse,
      tasks_executed: taskPlan.tasks.length,
      results: results,
      type: 'complex_analysis'
    };
  }

  /**
   * Workflow: Evaluator-Optimizer (Iterative refinement)
   */
  async evaluatorOptimizerWorkflow(query, classification) {
    let iteration = 0;
    let currentResponse = null;
    const maxIterations = 3;

    while (iteration < maxIterations) {
      // Generate response
      if (iteration === 0) {
        currentResponse = await this.generateInitialAnalysis(query);
      } else {
        currentResponse = await this.refineAnalysis(query, currentResponse, feedback);
      }

      // Evaluate response
      const evaluation = await this.evaluateResponse(query, currentResponse);

      // Check if good enough
      if (evaluation.quality_score >= 0.8 || iteration === maxIterations - 1) {
        break;
      }

      // Get feedback for improvement
      const feedback = await this.generateFeedback(query, currentResponse, evaluation);
      iteration++;
    }

    return {
      success: true,
      response: currentResponse.content,
      iterations: iteration + 1,
      final_score: currentResponse.quality_score,
      type: 'optimized_analysis'
    };
  }

  /**
   * Helper: Generate contextual answer
   */
  async generateAnswer(query, documents, complexity = 'simple') {
    const systemPrompt = complexity === 'simple'
      ? 'You are a helpful financial assistant. Answer the user\'s question based on their financial documents. Be concise and specific.'
      : 'You are a financial analyst. Provide detailed analysis with insights, trends, and actionable recommendations based on the financial data.';

    const context = documents.map(doc =>
      `Document: ${doc.fileName}\nType: ${doc.documentType}\nContent: ${doc.summary || doc.content?.substring(0, 500)}`
    ).join('\n\n');

    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Question: ${query}\n\nFinancial Documents:\n${context}\n\nAnswer:`
        }
      ],
      max_tokens: complexity === 'simple' ? 200 : 400,
      temperature: 0.3
    });

    return completion.choices[0].message.content;
  }

  /**
   * Helper: Plan tasks for orchestrator workflow
   */
  async planTasks(query, classification) {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `You are a financial task planner. Break down complex financial queries into executable tasks.

Available tools: ${Object.keys(this.tools).join(', ')}

Return JSON with:
{
  "tasks": [
    {
      "tool": "tool_name",
      "params": {"param": "value"},
      "description": "what this task does",
      "parallel": false
    }
  ],
  "reasoning": "why these tasks are needed"
}`
        },
        {
          role: 'user',
          content: `Query: ${query}\nComplexity: ${classification.complexity}`
        }
      ],
      max_tokens: 400,
      temperature: 0.2
    });

    try {
      return JSON.parse(completion.choices[0].message.content);
    } catch (error) {
      return {
        tasks: [
          { tool: 'document_search', params: { query }, description: 'Search for relevant documents', parallel: false }
        ],
        reasoning: 'Fallback to simple search due to parsing error'
      };
    }
  }

  /**
   * Helper: Execute individual task
   */
  async executeTask(task) {
    try {
      if (this.tools[task.tool]) {
        const result = await this.tools[task.tool].execute(task.params);
        return {
          task: task.description,
          tool: task.tool,
          result: result,
          success: true
        };
      } else {
        return {
          task: task.description,
          tool: task.tool,
          result: null,
          success: false,
          error: 'Tool not found'
        };
      }
    } catch (error) {
      return {
        task: task.description,
        tool: task.tool,
        result: null,
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Add query to conversation history
   */
  addToHistory(query, response) {
    this.conversationHistory.push({
      timestamp: new Date().toISOString(),
      query: query,
      response: response,
      type: response.type
    });

    // Keep only last 10 interactions
    if (this.conversationHistory.length > 10) {
      this.conversationHistory = this.conversationHistory.slice(-10);
    }
  }

  // Additional workflow methods would be implemented here...
  async generateFinancialInsights(query, documents, analysis) {
    // Implementation for financial insights
    return `Financial insights based on ${documents.length} documents and analysis patterns.`;
  }

  async synthesizeAnalysisResponse(query, insights, analysis) {
    // Implementation for synthesis
    return insights;
  }

  async synthesizeResults(query, results) {
    // Implementation for result synthesis
    return `Comprehensive analysis based on ${results.length} completed tasks.`;
  }

  async fallbackWorkflow(query) {
    return await this.simpleSearchWorkflow(query, { type: 'simple_search', complexity: 'low' });
  }

  // Evaluator-optimizer helper methods
  async generateInitialAnalysis(query) {
    const documents = await this.tools.document_search.execute({ query });
    const content = await this.generateAnswer(query, documents, 'complex');
    return { content, iteration: 0 };
  }

  async evaluateResponse(query, response) {
    return { quality_score: 0.7, areas_for_improvement: [] };
  }

  async generateFeedback(query, response, evaluation) {
    return 'Consider adding more specific financial metrics and comparisons.';
  }

  async refineAnalysis(query, currentResponse, feedback) {
    return { ...currentResponse, iteration: currentResponse.iteration + 1 };
  }
}

export default FinancialAgent;