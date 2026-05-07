const logger = require('../utils/logger');

class MockVectorStore {
  async initialize() {
    logger.info('Mock VectorStore initialized');
  }

  async upsert(vectors) {
    logger.info(`Mock upserted ${vectors.length} vectors`);
  }

  async query(queryVector, topK = 5, filter = {}) {
    const mockContent = {
      '财务报表.pdf': `资产负债表
编制单位：示例科技有限公司
日期：2023年12月31日

资产总计：7,730,000.00
负债总计：4,400,000.00
所有者权益合计：3,330,000.00`,
      '采购合同.pdf': `采购合同
合同编号：CG-2023-001
甲方：示例科技有限公司
乙方：供应商A有限公司

合同总额：700,000元
预付款：210,000元（30%）
验收后付款：420,000元（60%）
质保金：70,000元（10%）`,
      '银行流水.pdf': `银行流水账单
2023-06-10 支付供应商A -210,000.00
期末余额：5,045,000.00`,
      '法律意见书.pdf': `法律意见书
结论：贵公司整体法律合规状况良好，未发现重大法律风险。`
    };

    const fileName = filter.fileName || '财务报表.pdf';
    const content = mockContent[fileName] || mockContent['财务报表.pdf'];
    
    return [
      { metadata: { content, fileName, chunkIndex: 0 } },
      { metadata: { content, fileName, chunkIndex: 1 } }
    ];
  }
}

class MockOpenAIService {
  async generateEmbedding(text) {
    return Array(1536).fill(0.1);
  }

  async chatCompletion(messages, model = 'gpt-4-turbo-preview', maxTokens = 4096) {
    const userMessage = messages.find(m => m.role === 'user');
    
    if (userMessage.content.includes('合同')) {
      return JSON.stringify({
        contractType: '采购合同',
        parties: ['示例科技有限公司', '供应商A有限公司'],
        contractAmount: '700,000元',
        paymentTerms: {
          advancePayment: '210,000元（30%）',
          milestonePayments: ['420,000元（60%）'],
          paymentDeadlines: ['合同签订后30日内', '验收合格后45日内']
        },
        deliverySchedule: '合同签订后45日内',
        liabilityClause: '逾期交货按合同总额0.5%支付违约金',
        disputeResolution: '提交甲方所在地法院诉讼解决',
        risks: [],
        complianceIssues: []
      });
    }

    if (userMessage.content.includes('财务') || userMessage.content.includes('银行')) {
      return JSON.stringify({
        documentType: '财务报表',
        period: '2023年度',
        keyFigures: {
          totalAssets: '7,730,000.00',
          totalLiabilities: '4,400,000.00',
          equity: '3,330,000.00'
        },
        anomalies: [
          {
            severity: 'medium',
            title: '应付账款余额较高',
            description: '应付账款占流动负债比例超过30%',
            amount: '780,000.00',
            date: '2023-12-31'
          }
        ]
      });
    }

    if (userMessage.content.includes('比对') || userMessage.content.includes('验证')) {
      return JSON.stringify({
        verificationResult: 'partial_match',
        expectedPayments: [{ amount: '210,000', description: '预付款' }],
        actualPayments: [{ amount: '210,000', description: '支付供应商A' }],
        mismatches: []
      });
    }

    if (userMessage.content.includes('报告') || userMessage.content.includes('汇总')) {
      return JSON.stringify({
        caseId: 'DD-2024-001',
        companyName: '示例科技有限公司',
        riskLevel: 'low',
        executiveSummary: '示例科技有限公司整体经营状况良好，财务结构稳健，法律合规状况优异。未发现重大风险点。',
        findings: [
          {
            category: 'financial',
            title: '财务状况稳健',
            description: '资产负债率约57%，处于健康水平。现金流状况良好。',
            severity: 'low',
            evidence: ['资产负债表', '银行流水'],
            recommendations: ['建议继续保持稳健的财务策略']
          }
        ],
        anomalies: [
          {
            id: 'ANO-001',
            severity: 'medium',
            title: '应付账款余额较高',
            description: '应付账款占流动负债比例超过30%，建议关注付款周期管理。',
            source: '财务报表',
            references: ['资产负债表第3页']
          }
        ],
        recommendations: [
          '关注应付账款管理，优化付款周期',
          '定期进行财务健康检查',
          '保持良好的法律合规记录'
        ],
        documentReferences: ['财务报表.pdf', '采购合同.pdf', '银行流水.pdf', '法律意见书.pdf']
      });
    }

    return JSON.stringify({ result: '分析完成' });
  }

  async structuredAnalysis(prompt, context, schema) {
    try {
      const result = await this.chatCompletion([{ role: 'user', content: prompt + '\n\n' + context }]);
      return JSON.parse(result);
    } catch {
      return { rawResult: '分析完成' };
    }
  }
}

class DueDiligenceSystemMock {
  constructor() {
    this.vectorStore = null;
    this.openaiService = null;
    this.isInitialized = false;
  }

  async initialize() {
    logger.info('Initializing Mock Due Diligence System...');

    this.vectorStore = new MockVectorStore();
    await this.vectorStore.initialize();

    this.openaiService = new MockOpenAIService();

    this.isInitialized = true;
    logger.info('Mock Due Diligence System initialized successfully');
  }

  async executeDiligence(task) {
    if (!this.isInitialized) {
      throw new Error('System not initialized');
    }

    logger.info(`Starting due diligence task: ${task.caseId}`);

    await this._mockDocumentParsing(task);

    const [legalResult, financialResult] = await Promise.all([
      this._mockLegalAnalysis(task),
      this._mockFinancialAnalysis(task)
    ]);

    const report = await this._mockGenerateReport(task, legalResult, financialResult);

    logger.info(`Due diligence task completed: ${task.caseId}`);
    return report;
  }

  async _mockDocumentParsing(task) {
    logger.info('Mock Document Parsing...');
    for (const file of task.files) {
      const vectors = Array(5).fill({
        id: `${file.name}-0`,
        values: Array(1536).fill(0.1),
        metadata: { fileName: file.name }
      });
      await this.vectorStore.upsert(vectors);
    }
    logger.info('Mock Document Parsing completed');
  }

  async _mockLegalAnalysis(task) {
    logger.info('Mock Legal Analysis...');
    
    const result = await this.openaiService.structuredAnalysis(
      '分析合同条款',
      '合同内容',
      {}
    );
    
    return {
      success: true,
      message: '法务分析完成',
      analysis: {
        contracts: [{ fileName: '采购合同.pdf', analysis: result }],
        risks: [],
        complianceIssues: []
      }
    };
  }

  async _mockFinancialAnalysis(task) {
    logger.info('Mock Financial Analysis...');
    
    const financialResult = await this.openaiService.structuredAnalysis(
      '分析财务数据',
      '财务报表内容',
      {}
    );
    
    return {
      success: true,
      message: '财务分析完成',
      analysis: {
        statements: [{ fileName: '财务报表.pdf', type: 'financial', analysis: financialResult }],
        anomalies: financialResult.anomalies || [],
        crossVerifications: []
      }
    };
  }

  async _mockGenerateReport(task, legalResult, financialResult) {
    logger.info('Mock Report Generation...');
    
    const allAnomalies = [
      ...(legalResult?.analysis?.risks || []),
      ...(financialResult?.analysis?.anomalies || [])
    ];

    const report = await this.openaiService.structuredAnalysis(
      '生成尽职调查报告',
      JSON.stringify({
        caseId: task.caseId,
        companyName: task.companyName,
        anomalies: allAnomalies
      }),
      {}
    );

    report.generatedAt = new Date().toISOString();
    return report;
  }

  getSystemStatus() {
    return {
      initialized: this.isInitialized,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = DueDiligenceSystemMock;