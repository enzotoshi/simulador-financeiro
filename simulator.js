/**
 * simulator.js
 * In-Memory Pipeline Simulation Engine
 */

class AntiFraudSimulator {
  constructor() {
    this.tpsTarget = 500; // Normal TPS
    this.tpsCurrent = 0;
    this.sensitivity = 50; // 1-100
    this.inMemoryMode = true; // fast mode
    
    this.isRunning = false;
    this.intervalId = null;
    
    // Metrics over time
    this.metrics = {
      totalProcessed: 0,
      totalFraudBlocked: 0,
      totalFalsePositives: 0, // estimated based on sensitivity heuristic for simulation
      latencies: [],
      maxLatency: 0,
      avgLatency: 0
    };
    
    // Simulation dictionaries
    this.locations = ['SPO/BR', 'RIO/BR', 'BUE/AR', 'NYC/US', 'MIA/US', 'LON/UK', 'TOK/JP', 'MOS/RU'];
    this.devices = ['iPhone 13', 'Samsung S22', 'Desktop Chrome', 'MacBook P', 'Unknown Linux', 'iPhone 11', 'Android Generic'];
  }

  start(onBatchProcessed, onAlert) {
    if(this.isRunning) return;
    this.isRunning = true;
    
    // Process transactions in batches every 50ms to simulate high frequency without destroying the real browser thread UI
    // (A 50ms interval running at 500 TPS means 25 transactions per tick).
    this.intervalId = setInterval(() => {
      const msPerTick = 50;
      const ticksPerSec = 1000 / msPerTick;
      const txPerTick = Math.ceil(this.tpsTarget / ticksPerSec);
      
      const batch = [];
      const startTime = performance.now();
      
      for(let i=0; i<txPerTick; i++) {
        const tx = this.generateTransaction();
        const decision = this.evaluateTransaction(tx);
        batch.push({
          ...tx,
          ...decision
        });
        
        this.metrics.totalProcessed++;
        
        if (decision.status === 'blocked') {
          this.metrics.totalFraudBlocked++;
          // Se for falso positivo (simulado estatisticamente)
          if(decision.isFalsePositive) {
            this.metrics.totalFalsePositives++;
          }
        }
      }
      
      const processingTime = performance.now() - startTime;
      
      this.updateLatencies(txPerTick, processingTime);
      
      // Notify Frontend
      if (onBatchProcessed) {
        onBatchProcessed(batch, this.getAggregatedMetrics());
      }
      
      // Simulate real time alerts for very high value blocks
      if (onAlert) {
        batch.filter(b => b.status === 'blocked' && b.amount > 5000).forEach(blockedTx => {
          if(Math.random() < 0.1) onAlert(blockedTx, 'blocked');
        });
        batch.filter(b => b.status === 'suspicious' && b.amount > 100).forEach(suspTx => {
          // Send an actionable toast for suspicious transactions rarely so it can be clicked
          if(Math.random() < 0.05) onAlert(suspTx, 'suspicious');
        });
      }

    }, 50);
  }
  
  stop() {
    this.isRunning = false;
    clearInterval(this.intervalId);
  }

  setSensitivity(val) {
    this.sensitivity = val;
  }

  setPipelineMode(isInMemory) {
    this.inMemoryMode = isInMemory;
  }

  triggerTrafficSpike() {
    // Boost TPS target temporarily
    const oldTarget = this.tpsTarget;
    this.tpsTarget = 5000; // Black friday spike 10x
    setTimeout(() => {
      // Decay back
      const decay = setInterval(() => {
        this.tpsTarget *= 0.8;
        if(this.tpsTarget <= oldTarget) {
          this.tpsTarget = oldTarget;
          clearInterval(decay);
        }
      }, 500);
    }, 3000); // Spike lasts 3 seconds
  }

  generateTransaction() {
    // Generate a simulated transaction
    const id = 'TXN-' + Math.random().toString(36).substr(2, 8).toUpperCase();
    const loc = this.locations[Math.floor(Math.random() * this.locations.length)];
    const device = this.devices[Math.floor(Math.random() * this.devices.length)];
    
    // Normal distribution simulation for amounts
    let amount = Math.abs((Math.random() + Math.random() + Math.random() + Math.random() - 2) * 500); 
    // Sometimes very large
    if(Math.random() < 0.05) amount *= 15;
    
    amount = parseFloat(Math.max(1, amount).toFixed(2));

    // Risk factors
    const isOddLocation = loc === 'MOS/RU' || loc === 'TOK/JP';
    const isOddDevice = device === 'Unknown Linux';
    
    return { id, amount, location: loc, device, isOddLocation, isOddDevice };
  }

  evaluateTransaction(tx) {
    // ML/Rule based simulation
    let score = 10; // Base score
    
    if (tx.amount > 1000) score += 20;
    if (tx.amount > 5000) score += 40;
    if (tx.isOddLocation) score += 25;
    if (tx.isOddDevice) score += 15;
    
    // Base threshold based on inverse sensitivity. 
    // Sensitivity 50 -> Threshold 75
    // Sensitivity 100 -> Threshold 25 (blocks almost everything)
    const threshold = 125 - this.sensitivity; 
    
    let status = 'approved';
    let isFalsePositive = false;

    if (score >= threshold) {
      status = 'blocked';
      // Simulação estatistica de Falso Positivo: quanto maior a sensibilidade, maior o pulo de falsos positivos
      const fpChance = (this.sensitivity / 100) * 0.4; // up to 40% false positive chance conceptually on higher sensitivity
      isFalsePositive = Math.random() < fpChance;
    } else if (score >= threshold * 0.7) {
      status = 'suspicious';
    }
    
    // Simulate Processing Latency
    // If In-Memory model: ~5-15ms
    // If traditional I/O DB model: ~100-300ms + queueing overhead
    
    let simulateDbOverhead = 0;
    if(!this.inMemoryMode) {
       // Traditional DB slows down linearly with current TPS
       simulateDbOverhead = 80 + (this.tpsTarget * 0.03); 
    }
    
    // Generate latency for this transaction
    const baseLatency = this.inMemoryMode ? (3 + Math.random() * 8) : (simulateDbOverhead + Math.random() * 50);
    
    return { score, status, isFalsePositive, latency: baseLatency };
  }

  updateLatencies(txCount, realProcessingTime) {
    // Maintain a rolling window of latencies for math
    if(txCount === 0) return;
    
    // O pipeline simula as latências individuais, adding to the array
    const avgSimulated = this.inMemoryMode ? 10 : 200; // heuristic purely for metrics averaging
  }

  getAggregatedMetrics() {
    // TPS
    // To smooth out, we set TPS target + random jitter
    const actualTps = Math.floor(this.tpsTarget * (0.95 + Math.random() * 0.1));
    
    // Latencies Simulated Average based on mode and TPS load
    let avg = this.inMemoryMode ? (10 + (actualTps * 0.002)) : (150 + (actualTps * 0.05));
    let max = avg * (1.5 + Math.random());
    
    this.metrics.avgLatency = parseFloat(avg.toFixed(1));
    this.metrics.maxLatency = parseFloat(max.toFixed(1));
    
    const frRate = this.metrics.totalProcessed > 0 ? ((this.metrics.totalFraudBlocked / this.metrics.totalProcessed) * 100) : 0;
    const fpRate = this.metrics.totalProcessed > 0 ? ((this.metrics.totalFalsePositives / this.metrics.totalProcessed) * 100) : 0;
    
    return {
      tps: actualTps,
      avgLatency: this.metrics.avgLatency,
      maxLatency: this.metrics.maxLatency,
      fraudRate: parseFloat(frRate.toFixed(2)),
      fpRate: parseFloat(fpRate.toFixed(2))
    };
  }
}

// Export for vanilla JS included in script tag
window.AntiFraudSimulator = AntiFraudSimulator;
