const DueDiligenceSystemMock = require('./services/dueDiligenceSystem.mock');

async function runDemo() {
  console.log('='.repeat(70));
  console.log('    企业级智能尽职调查系统 - 演示模式');
  console.log('='.repeat(70));

  const system = new DueDiligenceSystemMock();
  
  console.log('\n[步骤1] 初始化系统...');
  await system.initialize();
  console.log('        ✓ 系统初始化完成');

  const task = {
    caseId: 'DD-2024-DEMO',
    companyName: '示例科技有限公司',
    files: [
      { name: '财务报表.pdf', type: 'financial' },
      { name: '采购合同.pdf', type: 'contract' },
      { name: '银行流水.pdf', type: 'bank_statement' },
      { name: '法律意见书.pdf', type: 'legal' }
    ],
    scope: ['financial', 'legal', 'business']
  };

  console.log('\n[步骤2] 执行尽职调查任务...');
  console.log(`        任务ID: ${task.caseId}`);
  console.log(`        目标企业: ${task.companyName}`);
  console.log(`        待分析文件: ${task.files.map(f => f.name).join(', ')}`);

  const report = await system.executeDiligence(task);

  console.log('\n[步骤3] 生成尽职调查报告...');
  console.log('        ✓ 报告生成完成');

  console.log('\n' + '='.repeat(70));
  console.log('                    尽职调查报告摘要');
  console.log('='.repeat(70));
  
  console.log(`\n【任务信息】`);
  console.log(`  任务编号: ${report.caseId}`);
  console.log(`  企业名称: ${report.companyName}`);
  console.log(`  生成时间: ${new Date(report.generatedAt).toLocaleString('zh-CN')}`);

  console.log(`\n【风险评估】`);
  const riskColors = { high: '\x1b[31m', medium: '\x1b[33m', low: '\x1b[32m' };
  console.log(`  综合风险等级: ${riskColors[report.riskLevel] || ''}${report.riskLevel.toUpperCase()}\x1b[0m`);

  console.log(`\n【执行摘要】`);
  console.log(`  ${report.executiveSummary}`);

  console.log(`\n【发现的异常点】 (共 ${report.anomalies.length} 个)`);
  report.anomalies.forEach((anomaly, index) => {
    const severityColor = riskColors[anomaly.severity] || '';
    console.log(`  ${index + 1}. [${severityColor}${anomaly.severity.toUpperCase()}\x1b[0m] ${anomaly.title}`);
    console.log(`     └─ ${anomaly.description}`);
    console.log(`     └─ 来源: ${anomaly.source}`);
  });

  console.log(`\n【建议措施】`);
  report.recommendations.forEach((rec, index) => {
    console.log(`  ${index + 1}. ${rec}`);
  });

  console.log(`\n【参考文档】`);
  report.documentReferences.forEach(doc => {
    console.log(`  • ${doc}`);
  });

  console.log('\n' + '='.repeat(70));
  console.log('                   演示完成！');
  console.log('='.repeat(70));
}

runDemo().catch(console.error);