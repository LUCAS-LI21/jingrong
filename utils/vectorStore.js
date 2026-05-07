const { Pinecone } = require('@pinecone-database/pinecone');
const logger = require('./logger');

class VectorStore {
  constructor() {
    this.client = null;
    this.index = null;
  }

  async initialize() {
    try {
      this.client = new Pinecone({
        apiKey: process.env.PINECONE_API_KEY,
        environment: process.env.PINECONE_ENVIRONMENT
      });
      
      const indexName = process.env.PINECONE_INDEX_NAME;
      const existingIndexes = await this.client.listIndexes();
      
      if (!existingIndexes.includes(indexName)) {
        logger.info(`Creating new Pinecone index: ${indexName}`);
        await this.client.createIndex({
          name: indexName,
          dimension: 1536,
          metric: 'cosine',
          pods: 1,
          podType: 'p1.x1'
        });
        
        await new Promise(resolve => setTimeout(resolve, 60000));
      }
      
      this.index = this.client.Index(indexName);
      logger.info('Vector store initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize vector store', error);
      throw error;
    }
  }

  async upsert(vectors) {
    try {
      await this.index.upsert({ vectors });
      logger.info(`Upserted ${vectors.length} vectors`);
    } catch (error) {
      logger.error('Failed to upsert vectors', error);
      throw error;
    }
  }

  async query(queryVector, topK = 5, filter = {}) {
    try {
      const results = await this.index.query({
        vector: queryVector,
        topK,
        filter,
        includeMetadata: true
      });
      return results.matches;
    } catch (error) {
      logger.error('Failed to query vectors', error);
      throw error;
    }
  }

  async delete(ids) {
    try {
      await this.index.delete({ ids });
      logger.info(`Deleted ${ids.length} vectors`);
    } catch (error) {
      logger.error('Failed to delete vectors', error);
      throw error;
    }
  }
}

module.exports = VectorStore;