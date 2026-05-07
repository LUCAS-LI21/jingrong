const async = require('async');
const logger = require('../utils/logger');

class DiligentService {
  constructor(agents) {
    this.agents = agents;
    this.maxWorkers = parseInt(process.env.MAX_WORKERS) || 4;
  }

  async executeParallel(agentNames, task) {
    const tasks = agentNames.map(name => {
      const agent = this.agents[name];
      if (!agent) {
        throw new Error(`Agent ${name} not found`);
      }
      return async () => {
        logger.info(`Starting parallel execution for agent: ${name}`);
        const result = await agent.execute(task);
        logger.info(`Completed parallel execution for agent: ${name}`);
        return { agent: name, result };
      };
    });

    const results = await async.parallelLimit(tasks, this.maxWorkers);
    
    const aggregated = {};
    results.forEach(r => {
      aggregated[r.agent] = r.result;
    });
    
    return aggregated;
  }

  async executeSequential(agentNames, initialTask) {
    let currentTask = initialTask;
    const results = {};

    for (const name of agentNames) {
      const agent = this.agents[name];
      if (!agent) {
        throw new Error(`Agent ${name} not found`);
      }

      logger.info(`Starting sequential execution for agent: ${name}`);
      const result = await agent.execute(currentTask);
      results[name] = result;

      currentTask = {
        ...initialTask,
        [`${name}Result`]: result
      };
      
      logger.info(`Completed sequential execution for agent: ${name}`);
    }

    return results;
  }

  async executeWorkflow(workflow, task) {
    const results = {};

    for (const step of workflow) {
      logger.info(`Executing workflow step: ${step.name}`);

      if (step.type === 'parallel') {
        const parallelResults = await this.executeParallel(step.agents, { ...task, ...results });
        Object.assign(results, parallelResults);
      } else if (step.type === 'sequential') {
        const sequentialResults = await this.executeSequential(step.agents, { ...task, ...results });
        Object.assign(results, sequentialResults);
      } else if (step.type === 'single') {
        const agent = this.agents[step.agent];
        if (!agent) {
          throw new Error(`Agent ${step.agent} not found`);
        }
        results[step.agent] = await agent.execute({ ...task, ...results });
      }

      logger.info(`Completed workflow step: ${step.name}`);
    }

    return results;
  }

  getAgentStatuses() {
    return Object.entries(this.agents).reduce((acc, [name, agent]) => {
      acc[name] = agent.getStatus();
      return acc;
    }, {});
  }
}

module.exports = DiligentService;