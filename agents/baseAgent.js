const logger = require('../utils/logger');

class BaseAgent {
  constructor(name, description) {
    this.name = name;
    this.description = description;
    this.status = 'idle';
    this.results = [];
  }

  async execute(task) {
    this.status = 'running';
    this.results = [];
    
    try {
      logger.info(`Agent ${this.name} started executing task: ${task.id}`);
      const result = await this._execute(task);
      this.status = 'completed';
      logger.info(`Agent ${this.name} completed task: ${task.id}`);
      return result;
    } catch (error) {
      this.status = 'failed';
      logger.error(`Agent ${this.name} failed to execute task: ${error.message}`, error);
      throw error;
    }
  }

  async _execute(task) {
    throw new Error('Subclasses must implement _execute method');
  }

  addResult(result) {
    this.results.push({
      agent: this.name,
      timestamp: new Date().toISOString(),
      ...result
    });
  }

  getStatus() {
    return {
      name: this.name,
      description: this.description,
      status: this.status,
      resultCount: this.results.length
    };
  }
}

module.exports = BaseAgent;