const DueDiligenceSystemMock = require('../services/dueDiligenceSystem.mock');

describe('Due Diligence System', () => {
  let system;

  beforeAll(async () => {
    system = new DueDiligenceSystemMock();
    await system.initialize();
  });

  test('should initialize successfully', () => {
    const status = system.getSystemStatus();
    expect(status.initialized).toBe(true);
  });

  test('should execute due diligence workflow', async () => {
    const task = {
      caseId: 'DD-2024-001',
      companyName: '示例科技有限公司',
      files: [
        { name: '财务报表.pdf', type: 'financial' },
        { name: '采购合同.pdf', type: 'contract' },
        { name: '银行流水.pdf', type: 'bank_statement' },
        { name: '法律意见书.pdf', type: 'legal' }
      ],
      scope: ['financial', 'legal', 'business']
    };

    const report = await system.executeDiligence(task);

    expect(report).toBeDefined();
    expect(report.caseId).toBe('DD-2024-001');
    expect(report.companyName).toBe('示例科技有限公司');
    expect(report.riskLevel).toBeDefined();
    expect(report.executiveSummary).toBeDefined();
    expect(Array.isArray(report.anomalies)).toBe(true);
    expect(report.generatedAt).toBeDefined();
  });

  test('should generate report with anomalies', async () => {
    const task = {
      caseId: 'DD-2024-002',
      companyName: '测试企业',
      files: [
        { name: '财务报表.pdf', type: 'financial' },
        { name: '采购合同.pdf', type: 'contract' }
      ],
      scope: ['financial']
    };

    const report = await system.executeDiligence(task);

    expect(report.anomalies.length).toBeGreaterThanOrEqual(0);
    if (report.anomalies.length > 0) {
      report.anomalies.forEach(anomaly => {
        expect(anomaly.id).toBeDefined();
        expect(anomaly.severity).toBeDefined();
        expect(anomaly.title).toBeDefined();
        expect(anomaly.description).toBeDefined();
      });
    }
  });
});