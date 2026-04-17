const API_BASE = 'http://localhost:5000/api';

const SAMPLES = {
  fake: "The number of cases of cops brutalizing and killing people of color seems to see no end. Now, we have another case that needs to be shared far and wide. An Alabama woman by the name of Angela Williams shared a graphic photo of her son, lying in a hospital bed with a beaten and fractured face, on Facebook. It needs to be shared far and wide, because this is unacceptable. Cops are not supposed to beat and brutalize those in their custody.",
  real: "WEST PALM BEACH, Fla./WASHINGTON (Reuters) - The White House said on Friday it was set to kick off talks next week with Republican and Democratic congressional leaders on immigration policy, government spending and other issues that need to be wrapped up early in the new year. The expected flurry of legislative activity comes as Republicans and Democrats begin to set the stage for midterm congressional elections in November."
};

function updateCharCount() {
  const len = document.getElementById('newsInput').value.length;
  document.getElementById('charCount').textContent = `${len} / 5000`;
}

function loadSample(type) {
  document.getElementById('newsInput').value = SAMPLES[type];
  updateCharCount();
}

function clearInput() {
  document.getElementById('newsInput').value = '';
  updateCharCount();
  resetPanels();
}

function resetPanels() {
  document.getElementById('resultIdle').classList.remove('hidden');
  document.getElementById('resultLoading').classList.add('hidden');
  document.getElementById('resultContent').classList.add('hidden');
  document.getElementById('resultError').classList.add('hidden');
}

function showError(msg) {
  document.getElementById('resultIdle').classList.add('hidden');
  document.getElementById('resultLoading').classList.add('hidden');
  document.getElementById('resultContent').classList.add('hidden');
  document.getElementById('resultError').classList.remove('hidden');
  document.getElementById('errorMsg').textContent = msg;
}

function showLoading() {
  document.getElementById('resultIdle').classList.add('hidden');
  document.getElementById('resultContent').classList.add('hidden');
  document.getElementById('resultError').classList.add('hidden');
  document.getElementById('resultLoading').classList.remove('hidden');
  animateLoadingSteps();
}

function animateLoadingSteps() {
  const steps = ['ls1', 'ls2', 'ls3', 'ls4'];
  let current = 0;
  steps.forEach(id => {
    const el = document.getElementById(id);
    el.classList.remove('active', 'done');
  });
  const iv = setInterval(() => {
    if (current > 0) {
      document.getElementById(steps[current - 1]).classList.remove('active');
      document.getElementById(steps[current - 1]).classList.add('done');
    }
    if (current < steps.length) {
      document.getElementById(steps[current]).classList.add('active');
      current++;
    } else {
      clearInterval(iv);
    }
  }, 400);
}

function renderResult(data) {
  const { prediction, confidence, fake_probability, real_probability } = data;
  const isReal = prediction === 'REAL';
  const pct = parseFloat(confidence);
  const meterPct = isReal ? real_probability : fake_probability;

  document.getElementById('resultLoading').classList.add('hidden');
  document.getElementById('resultContent').classList.remove('hidden');

  const chip = document.getElementById('verdictChip');
  chip.className = `verdict-badge ${isReal ? 'real' : 'fake'}`;

  const vcDot  = document.getElementById('vcDot');
  const vcText = document.getElementById('vcText');
  vcDot.className  = 'vc-dot';
  vcText.textContent = prediction;
  chip.className = `verdict-chip ${isReal ? 'real' : 'fake'}`;

  document.getElementById('verdictHeadline').textContent = isReal ? 'Credible' : 'Fabricated';
  document.getElementById('verdictSub').textContent = isReal
    ? `The model is ${pct}% confident this article reflects authentic journalistic patterns.`
    : `The model is ${pct}% confident this article exhibits patterns consistent with fabricated news.`;

  const fill   = document.getElementById('meterFill');
  const needle = document.getElementById('meterNeedle');
  fill.className = `meter-fill ${isReal ? 'real' : 'fake'}`;
  document.getElementById('meterVal').textContent = `${pct}% confidence`;

  setTimeout(() => {
    fill.style.width   = `${meterPct}%`;
    needle.style.left  = `${meterPct}%`;
    document.getElementById('realBar').style.width = `${real_probability}%`;
    document.getElementById('fakeBar').style.width = `${fake_probability}%`;
  }, 80);

  document.getElementById('realProb').textContent = `${real_probability}%`;
  document.getElementById('fakeProb').textContent = `${fake_probability}%`;
}

async function analyzeNews() {
  const text = document.getElementById('newsInput').value.trim();
  if (!text || text.length < 15) {
    showError('Please provide at least 15 characters for a reliable analysis.');
    return;
  }

  const btn  = document.getElementById('analyzeBtn');
  const bTxt = document.getElementById('btnText');
  const bSpin = document.getElementById('btnSpinner');

  btn.disabled = true;
  bTxt.textContent = 'Verifying';
  bSpin.classList.remove('hidden');
  showLoading();

  try {
    const res  = await fetch(`${API_BASE}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Analysis failed.');
    renderResult(data);
  } catch (err) {
    const msg = err.message.includes('fetch')
      ? 'Cannot connect to the Atlas engine. Make sure Flask is running on port 5000.'
      : err.message;
    showError(msg);
  } finally {
    btn.disabled = false;
    bTxt.textContent = 'Verify Now';
    bSpin.classList.add('hidden');
  }
}

async function loadModelStats() {
  const cards = {
    statAccuracy:  { label: 'Accuracy',  key: 'accuracy'  },
    statPrecision: { label: 'Precision', key: 'precision' },
    statRecall:    { label: 'Recall',    key: 'recall'    },
    statF1:        { label: 'F1 Score',  key: 'f1_score'  },
  };
  try {
    const res  = await fetch(`${API_BASE}/model/stats`);
    const data = await res.json();
    Object.entries(cards).forEach(([id, { label, key }]) => {
      document.getElementById(id).innerHTML = `
        <div class="pc-val">${data[key] ?? '—'}<span class="pc-val-pct">%</span></div>
        <div class="pc-label">${label}</div>
      `;
    });
    const meta = document.getElementById('perfMeta');
    if (meta && data.train_samples) {
      meta.textContent = `Algorithm: ${data.algorithm || 'Logistic Regression + TF-IDF'}  ·  Train: ${data.train_samples?.toLocaleString()} samples  ·  Test: ${data.test_samples?.toLocaleString()} samples`;
    }
  } catch {
    Object.keys(cards).forEach(id => {
      document.getElementById(id).innerHTML = `<div class="pc-loading">Offline</div>`;
    });
  }
}

async function retrainModel() {
  const btn  = document.getElementById('retrainBtn');
  const txt  = document.getElementById('retrainText');
  const spin = document.getElementById('retrainSpinner');
  btn.disabled = true;
  txt.textContent = 'Retraining...';
  spin.classList.remove('hidden');
  try {
    const res  = await fetch(`${API_BASE}/train`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed.');
    txt.textContent = 'Complete';
    setTimeout(() => { txt.textContent = 'Retrain'; }, 2500);
    await loadModelStats();
  } catch {
    txt.textContent = 'Error';
    setTimeout(() => { txt.textContent = 'Retrain'; }, 2500);
  } finally {
    spin.classList.add('hidden');
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('newsInput').addEventListener('input', updateCharCount);
  document.getElementById('newsInput').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') analyzeNews();
  });
  loadModelStats();
});
