const OpenAI = require('openai');
const logger = require('./logger');

class OpenAIService {
  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_API_BASE
    });
  }

  async generateEmbedding(text) {
    try {
      const response = await this.client.embeddings.create({
        model: 'text-embedding-3-small',
        input: text
      });
      return response.data[0].embedding;
    } catch (error) {
      logger.error('Failed to generate embedding', error);
      throw error;
    }
  }

  async chatCompletion(messages, model = 'gpt-4-turbo-preview', maxTokens = 4096) {
    try {
      const response = await this.client.chat.completions.create({
        model,
        messages,
        max_tokens: maxTokens,
        temperature: 0.1
      });
      return response.choices[0].message.content;
    } catch (error) {
      logger.error('Failed to get chat completion', error);
      throw error;
    }
  }

  async structuredAnalysis(prompt, context, schema) {
    const messages = [
      { role: 'system', content: '你是一位专业的分析助手，请按照指定的JSON格式输出分析结果。' },
      { role: 'user', content: `分析要求：${prompt}\n\n分析上下文：${context}\n\n输出格式JSON schema：${JSON.stringify(schema)}` }
    ];
    
    const result = await this.chatCompletion(messages, 'gpt-4-turbo-preview', 8192);
    
    try {
      return JSON.parse(result);
    } catch {
      logger.warn('Failed to parse JSON response, returning raw result');
      return { rawResult: result };
    }
  }
}

module.exports = OpenAIService;