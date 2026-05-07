const BaseAgent = require('./baseAgent');
const OpenAIService = require('../utils/openaiService');
const logger = require('../utils/logger');

class FinancialAgent extends BaseAgent {
  constructor(vectorStore) {
    super('FinancialAgent', '负责财务报表分析、异常检测和跨文档数据比对');
    this.vectorStore = vectorStore;
    this.openaiService = new OpenAIService();
  }

  async _execute(task) {
    const financialAnalysis = {
      statements: [],
      anomalies: [],
      crossVerifications: []
    };

    const financialFiles = task.files.filter(f => 
      f.type === 'financial' || f.type === 'bank_statement' || f.type === 'contract'
    );

    for (const file of financialFiles) {
      logger.info(`Financial analysis for: ${file.name}`);
      
      const analysis = await this._analyzeFinancialFile(file);
      financialAnalysis.statements.push({
        fileName: file.name,
        type: file.type,
        analysis
      });

      if (analysis.anomalies && analysis.anomalies.length > 0) {
        financialAnalysis.anomalies.push(...analysis.anomalies.map(a => ({
          ...a,
          source: file.name
        })));
      }
    }

    await this._crossVerifyDocuments(financialAnalysis, task.files);

    this.addResult({
      type: 'financial_analysis_complete',
      analysis: financialAnalysis,
      totalAnomalies: financialAnalysis.anomalies.length,
      totalCrossVerifications: financialAnalysis.crossVerifications.length
    });

    return {
      success: true,
      message: '财务分析完成',
      analysis: financialAnalysis
    };
  }

  async _analyzeFinancialFile(file) {
    const queryVector = await this.openaiService.generateEmbedding(
      `分析这份财务文件的关键数据：金额、日期、收支项目`
    );
    
    const results = await this.vectorStore.query(queryVector, 10, { fileName: file.name });
    const context = results.map(r => r.metadata.content).join('\n\n');

    const schema = {
      type: 'object',
      properties: {
        documentType: { type: 'string' },
        period: { type: 'string' },
        keyFigures: { type: 'object' },
        anomalies: { type: 'array', items: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['high', 'medium', 'low'] },
            title: { type: 'string' },
            description: { type: 'string' },
            amount: { type: 'string' },
            date: { type: 'string' }
          }
        }}
      }
    };

    const prompt = `请分析以下财务文件：
1. 识别文件类型和时间周期
2. 提取关键财务数据（资产、负债、收入、支出等）
3. 识别异常或可疑交易
4. 评估数据的合理性和一致性`;

    return await this.openaiService.structuredAnalysis(prompt, context, schema);
  }

  async _crossVerifyDocuments(analysis, files) {
    const contractFiles = files.filter(f => f.type === 'contract');
    const bankFiles = files.filter(f => f.type === 'bank_statement');

    for (const contractFile of contractFiles) {
      for (const bankFile of bankFiles) {
        const contractData = analysis.statements.find(s => s.fileName === contractFile.name);
        const bankData = analysis.statements.find(s => s.fileName === bankFile.name);

        if (contractData && bankData) {
          const verification = await this._verifyContractPayments(contractData, bankData);
          if (verification.mismatches && verification.mismatches.length > 0) {
            analysis.crossVerifications.push(verification);
            analysis.anomalies.push(...verification.mismatches.map(m => ({
              severity: m.severity,
              title: `付款与合同不匹配: ${m.description}`,
              description: `${contractFile.name} 与 ${bankFile.name} 数据不一致`,
              source: `${contractFile.name} + ${bankFile.name}`
            })));
          }
        }
      }
    }
  }

  async _verifyContractPayments(contractData, bankData) {
    const context = `合同数据：${JSON.stringify(contractData.analysis)}

银行流水数据：${JSON.stringify(bankData.analysis)}`;

    const schema = {
      type: 'object',
      properties: {
        verificationResult: { type: 'string', enum: ['matched', 'partial_match', 'mismatch'] },
        expectedPayments: { type: 'array', items: { type: 'object' } },
        actualPayments: { type: 'array', items: { type: 'object' } },
        mismatches: { type: 'array', items: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['high', 'medium', 'low'] },
            description: { type: 'string' },
            expectedAmount: { type: 'string' },
            actualAmount: { type: 'string' },
            timingIssue: { type: 'boolean' }
          }
        }}
      }
    };

    const prompt = `请比对合同付款条款与银行流水记录：
1. 提取合同约定的付款节点和金额
2. 提取银行流水中的实际支付记录
3. 比对两者是否匹配
4. 识别任何金额或时间上的差异
5. 评估差异的严重程度`;

    return await this.openaiService.structuredAnalysis(prompt, context, schema);
  }
}

module.exports = FinancialAgent;