const VectorStore = require('../utils/vectorStore');
const OpenAIService = require('../utils/openaiService');
const DocumentParserAgent = require('../agents/documentParserAgent');
const LegalAgent = require('../agents/legalAgent');
const FinancialAgent = require('../agents/financialAgent');
const ComplianceSummaryAgent = require('../agents/complianceSummaryAgent');
const DiligentService = require('./diligentService');
const logger = require('../utils/logger');

class DueDiligenceSystem {
  constructor() {
    this.vectorStore = null;
    this.openaiService = null;
    this.agents = {};
    this.diligentService = null;
    this.isInitialized = false;
  }

  async initialize() {
    logger.info('Initializing Due Diligence System...');

    this.vectorStore = new VectorStore();
    await this.vectorStore.initialize();

    this.openaiService = new OpenAIService();

    this.agents['DocumentParserAgent'] = new DocumentParserAgent(this.vectorStore);
    this.agents['LegalAgent'] = new LegalAgent(this.vectorStore);
    this.agents['FinancialAgent'] = new FinancialAgent(this.vectorStore);
    this.agents['ComplianceSummaryAgent'] = new ComplianceSummaryAgent();

    this.diligentService = new DiligentService(this.agents);

    this.isInitialized = true;
    logger.info('Due Diligence System initialized successfully');
  }

  async executeDiligence(task) {
    if (!this.isInitialized) {
      throw new Error('System not initialized');
    }

    logger.info(`Starting due diligence task: ${task.caseId}`);

    const workflow = [
      {
        name: 'Document Parsing',
        type: 'single',
        agent: 'DocumentParserAgent'
      },
      {
        name: 'Parallel Analysis',
        type: 'parallel',
        agents: ['LegalAgent', 'FinancialAgent']
      },
      {
        name: 'Compliance Summary',
        type: 'single',
        agent: 'ComplianceSummaryAgent'
      }
    ];

    const results = await this.diligentService.executeWorkflow(workflow, task);

    const finalReport = results['ComplianceSummaryAgent']?.report;
    
    if (!finalReport) {
      throw new Error('Failed to generate final report');
    }

    logger.info(`Due diligence task completed: ${task.caseId}`);
    return finalReport;
  }

  async executePartialDiligence(task, scope) {
    if (!this.isInitialized) {
      throw new Error('System not initialized');
    }

    const agentsToRun = [];
    if (scope.includes('financial')) agentsToRun.push('FinancialAgent');
    if (scope.includes('legal')) agentsToRun.push('LegalAgent');

    const workflow = [
      {
        name: 'Document Parsing',
        type: 'single',
        agent: 'DocumentParserAgent'
      },
      {
        name: 'Partial Analysis',
        type: 'parallel',
        agents: agentsToRun
      }
    ];

    return await this.diligentService.executeWorkflow(workflow, task);
  }

  getSystemStatus() {
    return {
      initialized: this.isInitialized,
      agents: this.diligentService?.getAgentStatuses() || {},
      timestamp: new Date().toISOString()
    };
  }

  async reset() {
    this.isInitialized = false;
    this.agents = {};
    this.diligentService = null;
    logger.info('Due Diligence System reset');
  }
}

module.exports = DueDiligenceSystem;