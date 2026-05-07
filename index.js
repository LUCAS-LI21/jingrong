require('dotenv').config();
const { DueDiligenceSystem } = require('./services/dueDiligenceSystem');

async function main() {
  console.log('=== 企业级智能尽职调查系统启动 ===');
  
  const system = new DueDiligenceSystem();
  
  await system.initialize();
  
  const sampleTask = {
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
  
  console.log('\n开始执行尽职调查任务...');
  const report = await system.executeDiligence(sampleTask);
  
  console.log('\n=== 尽职调查报告生成完成 ===');
  console.log(`任务ID: ${report.caseId}`);
  console.log(`企业名称: ${report.companyName}`);
  console.log(`风险等级: ${report.riskLevel}`);
  console.log(`发现异常点: ${report.anomalies.length} 个`);
  console.log(`报告生成时间: ${report.generatedAt}`);
  
  console.log('\n=== 异常摘要 ===');
  report.anomalies.forEach((anomaly, index) => {
    console.log(`${index + 1}. [${anomaly.severity}] ${anomaly.title}`);
    console.log(`   来源: ${anomaly.source}`);
    console.log(`   描述: ${anomaly.description}`);
  });
}

main().catch(console.error);