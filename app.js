/**
 * app.js
 * Frontend UI Controller
 */

// Initialize Simulator
const simulator = new window.AntiFraudSimulator();

// DOM Elements
const elAvgLatency = document.getElementById('avg-latency');
const elSlaOk = document.getElementById('sla-ok');
const elSlaNode = document.getElementById('flow-decision');

const elSensSlider = document.getElementById('sensitivity-slider');
const elSensVal = document.getElementById('sensitivity-val');
const elPipelineMode = document.getElementById('pipeline-mode');
const elBtnSpike = document.getElementById('btn-spike');
const elBtnToggleSim = document.getElementById('btn-toggle-sim');
const elStatusBadge = document.getElementById('status-badge');

const elTps = document.getElementById('tps-val');
const elMaxLatency = document.getElementById('max-latency-val');
const elFraudRate = document.getElementById('fraud-rate');
const elFpRate = document.getElementById('fp-rate');
const elFeedList = document.getElementById('feed-list');
const notificationsContainer = document.getElementById('notifications-container');

// Charts
const chartTps = document.getElementById('chart-tps');
const chartLatency = document.getElementById('chart-latency');

const renderChartBars = (container, val, maxVal, colorClass) => {
  if (container.children.length > 20) {
    container.removeChild(container.firstChild);
  }
  const heightRatio = Math.min((val / maxVal) * 100, 100);
  const bar = document.createElement('div');
  bar.className = `chart-bar ${colorClass}`;
  bar.style.height = `${Math.max(heightRatio, 2)}%`;
  container.appendChild(bar);
};

// Controls Listeners
elSensSlider.addEventListener('input', (e) => {
  const v = e.target.value;
  elSensVal.innerText = `${v}%`;
  simulator.setSensitivity(parseInt(v));
});

elPipelineMode.addEventListener('change', (e) => {
  const isInMemory = e.target.checked;
  simulator.setPipelineMode(isInMemory);
});

elBtnSpike.addEventListener('click', () => {
  simulator.triggerTrafficSpike();
  // Visual effect on button
  elBtnSpike.innerHTML = `🧨 PICO ACIONADO!`;
  setTimeout(() => elBtnSpike.innerHTML = `🧨 Simular "Black Friday" (Pico TPS)`, 3000);
});

elBtnToggleSim.addEventListener('click', () => {
  if (simulator.isRunning) {
    simulator.stop();
    elBtnToggleSim.innerHTML = '▶️ Retomar Simulação';
    elBtnToggleSim.style.background = 'var(--accent-green)';
    elStatusBadge.classList.remove('pulse-active');
    elStatusBadge.innerHTML = 'PAUSADO';
    elStatusBadge.style.color = 'var(--accent-yellow)';
    elStatusBadge.style.background = 'rgba(245, 158, 11, 0.15)';
  } else {
    simulator.start(onBatchProcessed, createToast);
    elBtnToggleSim.innerHTML = '⏸️ Pausar Simulação';
    elBtnToggleSim.style.background = 'var(--accent-blue)';
    elStatusBadge.classList.add('pulse-active');
    elStatusBadge.innerHTML = 'ONLINE';
    elStatusBadge.style.color = 'var(--accent-green)';
    elStatusBadge.style.background = 'rgba(16, 185, 129, 0.1)';
  }
});

// Row Renderer
const addFeedRow = (tx) => {
  // Limit UI rows for performance
  if (elFeedList.children.length > 50) {
    elFeedList.removeChild(elFeedList.lastChild);
  }

  const tr = document.createElement('tr');
  tr.id = `row-${tx.id}`;
  // Styling depending on status
  let statusHTML = '';
  if (tx.status === 'blocked') statusHTML = `<span class="status-badge-inline status-blocked">BLOQUEADA</span>`;
  else if (tx.status === 'suspicious') statusHTML = `<span class="status-badge-inline status-suspicious">SUSPEITA</span>`;
  else statusHTML = `<span class="status-badge-inline status-approved">APROVADA</span>`;

  // Color latency
  const latColor = tx.latency > 200 ? 'text-red' : 'sl-green';

  tr.innerHTML = `
    <td>${tx.id}</td>
    <td>${tx.location}</td>
    <td>${tx.amount.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</td>
    <td>${tx.score}</td>
    <td>${statusHTML}</td>
    <td class="${latColor}">${tx.latency.toFixed(1)}ms</td>
  `;
  elFeedList.insertBefore(tr, elFeedList.firstChild);
};

// Notification Toast
const createToast = (tx) => {
  if(notificationsContainer.children.length > 3) return; // Prevent spam

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
    <div>
      <strong>Notificação Cliente: Cartão Bloqueado!</strong><br>
      Sua transação ID: ${tx.id} de R$ ${tx.amount} foi bloqueada.
    </div>
  `;
  notificationsContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
};

const createActionableToast = (tx) => {
  if (document.querySelectorAll('.toast-actionable').length > 0) return; // limit to 1 at a time

  const toast = document.createElement('div');
  toast.className = 'toast toast-actionable';
  toast.style.borderLeft = '4px solid var(--accent-yellow)';
  
  toast.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
    <div style="flex-grow: 1;">
      <strong style="color: var(--accent-yellow)">Confirmação de Segurança (Push)</strong><br>
      Compra SUSPEITA de R$ ${tx.amount}. Foi você?<br>
      <div style="margin-top: 8px; display: flex; gap: 8px;">
        <button id="btn-approve-${tx.id}" style="background: var(--accent-green); color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer;">Foi eu (Aprovar)</button>
        <button id="btn-deny-${tx.id}" style="background: var(--accent-red); color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer;">Não (Fraude)</button>
      </div>
    </div>
  `;
  notificationsContainer.appendChild(toast);

  const resolveToast = (approved) => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 400);

    const row = document.getElementById(`row-${tx.id}`);
    if (row) {
      const badgeCell = row.querySelectorAll('td')[4];
      if (approved) {
        badgeCell.innerHTML = `<span class="status-badge-inline status-approved">APROVADA (CLIENTE)</span>`;
        row.style.background = 'rgba(16, 185, 129, 0.15)';
      } else {
        badgeCell.innerHTML = `<span class="status-badge-inline status-blocked">FRAUDE CONFIRMADA</span>`;
        row.style.background = 'rgba(239, 68, 68, 0.15)';
      }
    }
  };

  document.getElementById(`btn-approve-${tx.id}`).addEventListener('click', () => resolveToast(true));
  document.getElementById(`btn-deny-${tx.id}`).addEventListener('click', () => resolveToast(false));

  setTimeout(() => {
    if(toast.parentElement) resolveToast(false);
  }, 15000); // 15 seconds to answer
};

const handleAlert = (tx, type) => {
  if (type === 'suspicious') createActionableToast(tx);
  else createToast(tx);
};

// Batch Callback Updates
let lastMetricUpdateTime = 0;

const onBatchProcessed = (batch, metrics) => {
  const now = performance.now();
  
  // Atualiza o texto das métricas no máximo a cada 400ms para evitar tela piscando muito rápido
  if (now - lastMetricUpdateTime > 400) {
    // Real DOM Updates
    elAvgLatency.innerText = `${metrics.avgLatency} ms`;
    elTps.innerText = metrics.tps.toLocaleString('pt-BR');
    elMaxLatency.innerText = `${metrics.maxLatency}ms`;
    elFraudRate.innerText = `${metrics.fraudRate}%`;
    elFpRate.innerText = `${metrics.fpRate}%`;

    // Charts update
    renderChartBars(chartTps, metrics.tps, 5500, ''); // blue
    const latColor = metrics.maxLatency > 200 ? 'red' : 'green';
    renderChartBars(chartLatency, metrics.maxLatency, 1000, latColor);

    // SLA Color update
    if(metrics.avgLatency > 200) {
      elAvgLatency.classList.remove('sl-green');
      elAvgLatency.classList.add('text-red');
      elSlaOk.innerText = '0%';
      elSlaOk.classList.replace('sl-green', 'text-red');
      elSlaNode.querySelector('span').innerHTML = 'Decisão LENTA (>200ms)';
    } else {
      elAvgLatency.classList.remove('text-red');
      elAvgLatency.classList.add('sl-green');
      elSlaOk.innerText = '100%';
      elSlaOk.classList.replace('text-red', 'sl-green');
      elSlaNode.querySelector('span').innerHTML = 'Decisão &lt; 200ms';
    }
    
    lastMetricUpdateTime = now;
  }

  // Sample a few to render into feed (don't render 1000 rows/sec to prevent DOM freeze)
  const sampleSize = Math.min(batch.length, 3); // Reduzido de 5 para 3 para rolagem ainda mais leve
  for(let i=0; i<sampleSize; i++) {
    addFeedRow(batch[i]);
  }
};

// Ensure DOM is locked & loaded, then start
document.addEventListener('DOMContentLoaded', () => {
  simulator.start(onBatchProcessed, handleAlert);
});
