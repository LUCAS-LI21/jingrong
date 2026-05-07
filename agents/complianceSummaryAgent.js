const BaseAgent = require('./baseAgent');
const OpenAIService = require('../utils/openaiService');
const logger = require('../utils/logger');

class ComplianceSummaryAgent extends BaseAgent {
  constructor() {
    super('ComplianceSummaryAgent', '负责跨维度交叉验证，汇总各 Agent 结果并生成尽职调查报告');
    this.openaiService = new OpenAIService();
  }

  async _execute(task) {
    const { documentParserResult, legalResult, financialResult } = task;

    const allAnomalies = [
      ...(legalResult?.analysis?.risks || []),
      ...(legalResult?.analysis?.complianceIssues || []),
      ...(financialResult?.analysis?.anomalies || []),
      ...(financialResult?.analysis?.crossVerifications?.flatMap(v => v.mismatches || []) || [])
    ];

    const riskAssessment = await this._assessOverallRisk(allAnomalies);
    
    const crossValidation = await this._crossValidateDimensions({
      legal: legalResult?.analysis || {},
      financial: financialResult?.analysis || {}
    });

    const report = await this._generateReport({
      caseId: task.caseId,
      companyName: task.companyName,
      riskAssessment,
      crossValidation,
      allAnomalies,
      documentParserResult,
      legalResult,
      financialResult
    });

    this.addResult({
      type: 'compliance_report_generated',
      report,
      riskLevel: report.riskLevel,
      anomalyCount: report.anomalies.length
    });

    return {
      success: true,
      message: '合规汇总报告生成完成',
      report
    };
  }

  async _assessOverallRisk(anomalies) {
    const highRisks = anomalies.filter(a => a.severity === 'high').length;
    const mediumRisks = anomalies.filter(a => a.severity === 'medium').length;
    const lowRisks = anomalies.filter(a => a.severity === 'low').length;

    let riskLevel = 'low';
    let riskScore = 0;

    if (highRisks > 0) {
      riskLevel = 'high';
      riskScore = 70 + highRisks * 10;
    } else if (mediumRisks >= 3) {
      riskLevel = 'medium';
      riskScore = 40 + mediumRisks * 10;
    } else if (mediumRisks > 0) {
      riskLevel = 'medium';
      riskScore = 30 + mediumRisks * 5;
    }

    return {
      riskLevel,
      riskScore: Math.min(riskScore, 100),
      breakdown: {
        high: highRisks,
        medium: mediumRisks,
        low: lowRisks
      }
    };
  }

  async _crossValidateDimensions(data) {
    const context = `法务分析结果：${JSON.stringify(data.legal)}

财务分析结果：${JSON.stringify(data.financial)}`;

    const schema = {
      type: 'object',
      properties: {
        consistency: { type: 'string', enum: ['consistent', 'partially_consistent', 'inconsistent'] },
        crossDimensionLinks: { type: 'array', items: {
          type: 'object',
          properties: {
            dimension1: { type: 'string' },
            dimension2: { type: 'string' },
            relationship: { type: 'string' },
            evidence: { type: 'string' }
          }
        }},
        unresolvedIssues: { type: 'array', items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            dimensions: { type: 'array', items: { type: 'string' } }
          }
        }}
      }
    };

    const prompt = `请进行跨维度交叉验证：
1. 评估法务和财务分析结果的一致性
2. 识别不同维度之间的关联关系
3. 找出需要进一步调查的未解决问题`;

    return await this.openaiService.structuredAnalysis(prompt, context, schema);
  }

  async _generateReport(data) {
    const context = `尽职调查任务信息：
- 任务ID：${data.caseId}
- 企业名称：${data.companyName}
- 风险评估：${JSON.stringify(data.riskAssessment)}

所有异常点：${JSON.stringify(data.allAnomalies)}

跨维度验证结果：${JSON.stringify(data.crossValidation)}

文档解析结果：${JSON.stringify(data.documentParserResult)}

法务分析结果：${JSON.stringify(data.legalResult)}

财务分析结果：${JSON.stringify(data.financialResult)}`;

    const schema = {
      type: 'object',
      properties: {
        caseId: { type: 'string' },
        companyName: { type: 'string' },
        riskLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
        executiveSummary: { type: 'string' },
        findings: { type: 'array', items: {
          type: 'object',
          properties: {
            category: { type: 'string', enum: ['financial', 'legal', 'operational'] },
            title: { type: 'string' },
            description: { type: 'string' },
            severity: { type: 'string', enum: ['high', 'medium', 'low'] },
            evidence: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } }
          }
        }},
        anomalies: { type: 'array', items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            severity: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            source: { type: 'string' },
            references: { type: 'array', items: { type: 'string' } }
          }
        }},
        recommendations: { type: 'array', items: { type: 'string' } },
        generatedAt: { type: 'string' },
        documentReferences: { type: 'array', items: { type: 'string' } }
      }
    };

    const prompt = `请生成一份完整的尽职调查报告：
1. 执行摘要：简要概述调查结果和总体风险评估
2. 详细发现：按类别（财务、法务、运营）列出所有发现
3. 异常点清单：包含严重程度、描述和来源
4. 建议：针对发现的问题提出具体建议
5. 文档引用：列出所有参考的原始文档

报告要求专业、清晰，便于决策者快速理解关键风险点。`;

    const report = await this.openaiService.structuredAnalysis(prompt, context, schema);
    
    report.generatedAt = new Date().toISOString();
    report.documentReferences = data.documentParserResult?.documents?.map(d => d.fileName) || [];
    
    return report;
  }
}

module.exports = ComplianceSummaryAgent;