const BaseAgent = require('./baseAgent');
const pdfParse = require('pdf-parse');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const OpenAIService = require('../utils/openaiService');

class DocumentParserAgent extends BaseAgent {
  constructor(vectorStore) {
    super('DocumentParserAgent', '负责解析非结构化文档，进行文本清洗和向量化存储');
    this.vectorStore = vectorStore;
    this.openaiService = new OpenAIService();
  }

  async _execute(task) {
    const parsedDocuments = [];
    
    for (const file of task.files) {
      logger.info(`Processing file: ${file.name}`);
      
      const content = await this._parseFile(file);
      const cleanedContent = this._cleanText(content);
      const chunks = this._splitIntoChunks(cleanedContent, file.name);
      
      const embeddings = await Promise.all(
        chunks.map(chunk => this.openaiService.generateEmbedding(chunk.content))
      );
      
      const vectors = chunks.map((chunk, index) => ({
        id: `${file.name}-${chunk.chunkIndex}`,
        values: embeddings[index],
        metadata: {
          fileName: file.name,
          fileType: file.type,
          chunkIndex: chunk.chunkIndex,
          totalChunks: chunks.length,
          content: chunk.content.substring(0, 500),
          pageNumber: chunk.pageNumber
        }
      }));
      
      await this.vectorStore.upsert(vectors);
      
      parsedDocuments.push({
        fileName: file.name,
        fileType: file.type,
        totalChunks: chunks.length,
        contentLength: cleanedContent.length
      });
      
      logger.info(`Successfully processed ${file.name}: ${chunks.length} chunks created`);
    }
    
    this.addResult({
      type: 'document_parsing_complete',
      documents: parsedDocuments,
      totalChunks: parsedDocuments.reduce((sum, doc) => sum + doc.totalChunks, 0)
    });
    
    return {
      success: true,
      message: '文档解析完成',
      documents: parsedDocuments
    };
  }

  async _parseFile(file) {
    const filePath = path.join(process.cwd(), 'data', file.name);
    
    if (!fs.existsSync(filePath)) {
      logger.warn(`File not found: ${filePath}, using sample content`);
      return this._generateSampleContent(file.type);
    }
    
    const dataBuffer = fs.readFileSync(filePath);
    
    if (file.name.endsWith('.pdf')) {
      const data = await pdfParse(dataBuffer);
      return data.text;
    } else if (file.name.endsWith('.txt')) {
      return dataBuffer.toString('utf-8');
    } else {
      logger.warn(`Unsupported file type: ${file.name}`);
      return dataBuffer.toString('utf-8');
    }
  }

  _generateSampleContent(type) {
    const samples = {
      financial: `资产负债表
编制单位：示例科技有限公司
日期：2023年12月31日

资产：
流动资产：
  货币资金：1,250,000.00
  应收账款：890,000.00
  存货：670,000.00
  其他流动资产：120,000.00
  流动资产合计：2,930,000.00

非流动资产：
  固定资产：3,500,000.00
  无形资产：800,000.00
  长期投资：500,000.00
  非流动资产合计：4,800,000.00

资产总计：7,730,000.00

负债：
流动负债：
  短期借款：1,500,000.00
  应付账款：780,000.00
  应付职工薪酬：120,000.00
  流动负债合计：2,400,000.00

非流动负债：
  长期借款：2,000,000.00
  非流动负债合计：2,000,000.00

负债总计：4,400,000.00

所有者权益：
  实收资本：2,000,000.00
  资本公积：500,000.00
  盈余公积：300,000.00
  未分配利润：530,000.00
  所有者权益合计：3,330,000.00

负债及所有者权益总计：7,730,000.00`,
      contract: `采购合同
合同编号：CG-2023-001
甲方：示例科技有限公司
乙方：供应商A有限公司

第一条 合同标的
1.1 甲方向乙方采购以下产品：
   - 服务器设备：10台，单价50,000元，合计500,000元
   - 网络设备：5套，单价20,000元，合计100,000元
   - 软件许可证：20套，单价5,000元，合计100,000元
   总计：700,000元（柒拾万元整）

第二条 付款方式
2.1 合同签订后30日内，甲方向乙方支付合同总额的30%作为预付款，即210,000元。
2.2 设备交付并验收合格后45日内，甲方向乙方支付合同总额的60%，即420,000元。
2.3 剩余10%作为质保金，即70,000元，在验收合格后12个月内支付。

第三条 交货时间
3.1 乙方应在合同签订后45日内将所有设备交付至甲方指定地点。

第四条 违约责任
4.1 若乙方逾期交货，每逾期一日，应按合同总额的0.5%向甲方支付违约金。
4.2 若甲方逾期付款，每逾期一日，应按未付金额的0.5%向乙方支付违约金。

第五条 争议解决
5.1 因本合同引起的争议，双方应协商解决；协商不成的，提交甲方所在地有管辖权的法院诉讼解决。

签订日期：2023年6月15日`,
      bank_statement: `银行流水账单
账户名称：示例科技有限公司
开户行：中国工商银行XX支行
账号：622208XXXXXXXXXXXXXX
周期：2023年6月1日 - 2023年6月30日

日期        摘要              收入      支出      余额
2023-06-01  期初余额                          2,500,000.00
2023-06-05  收到客户货款      1,200,000.00          3,700,000.00
2023-06-10  支付供应商A        -210,000.00          3,490,000.00
2023-06-15  支付员工工资       -350,000.00          3,140,000.00
2023-06-20  收到投资款        2,000,000.00          5,140,000.00
2023-06-25  支付房租           -80,000.00          5,060,000.00
2023-06-30  支付水电费         -15,000.00          5,045,000.00

期末余额：5,045,000.00`,
      legal: `法律意见书
致：示例科技有限公司

本所律师根据贵公司提供的资料，就贵公司的法律合规状况出具如下意见：

一、公司设立及存续
1. 公司于2018年5月注册成立，注册资本200万元，已实缴到位。
2. 公司营业执照有效，经营范围符合法律规定。

二、股权结构
1. 张三：持股60%
2. 李四：持股30%
3. 王五：持股10%
4. 股权结构清晰，无质押或冻结情况。

三、重大合同
1. 已审查采购合同、销售合同等主要合同。
2. 合同条款基本合规，未发现重大法律风险。

四、诉讼及仲裁
1. 公司目前无未决诉讼或仲裁事项。
2. 过往诉讼均已妥善解决，无重大法律纠纷记录。

五、税务合规
1. 公司税务登记齐全，纳税申报及时。
2. 未发现重大税务风险。

六、劳动用工
1. 劳动合同签订率100%。
2. 社保缴纳符合规定。

结论：贵公司整体法律合规状况良好，未发现重大法律风险。

出具日期：2023年12月20日`
    };
    
    return samples[type] || 'Sample document content for testing.';
  }

  _cleanText(text) {
    return text
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  _splitIntoChunks(text, fileName) {
    const chunks = [];
    const maxChunkSize = 1000;
    const sentences = text.split(/(?<=[。！？])/);
    
    let currentChunk = '';
    let chunkIndex = 0;
    let pageNumber = 1;
    
    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > maxChunkSize && currentChunk) {
        chunks.push({
          content: currentChunk.trim(),
          chunkIndex,
          pageNumber,
          fileName
        });
        currentChunk = sentence;
        chunkIndex++;
        if (chunkIndex % 10 === 0) pageNumber++;
      } else {
        currentChunk += sentence;
      }
    }
    
    if (currentChunk.trim()) {
      chunks.push({
        content: currentChunk.trim(),
        chunkIndex,
        pageNumber,
        fileName
      });
    }
    
    return chunks;
  }
}

module.exports = DocumentParserAgent;