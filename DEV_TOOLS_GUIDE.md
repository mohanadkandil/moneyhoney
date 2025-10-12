# Developer Tools Guide

MoneyHoney includes powerful developer tools to help you test and iterate on AI-generated content.

## Accessing Dev Tools

1. Open the app
2. Navigate to the **Explore** tab (bottom navigation)
3. Expand the **🔧 Developer Tools** section
4. Choose your tool:
   - **📊 Story Generator Tool** - Test AI story generation
   - **💡 AI Insights Prompt Tester** - Iterate on insights prompts

## Tool 1: Story Generator (`/dev-stories`)

### Purpose
Generate and preview AI-powered financial stories for any month with spending data.

### Features
- **Month Selection**: Pick any month with available data
- **Quick Selectors**: Jump to last month, this month, or next month
- **Data Preview**: See spending totals, budget, and categories
- **Story Preview**: View generated stories as bubbles
- **Story Details**: Inspect each story's content, emoji, and gradient
- **Full Viewer**: Tap stories to see them in the full story viewer

### How to Use

1. **Select a Month**
   - Enter year and month manually (e.g., 2025, 10)
   - Or use quick select buttons (Last/This/Next Month)

2. **Generate Stories**
   - Click "Generate Stories"
   - Wait for AI generation (uses Gemini 2.0 Flash)
   - Stories appear in bubble format

3. **Review Stories**
   - See 5 AI-generated stories
   - Each has: emoji, title, summary, gradient colors
   - Tap to view in full screen

4. **Iterate**
   - Test different months
   - Compare story quality
   - Use to refine story generation prompts in `services/story-generator.ts:82-113`

### Story Types
- **Spending Insight** (📊) - Analysis of spending patterns
- **Saving Tip** (💰) - Actionable savings advice
- **Budget Alert** (⚠️) - Warnings about budget issues
- **Achievement** (🎉) - Positive milestones
- **Category Breakdown** (🔍) - Deep dive into categories

### Use Cases
- Test story generation before deploying
- Compare story quality across months
- Validate AI output format
- Debug story creation issues
- Demo features to stakeholders

---

## Tool 2: AI Insights Prompt Tester (`/dev-insights`)

### Purpose
Iterate on the AI prompt used for generating monthly spending insights.

### Features
- **Month Selection**: Choose any month with data
- **Prompt Editor**: Edit the AI prompt in real-time
- **Live Preview**: See insights generated with your custom prompt
- **Reset Option**: Restore default prompt
- **Variable Support**: Use placeholders for dynamic data

### How to Use

1. **Select a Month**
   - Scroll through available months
   - Select the month you want to test

2. **Edit the Prompt**
   - Modify the prompt in the text editor
   - Use `${monthName}` for current month
   - Use `${historicalData}` for all spending history

3. **Generate Insights**
   - Click "Generate AI Insights"
   - AI analyzes spending using your prompt
   - Results appear below

4. **Iterate**
   - Adjust tone, style, and requirements
   - Regenerate to see changes
   - Compare results
   - Reset to default if needed

### Default Prompt Structure

```
You are a high-energy, sharp-tongued financial analyst...

Output Style:
- 3 to 6 bullet points
- Fast, sharp observations
- Mix real insight with playful attitude

Content Requirements:
- Compare this month to previous months
- Mention biggest spending area
- Call out repeating habits
- Highlight smart behaviors
- Give actionable nudge

Tone:
- Modern, confident, hype energy
- Examples provided
- No intros/conclusions
```

### Variables
- `${monthName}` - Replaced with "October 2025", etc.
- `${historicalData}` - Full spending history formatted as text

### Example Modifications

**More Professional:**
```
You are a professional financial advisor...
- Formal tone
- Data-driven insights
- Conservative recommendations
```

**More Casual:**
```
You're the fun friend who's good with money...
- Friendly, casual tone
- Relatable examples
- Light humor
```

**More Detailed:**
```
You are a detailed financial analyst...
- 8-10 bullet points
- Include specific numbers
- Break down each category
```

### Testing Tips

1. **Start Small**: Make one change at a time
2. **Test Multiple Months**: Ensure consistency
3. **Check Edge Cases**: Test months with low/high spending
4. **Validate Format**: Ensure output is parseable
5. **Save Winners**: Document prompts that work well

### Updating Production Prompt

Once you've found a prompt you like:

1. Copy the working prompt
2. Open `services/spending-analyzer-ocr.ts`
3. Navigate to line 67-99 (the `generateInsightsWithHistory` function)
4. Replace the prompt string
5. Test in the app
6. Commit changes

### Use Cases
- A/B test different prompt styles
- Adjust tone for different audiences
- Optimize for specific insights
- Debug AI output issues
- Train team on prompt engineering

---

## Tips for Both Tools

### Best Practices
- **Test with Real Data**: Upload actual bank statements first
- **Use Multiple Months**: Test across different spending patterns
- **Check Console Logs**: View detailed generation logs
- **Compare Results**: Test before/after prompt changes
- **Document Winners**: Keep notes on what works

### Troubleshooting

**No Data Available**
- Upload a document first
- Ensure OCR processed successfully
- Check SQLite database has records

**Generation Failed**
- Check API keys in `.env`
- Verify internet connection
- Check console for error details
- Ensure sufficient API credits

**Stories/Insights Empty**
- Check AI API response format
- Verify prompt structure
- Look for parsing errors in logs

**Slow Generation**
- Normal for first request (cold start)
- Subsequent requests are faster
- Check API rate limits

### Performance Notes
- **Story Generation**: ~5-10 seconds (Gemini 2.0 Flash)
- **Insights Generation**: ~3-5 seconds (GPT-4o-mini)
- **Data Loading**: Instant (SQLite cached)

---

## Development Workflow

### 1. Story Development
```
1. Upload test data → index.tsx
2. Open Story Generator → /dev-stories
3. Generate for current month
4. Review story quality
5. Adjust prompt in story-generator.ts:82-113
6. Regenerate and compare
7. Repeat until satisfied
```

### 2. Insights Development
```
1. Ensure multiple months of data
2. Open AI Insights Tester → /dev-insights
3. Select a month
4. Edit prompt
5. Generate insights
6. Review output
7. Iterate on prompt
8. Update spending-analyzer-ocr.ts:67-99
```

### 3. Integration Testing
```
1. Test both tools with same data
2. Verify stories reference insights
3. Check tone consistency
4. Ensure no duplicate information
5. Test edge cases (low/high spending)
```

---

## API Usage

### Gemini 2.0 Flash (Stories)
- **Model**: `gemini-2.0-flash-exp`
- **Input**: Spending categories, totals
- **Output**: 5 JSON story objects
- **Cost**: ~$0.0001 per request

### GPT-4o-mini (Insights)
- **Model**: `gpt-4o-mini`
- **Input**: Historical spending data
- **Output**: 3-6 bullet points
- **Cost**: ~$0.0002 per request

### Rate Limits
- Gemini: 60 requests/minute
- OpenAI: 500 requests/minute

---

## Environment Setup

Required environment variables (`.env`):
```env
EXPO_PUBLIC_GEMINI_API_KEY=your_gemini_key
EXPO_PUBLIC_OPENAI_API_KEY=your_openai_key
```

---

## FAQ

**Q: Can I test without real data?**
A: No, you need at least one month of spending data. Upload a test CSV/PDF first.

**Q: Will dev tools affect production data?**
A: No, stories/insights generated in dev tools are not saved unless you explicitly save them.

**Q: Can I export generated content?**
A: Currently no, but you can copy from the screen. Feature coming soon.

**Q: How do I switch between tools?**
A: Use the back button to return to Explore tab, then select the other tool.

**Q: Can I test on web?**
A: Yes! Dev tools work on iOS, Android, and web.

---

## Future Enhancements

Planned features:
- [ ] Save favorite prompts
- [ ] Compare multiple prompts side-by-side
- [ ] Export insights/stories to JSON
- [ ] Batch test across all months
- [ ] Prompt version history
- [ ] A/B test analytics
- [ ] Tone presets (casual/formal/energetic)
- [ ] Custom story templates

---

## Support

If you encounter issues:
1. Check console logs
2. Verify API keys
3. Ensure data exists in SQLite
4. Test with different months
5. Reset prompt to default

For prompt engineering help:
- See OpenAI prompt engineering guide
- Check Anthropic prompt library
- Review example outputs in this guide

---

Happy iterating! 🚀
