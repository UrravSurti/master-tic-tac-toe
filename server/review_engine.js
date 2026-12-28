// Master Tic-Tac-Toe Game Review & Accuracy Engine
const {
  createInitialState,
  getLegalMoves,
  makeMove,
  minimax,
  evaluatePosition,
  formatEvalScore
} = require('./game_engine');

// Sigmoid function to convert raw evaluation score to winning probability for player (0.0 to 1.0)
function evalToWinProb(evalScore, player) {
  const scoreForX = Math.max(-10000, Math.min(10000, evalScore));
  const probX = 1 / (1 + Math.pow(10, -scoreForX / 120));
  return player === 'X' ? probX : (1 - probX);
}

function analyzeGame(history) {
  let state = createInitialState();
  const reviews = [];
  const stats = {
    X: { brilliant: 0, best: 0, strong: 0, solid: 0, opening: 0, inaccuracy: 0, mistake: 0, blunder: 0, missedWin: 0, totalMoves: 0, totalErrorLoss: 0 },
    O: { brilliant: 0, best: 0, strong: 0, solid: 0, opening: 0, inaccuracy: 0, mistake: 0, blunder: 0, missedWin: 0, totalMoves: 0, totalErrorLoss: 0 }
  };

  const graphPoints = [{ moveIndex: 0, evalScore: 0, winProbX: 0.5 }];

  // Replay each move
  for (let i = 0; i < history.length; i++) {
    const moveRec = history[i];
    const player = moveRec.player;
    const isX = player === 'X';

    // 1. Evaluate position before move
    const depth = 2;
    const searchRes = minimax(state, depth, -Infinity, Infinity, isX);
    const evalBefore = searchRes.score;
    const bestMove = searchRes.bestMove;
    const winProbBefore = evalToWinProb(evalBefore, player);

    // 2. Play the move
    const playedMove = { boardIdx: moveRec.boardIdx, cellIdx: moveRec.cellIdx };
    const nextState = makeMove(state, playedMove);

    // 3. Evaluate position after move
    const evalAfter = evaluatePosition(nextState);
    const winProbAfter = evalToWinProb(evalAfter, player);

    const probDrop = Math.max(0, winProbBefore - winProbAfter);
    stats[player].totalMoves++;
    stats[player].totalErrorLoss += probDrop;

    let classification = 'solid';
    let analysisComment = '';

    const isOpening = i < 2;
    const isMatchBest = bestMove && (bestMove.boardIdx === playedMove.boardIdx && bestMove.cellIdx === playedMove.cellIdx);
    const hadImmediateWin = searchRes.score >= 9000 && isX || searchRes.score <= -9000 && !isX;
    const didWinGame = nextState.winner === player;

    if (hadImmediateWin && !didWinGame && probDrop > 0.3) {
      classification = 'missedWin';
      analysisComment = `Missed forced win. A direct macro line was available.`;
      stats[player].missedWin++;
    } else if (probDrop > 0.38) {
      classification = 'blunder';
      analysisComment = `Severe error. Conceded key board control or allowed an immediate counter-attack.`;
      stats[player].blunder++;
    } else if (probDrop > 0.20) {
      classification = 'mistake';
      analysisComment = `Mistake. Yields sub-board positioning to the opponent.`;
      stats[player].mistake++;
    } else if (probDrop > 0.09) {
      classification = 'inaccuracy';
      analysisComment = `Inaccuracy. A more precise routing was available.`;
      stats[player].inaccuracy++;
    } else if (isOpening) {
      classification = 'opening';
      analysisComment = `Standard opening deployment.`;
      stats[player].opening++;
    } else if (isMatchBest) {
      const wasLosing = winProbBefore < 0.35;
      const nowTurned = winProbAfter >= 0.55;
      const wonBoard = moveRec.boardWon != null;

      if ((wasLosing && nowTurned) || (wonBoard && !hadImmediateWin && winProbAfter > 0.7)) {
        classification = 'brilliant';
        analysisComment = `Brilliant move! High-impact tactical maneuver that shifts the initiative.`;
        stats[player].brilliant++;
      } else {
        classification = 'best';
        analysisComment = `Optimal move. Directly aligns with the highest engine calculation.`;
        stats[player].best++;
      }
    } else if (probDrop < 0.03) {
      classification = 'strong';
      analysisComment = `Strong positional move. Maintains tempo and board balance.`;
      stats[player].strong++;
    } else {
      classification = 'solid';
      analysisComment = `Solid placement. Keeps steady control.`;
      stats[player].solid++;
    }

    const reviewEntry = {
      moveIndex: i + 1,
      player,
      notation: moveRec.notation,
      playedMove,
      bestMove,
      evalBefore: formatEvalScore(evalBefore, null),
      evalAfter: formatEvalScore(evalAfter, nextState.winner),
      evalRaw: evalAfter,
      classification,
      analysisComment,
      boardWon: moveRec.boardWon
    };

    reviews.push(reviewEntry);
    graphPoints.push({
      moveIndex: i + 1,
      evalScore: evalAfter,
      winProbX: evalToWinProb(evalAfter, 'X')
    });

    state = nextState;
  }

  const calcAccuracy = (pStats) => {
    if (pStats.totalMoves === 0) return 100.0;
    const avgLoss = pStats.totalErrorLoss / pStats.totalMoves;
    const rawAcc = 100 * Math.exp(-2.5 * avgLoss);
    return Math.max(10, Math.min(99.9, parseFloat(rawAcc.toFixed(1))));
  };

  const accuracyX = calcAccuracy(stats.X);
  const accuracyO = calcAccuracy(stats.O);

  let matchVerdict = '';
  if (state.winner === 'X') {
    matchVerdict = accuracyX > 85 ? 'Player X demonstrated decisive macro-board control throughout the match.' : 'Player X secured victory after navigating a contested mid-game.';
  } else if (state.winner === 'O') {
    matchVerdict = accuracyO > 85 ? 'Player O established superior board routing to claim a commanding win.' : 'Player O found the winning line in the closing phase.';
  } else {
    matchVerdict = 'A fiercely balanced strategic struggle concluding in a draw.';
  }

  return {
    accuracy: { X: accuracyX, O: accuracyO },
    stats,
    reviews,
    graphPoints,
    matchVerdict,
    winner: state.winner
  };
}

module.exports = {
  analyzeGame,
  evalToWinProb
};
