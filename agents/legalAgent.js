const BaseAgent = require('./baseAgent');
const OpenAIService = require('../utils/openaiService');
const logger = require('../utils/logger');

class LegalAgent extends BaseAgent {
  constructor(vectorStore) {
    super('LegalAgent', '负责合同条款分析、法律风险识别和合规检查');
    this.vectorStore = vectorStore;
    this.openaiService = new OpenAIService();
  }

  async _execute(task) {
    const legalAnalysis = {
      contracts: [],
      risks: [],
      complianceIssues: []
    };

    const contractFiles = task.files.filter(f => f.type === 'contract' || f.type === 'legal');
    
    for (const file of contractFiles) {
      logger.info(`Legal analysis for: ${file.name}`);
      
      const queryVector = await this.openaiService.generateEmbedding(
        `分析这份合同的关键条款：付款条件、违约责任、争议解决`
      );
      
      const results = await this.vectorStore.query(queryVector, 10, { fileName: file.name });
      
      const context = results.map(r => r.metadata.content).join('\n\n');
      
      const analysis = await this._analyzeContract(context, file.name);
      
      legalAnalysis.contracts.push({
        fileName: file.name,
        analysis
      });
      
      if (analysis.risks && analysis.risks.length > 0) {
        legalAnalysis.risks.push(...analysis.risks.map(r => ({
          ...r,
          source: file.name
        })));
      }
      
      if (analysis.complianceIssues && analysis.complianceIssues.length > 0) {
        legalAnalysis.complianceIssues.push(...analysis.complianceIssues.map(c => ({
          ...c,
          source: file.name
        })));
      }
    }

    this.addResult({
      type: 'legal_analysis_complete',
      analysis: legalAnalysis,
      totalRisks: legalAnalysis.risks.length,
      totalComplianceIssues: legalAnalysis.complianceIssues.length
    });

    return {
      success: true,
      message: '法务分析完成',
      analysis: legalAnalysis
    };
  }

  async _analyzeContract(context, fileName) {
    const schema = {
      type: 'object',
      properties: {
        contractType: { type: 'string', description: '合同类型' },
        parties: { type: 'array', items: { type: 'string' }, description: '合同双方' },
        contractAmount: { type: 'string', description: '合同金额' },
        paymentTerms: { type: 'object', properties: {
          advancePayment: { type: 'string' },
          milestonePayments: { type: 'array', items: { type: 'string' } },
          paymentDeadlines: { type: 'array', items: { type: 'string' } }
        }},
        deliverySchedule: { type: 'string', description: '交货时间' },
        liabilityClause: { type: 'string', description: '违约责任条款' },
        disputeResolution: { type: 'string', description: '争议解决方式' },
        risks: { type: 'array', items: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['high', 'medium', 'low'] },
            title: { type: 'string' },
            description: { type: 'string' },
            articleReference: { type: 'string' }
          }
        }},
        complianceIssues: { type: 'array', items: {
          type: 'object',
          properties: {
            type: { type: 'string' },
            description: { type: 'string' },
            recommendation: { type: 'string' }
          }
        }}
      }
    };

    const prompt = `请分析以下合同内容，提取关键信息并识别法律风险：
1. 识别合同类型、双方当事人、合同金额
2. 分析付款条款、交货时间、违约责任
3. 识别潜在法律风险，评估风险等级
4. 检查合规性问题并提供建议`;

    return await this.openaiService.structuredAnalysis(prompt, context, schema);
  }
}

module.exports = LegalAgent;