// Tactical Match Review & Accuracy Visualization

class GameReviewModal {
  constructor() {
    this.modalEl = document.getElementById('review-modal');
    this.reviewData = null;
    this.currentReviewIndex = 0;
    if (this.modalEl) {
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) {
          this.modalEl.classList.add('hidden');
        }
      });
    }
  }

  async runReview(history, onMoveSelected) {
    this.onMoveSelected = onMoveSelected;
    this.showLoading();

    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history })
      });
      const data = await response.json();
      if (!response.ok) {
        this.renderError(data.error || `Review failed (HTTP ${response.status})`);
        return;
      }
      this.reviewData = data;
      this.render();
    } catch (err) {
      console.error('Failed to run match review:', err);
      this.renderError(err.message || 'Failed to run match review.');
    }
  }

  renderError(message) {
    this.modalEl.classList.remove('hidden');
    this.modalEl.innerHTML = `
      <div class="review-dialog">
        <div class="review-header">
          <div class="review-title">
            <span class="review-icon">⚠️</span>
            <h2>Match Analysis</h2>
          </div>
          <button class="close-btn" id="close-review-btn">✕</button>
        </div>
        <div class="review-body">
          <p class="review-error-msg"></p>
        </div>
      </div>
    `;
    const errEl = this.modalEl.querySelector('.review-error-msg');
    if (errEl) errEl.textContent = message;
    const closeBtn = document.getElementById('close-review-btn');
    if (closeBtn) {
      closeBtn.onclick = () => this.modalEl.classList.add('hidden');
    }
  }

  showLoading() {
    this.modalEl.classList.remove('hidden');
    this.modalEl.innerHTML = `
      <div class="review-dialog">
        <div class="review-header">
          <div class="review-title">
            <span class="review-icon">📊</span>
            <h2>Match Analysis</h2>
          </div>
          <button class="close-btn" id="close-review-btn" aria-label="Close">✕</button>
        </div>
        <div class="review-spinner-wrap">
          <div class="tactical-spinner"></div>
          <h3>Computing Match Review...</h3>
          <p>Evaluating tactical accuracy, routing decisions, and missed opportunities</p>
        </div>
      </div>
    `;
    const closeBtn = document.getElementById('close-review-btn');
    if (closeBtn) {
      closeBtn.onclick = () => this.modalEl.classList.add('hidden');
    }
  }

  render() {
    const data = this.reviewData;
    const { accuracy, stats, reviews, graphPoints, matchVerdict } = data;
    const svgGraph = this.buildSvgGraph(graphPoints);

    this.modalEl.innerHTML = `
      <div class="review-dialog">
        <div class="review-header">
          <div class="review-title">
            <span class="review-icon">📊</span>
            <h2>Match Analysis</h2>
          </div>
          <button class="close-btn" id="close-review-btn">✕</button>
        </div>

        <div class="review-body">
          <!-- Tactical Assessment Box -->
          <div class="advisor-card">
            <div class="advisor-avatar">🧠</div>
            <div class="advisor-bubble">
              <div class="advisor-title">Tactical Assessment</div>
              <div class="advisor-text">${matchVerdict}</div>
            </div>
          </div>

          <!-- Accuracy Cards -->
          <div class="accuracy-container">
            <div class="accuracy-card player-x">
              <div class="acc-label">Player X</div>
              <div class="acc-value ${accuracy.X > 80 ? 'high-acc' : ''}">${accuracy.X}%</div>
              <div class="acc-sub">Accuracy</div>
            </div>
            <div class="vs-divider">VS</div>
            <div class="accuracy-card player-o">
              <div class="acc-label">Player O</div>
              <div class="acc-value ${accuracy.O > 80 ? 'high-acc' : ''}">${accuracy.O}%</div>
              <div class="acc-sub">Accuracy</div>
            </div>
          </div>

          <!-- Advantage Graph -->
          <div class="graph-section">
            <div class="graph-header">Advantage Progression</div>
            <div class="svg-container">${svgGraph}</div>
          </div>

          <!-- Move Classification Breakdown -->
          <div class="stats-table-wrap">
            <table class="classification-table">
              <thead>
                <tr>
                  <th>X</th>
                  <th>Classification</th>
                  <th>O</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="badge-count x">${stats.X.brilliant}</td>
                  <td class="badge-label"><span class="badge badge-brilliant">!!</span> Brilliant</td>
                  <td class="badge-count o">${stats.O.brilliant}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.best}</td>
                  <td class="badge-label"><span class="badge badge-best">★</span> Optimal</td>
                  <td class="badge-count o">${stats.O.best}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.strong}</td>
                  <td class="badge-label"><span class="badge badge-strong">✓</span> Strong</td>
                  <td class="badge-count o">${stats.O.strong}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.solid}</td>
                  <td class="badge-label"><span class="badge badge-solid">●</span> Solid</td>
                  <td class="badge-count o">${stats.O.solid}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.opening}</td>
                  <td class="badge-label"><span class="badge badge-opening">📖</span> Opening</td>
                  <td class="badge-count o">${stats.O.opening}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.inaccuracy}</td>
                  <td class="badge-label"><span class="badge badge-inaccuracy">?!</span> Inaccuracy</td>
                  <td class="badge-count o">${stats.O.inaccuracy}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.mistake}</td>
                  <td class="badge-label"><span class="badge badge-mistake">?</span> Mistake</td>
                  <td class="badge-count o">${stats.O.mistake}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.blunder}</td>
                  <td class="badge-label"><span class="badge badge-blunder">??</span> Blunder</td>
                  <td class="badge-count o">${stats.O.blunder}</td>
                </tr>
                <tr>
                  <td class="badge-count x">${stats.X.missedWin}</td>
                  <td class="badge-label"><span class="badge badge-missed">✕</span> Missed Opportunity</td>
                  <td class="badge-count o">${stats.O.missedWin}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Interactive Move-by-Move Walkthrough Section -->
          <div class="interactive-review-nav">
            <button class="review-nav-btn" id="rev-prev-btn">◀ Prev</button>
            <div id="review-move-info" class="review-move-info">Move 1</div>
            <button class="review-nav-btn" id="rev-next-btn">Next ▶</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('close-review-btn').onclick = () => {
      this.modalEl.classList.add('hidden');
    };

    const prevBtn = document.getElementById('rev-prev-btn');
    const nextBtn = document.getElementById('rev-next-btn');

    this.currentReviewIndex = 0;
    this.updateReviewStep();

    prevBtn.onclick = () => {
      if (this.currentReviewIndex > 0) {
        this.currentReviewIndex--;
        this.updateReviewStep();
      }
    };

    nextBtn.onclick = () => {
      if (this.currentReviewIndex < this.reviewData.reviews.length - 1) {
        this.currentReviewIndex++;
        this.updateReviewStep();
      }
    };
  }

  updateReviewStep() {
    const rev = this.reviewData.reviews[this.currentReviewIndex];
    if (!rev) return;

    const infoEl = document.getElementById('review-move-info');
    if (infoEl) {
      infoEl.innerHTML = `
        <div class="step-badge-row">
          <span class="badge badge-${rev.classification}">${this.getBadgeSymbol(rev.classification)}</span>
          <span class="step-move">${rev.player}: ${rev.notation}</span>
          <span class="step-eval">Eval: ${rev.evalAfter}</span>
        </div>
        <div class="step-comment">${rev.analysisComment}</div>
      `;
    }

    if (this.onMoveSelected) {
      this.onMoveSelected(this.currentReviewIndex + 1, rev);
    }
  }

  getBadgeSymbol(classification) {
    switch (classification) {
      case 'brilliant': return '!!';
      case 'best': return '★';
      case 'strong': return '✓';
      case 'solid': return '●';
      case 'opening': return '📖';
      case 'inaccuracy': return '?!';
      case 'mistake': return '?';
      case 'blunder': return '??';
      case 'missedWin': return '✕';
      default: return '●';
    }
  }

  buildSvgGraph(graphPoints) {
    if (!graphPoints || graphPoints.length <= 1) {
      return `<svg viewBox="0 0 400 120" class="eval-chart"><text x="200" y="65" text-anchor="middle" fill="#888">No move data</text></svg>`;
    }

    const width = 460;
    const height = 110;
    const midY = height / 2;
    const n = graphPoints.length;

    let pointsStr = '';
    const dots = [];

    graphPoints.forEach((pt, i) => {
      const x = (i / (n - 1)) * (width - 40) + 20;
      const y = (1.0 - pt.winProbX) * (height - 24) + 12;
      pointsStr += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)} `;
      dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#10b981" />`);
    });

    return `
      <svg viewBox="0 0 ${width} ${height}" class="eval-chart">
        <line x1="10" y1="${midY}" x2="${width - 10}" y2="${midY}" stroke="#444" stroke-dasharray="4" stroke-width="1.5"/>
        <path d="${pointsStr}" fill="none" stroke="#10b981" stroke-width="2.5" />
        ${dots.join('')}
      </svg>
    `;
  }
}

window.GameReviewModal = GameReviewModal;
