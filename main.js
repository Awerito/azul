import {
  FLOOR_PENALTIES,
  colorAt,
  floorPenalty,
  runningScore,
  scorePlacements,
} from "./scoring.js";

if (navigator.serviceWorker) {
  // Register service worker so app can be installed as a PWA
  navigator.serviceWorker.register("service-worker.js", { scope: "./" });
}

const board = document.getElementById("board");
const floor = document.getElementById("floor");

const tilesScoreEl = document.getElementById("tiles-score");
const horizontalBonusEl = document.getElementById("horizontal-bonus");
const verticalBonusEl = document.getElementById("vertical-bonus");
const allColorsBonusEl = document.getElementById("all-colors-bonus");
const totalScoreEl = document.getElementById("total-score");
const roundLabelEl = document.getElementById("round-label");
const roundScoreEl = document.getElementById("round-score");
const lastMoveEl = document.getElementById("last-move");
const roundHistoryEl = document.getElementById("round-history");

const tilesScoreBox = document.querySelector(".tiles-score-box");
const verticalBonusScoreBox = document.querySelector(
  ".vertical-bonus-score-box",
);
const horizontalBonusScoreBox = document.querySelector(
  ".horizontal-bonus-score-box",
);
const allColorsBonusScoreBox = document.querySelector(
  ".all-colors-bonus-score-box",
);

// placements: tiles in placement order
// roundStarts: index into placements where each round begins, last entry is the current round
// floors: tiles on the floor line in each round, parallel to roundStarts
let state = JSON.parse(localStorage.getItem("azul-state")) ?? {
  placements: [],
  roundStarts: [0],
  floors: [0],
};
// A game saved without floors has no penalties
state.floors ??= state.roundStarts.map(() => 0);

// Create squares
let squaresHtml = "";
for (let y = 0; y < 5; y++) {
  for (let x = 0; x < 5; x++) {
    squaresHtml += `<span class="square" data-x="${x}" data-y="${y}" data-color="${colorAt(x, y)}"></span>`;
  }
}
board.innerHTML = squaresHtml;
const squares = [...board.children];

// Create floor line slots, data-tiles is the tile count that fills up to that slot
floor.innerHTML = FLOOR_PENALTIES.map(
  (penalty, i) =>
    `<span class="floor-slot" data-tiles="${i + 1}">−${penalty}</span>`,
).join("");
const floorSlots = [...floor.children];

function squareAt({ x, y }) {
  return squares[y * 5 + x];
}

// Setup audio
const clicks = [
  new Audio("click.wav"),
  new Audio("click.wav"),
  new Audio("click.wav"),
  new Audio("click.wav"),
];
function playClick() {
  const sound = clicks.pop();
  sound.play();
  clicks.unshift(sound);
}

function flashScoreBox(scoreBox) {
  scoreBox.classList.remove("flash");
  setTimeout(() => {
    scoreBox.classList.add("flash");
    setTimeout(() => scoreBox.classList.remove("flash"), 500);
  }, 100);
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function describeMove(move) {
  const lines = [];
  if (move.row && move.column) {
    lines.push(
      `+${move.points}  row of ${move.row} + column of ${move.column}`,
    );
  } else if (move.row) {
    lines.push(`+${move.points}  row of ${move.row}`);
  } else if (move.column) {
    lines.push(`+${move.points}  column of ${move.column}`);
  } else {
    lines.push("+1  no neighbors");
  }
  if (move.horizontalBonus)
    lines.push(`+${move.horizontalBonus}  full row bonus`);
  if (move.verticalBonus)
    lines.push(`+${move.verticalBonus}  full column bonus`);
  if (move.colorBonus)
    lines.push(`+${move.colorBonus}  all 5 of a color bonus`);
  return lines.join("\n");
}

function render() {
  localStorage.setItem("azul-state", JSON.stringify(state));
  const { placements, roundStarts, floors } = state;
  const moves = scorePlacements(placements);
  const currentRound = roundStarts.length - 1;
  const currentStart = roundStarts[currentRound];
  const lastMove = moves[moves.length - 1];

  floorSlots.forEach((slot, i) =>
    slot.classList.toggle("filled", i < floors[currentRound]),
  );

  for (const square of squares) {
    square.classList.remove("filled", "active", "connected");
    square.textContent = "";
  }
  for (const placement of placements) {
    squareAt(placement).classList.add("filled");
  }
  if (lastMove) {
    const lastSquare = squareAt(placements[placements.length - 1]);
    lastSquare.classList.add("active");
    lastSquare.textContent = lastMove.points;
    for (const cell of lastMove.connected) {
      squareAt(cell).classList.add("connected");
    }
  }

  const pointsPerRound = roundStarts.map((start, i) =>
    sum(moves.slice(start, roundStarts[i + 1]).map((m) => m.points)),
  );
  const roundText = (i) =>
    `+${pointsPerRound[i]}` +
    (floors[i] > 0 ? ` −${floorPenalty(floors[i])}` : "");
  roundLabelEl.textContent = `round ${roundStarts.length}`;
  roundScoreEl.textContent = roundText(currentRound);
  lastMoveEl.textContent =
    moves.length > currentStart ? describeMove(lastMove) : "";
  roundHistoryEl.textContent = roundStarts
    .slice(0, -1)
    .map((_, i) => `R${i + 1} ${roundText(i)}`)
    .join(" · ");

  const tilesScore = sum(moves.map((m) => m.points));
  const horizontalBonus = sum(moves.map((m) => m.horizontalBonus));
  const verticalBonus = sum(moves.map((m) => m.verticalBonus));
  const allColorsBonus = sum(moves.map((m) => m.colorBonus));
  const bonusDisplayText = (score) => (score > 0 ? `+${score}` : "0");
  tilesScoreEl.textContent = tilesScore;
  horizontalBonusEl.textContent = bonusDisplayText(horizontalBonus);
  verticalBonusEl.textContent = bonusDisplayText(verticalBonus);
  allColorsBonusEl.textContent = bonusDisplayText(allColorsBonus);
  totalScoreEl.textContent =
    runningScore(pointsPerRound, floors) +
    horizontalBonus +
    verticalBonus +
    allColorsBonus;
}

function place(placement) {
  state.placements.push(placement);
  const moves = scorePlacements(state.placements);
  const move = moves[moves.length - 1];
  flashScoreBox(tilesScoreBox);
  if (move.verticalBonus > 0) flashScoreBox(verticalBonusScoreBox);
  if (move.horizontalBonus > 0) flashScoreBox(horizontalBonusScoreBox);
  if (move.colorBonus > 0) flashScoreBox(allColorsBonusScoreBox);
  playClick();
  render();
}

function removeLastPlacement() {
  state.placements.pop();
  // Removing a previous round's last tile reopens that round, dropping every
  // round after it (rounds with only floor tiles share the same start)
  while (
    state.roundStarts[state.roundStarts.length - 1] > state.placements.length
  ) {
    state.roundStarts.pop();
    state.floors.pop();
  }
  playClick();
  render();
}

function undo() {
  const { placements, roundStarts, floors } = state;
  const currentRoundEmpty =
    roundStarts[roundStarts.length - 1] === placements.length;
  if (currentRoundEmpty && roundStarts.length > 1) {
    roundStarts.pop();
    floors.pop();
    playClick();
    render();
  } else if (placements.length > 0) {
    removeLastPlacement();
  }
}

function nextRound() {
  const { placements, roundStarts, floors } = state;
  // A round can end with wall tiles, floor tiles or both
  if (
    placements.length > roundStarts[roundStarts.length - 1] ||
    floors[floors.length - 1] > 0
  ) {
    roundStarts.push(placements.length);
    floors.push(0);
    playClick();
    render();
  }
}

function clear() {
  state = { placements: [], roundStarts: [0], floors: [0] };
  playClick();
  render();
}

floor.onpointerdown = (event) => {
  const slot = event.target.closest(".floor-slot");
  if (!slot) {
    return;
  }
  const tiles = Number(slot.dataset.tiles);
  const currentRound = state.floors.length - 1;
  // Tapping the last filled slot removes that tile
  state.floors[currentRound] =
    state.floors[currentRound] === tiles ? tiles - 1 : tiles;
  playClick();
  render();
};

board.onpointerdown = (event) => {
  event.preventDefault();
  if (event.button && event.button > 0) {
    return;
  }
  const square = event.target.closest(".square");
  if (!square) {
    return;
  }
  const placement = {
    x: Number(square.dataset.x),
    y: Number(square.dataset.y),
  };
  if (!square.classList.contains("filled")) {
    place(placement);
  } else if (square.classList.contains("active")) {
    removeLastPlacement();
  }
};

document.getElementById("undo-button").onpointerdown = undo;
document.getElementById("next-round-button").onpointerdown = nextRound;
document.getElementById("clear-button").onpointerdown = clear;

window.addEventListener("keypress", (event) => {
  if (event.ctrlKey && event.key === "z") {
    undo();
  }
});

render();
