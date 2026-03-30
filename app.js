const expressionEl = document.getElementById("expression");
const historyEl = document.getElementById("history");
const lastAnswerEl = document.getElementById("last-answer");
const angleModeEl = document.getElementById("angle-mode");
const toggleAngleBtn = document.getElementById("toggle-angle");
const buttonGrid = document.getElementById("button-grid");

const state = {
  expression: "0",
  history: "Ready for input",
  lastAnswer: 0,
  angleMode: "RAD",
  justEvaluated: false
};

const FN_TOKENS = {
  sin: "sin(",
  cos: "cos(",
  tan: "tan(",
  asin: "asin(",
  acos: "acos(",
  atan: "atan(",
  log: "log(",
  ln: "ln(",
  sqrt: "sqrt(",
  exp: "exp("
};

// ---------- FORMAT ----------
function formatNumber(value) {
  if (!Number.isFinite(value)) {
    throw new Error("Invalid result");
  }

  if (Object.is(value, -0)) {
    return "0";
  }

  const absValue = Math.abs(value);
  if ((absValue >= 1e12 || (absValue > 0 && absValue < 1e-9))) {
    return value.toExponential(8).replace(/\.?0+e/, "e");
  }

  return Number(value.toPrecision(12)).toString();
}

// ---------- ANGLE ----------
function toRadians(value) {
  return state.angleMode === "DEG" ? (value * Math.PI) / 180 : value;
}

function fromRadians(value) {
  return state.angleMode === "DEG" ? (value * 180) / Math.PI : value;
}

// ---------- FACTORIAL ----------
function factorial(value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("Factorial only works for non-negative integers");
  }

  let result = 1;
  for (let i = 2; i <= value; i++) {
    result *= i;
  }
  return result;
}

// ---------- SANITIZE ----------
function sanitizeExpression(raw) {
  return raw
    .replace(/π/g, "PI")
    .replace(/\be\b/g, "E_CONST")
    .replace(/ANS/g, `(${state.lastAnswer})`)
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\^/g, "**")
    .replace(/(\d+(?:\.\d+)?)%/g, "($1/100)")
    .replace(/PI/g, `(${Math.PI})`)
    .replace(/E_CONST/g, `(${Math.E})`);
}

// ---------- FUNCTION CONVERSION ----------
function convertFunctions(expr) {
  return expr
    .replace(/sin\(/g, "trig.sin(")
    .replace(/cos\(/g, "trig.cos(")
    .replace(/tan\(/g, "trig.tan(")
    .replace(/asin\(/g, "trig.asin(")
    .replace(/acos\(/g, "trig.acos(")
    .replace(/atan\(/g, "trig.atan(")
    .replace(/log\(/g, "Math.log10(")
    .replace(/ln\(/g, "Math.log(")
    .replace(/sqrt\(/g, "Math.sqrt(")
    .replace(/exp\(/g, "Math.exp(")
    .replace(/(\([^()]+\)|(?:\d+(?:\.\d+)?))(?:\!)/g, "factorial($1)");
}

// ---------- EVALUATE ----------
function evaluateExpression() {
  const prepared = convertFunctions(sanitizeExpression(state.expression));

  const trig = {
    sin: (v) => Math.sin(toRadians(v)),
    cos: (v) => Math.cos(toRadians(v)),
    tan: (v) => Math.tan(toRadians(v)),
    asin: (v) => fromRadians(Math.asin(v)),
    acos: (v) => fromRadians(Math.acos(v)),
    atan: (v) => fromRadians(Math.atan(v))
  };

  const fn = Function(
    "Math",
    "trig",
    "factorial",
    `"use strict"; return (${prepared});`
  );

  return fn(Math, trig, factorial);
}

// ---------- DISPLAY ----------
function updateDisplay() {
  expressionEl.textContent = state.expression;
  historyEl.textContent = state.history;
  lastAnswerEl.textContent = "ANS: " + formatNumber(state.lastAnswer);
  angleModeEl.textContent = state.angleMode;
  toggleAngleBtn.textContent =
    state.angleMode === "RAD" ? "Switch to DEG" : "Switch to RAD";
}

// ---------- INPUT HANDLING ----------
function resetIfNeeded(token) {
  if (!state.justEvaluated) return;

  if (/^[0-9.]$/.test(token) || token === "π" || token === "e") {
    state.expression = "0";
  }

  state.justEvaluated = false;
}

function needsImplicitMultiply(token) {
  const last = state.expression.slice(-1);

  if (state.expression === "0" || state.expression === "Error") return false;

  const left = /[0-9)eπ!S]/.test(last);
  const right =
    token === "(" || token === "π" || token === "e" || /^[0-9A-Za-z]/.test(token);

  return left && right;
}

function appendValue(value) {
  resetIfNeeded(value);

  if (state.expression === "Error") state.expression = "0";

  if (needsImplicitMultiply(value)) {
    state.expression += "*";
  }

  if (state.expression === "0" && value !== ".") {
    state.expression = value;
  } else {
    state.expression += value;
  }

  state.history = "Building expression";
  updateDisplay();
}

function appendFunction(token) {
  const usedANS = state.justEvaluated;
  resetIfNeeded(token);

  if (token === "pow") {
    state.expression = usedANS
      ? `${formatNumber(state.lastAnswer)}^`
      : `${state.expression}^`;
  } else if (token === "factorial") {
    state.expression = `${state.expression}!`;
  } else {
    const next = FN_TOKENS[token];

    if (state.expression !== "0" && needsImplicitMultiply(next)) {
      state.expression += "*";
    }

    state.expression =
      state.expression === "0" ? next : `${state.expression}${next}`;
  }

  state.history = "Function inserted";
  state.justEvaluated = false;
  updateDisplay();
}

function setConstant(name) {
  appendValue(name === "pi" ? "π" : "e");
}

function negate() {
  state.expression =
    state.expression === "0"
      ? "-"
      : `(-1*(${state.expression}))`;

  state.history = "Sign toggled";
  state.justEvaluated = false;
  updateDisplay();
}

// ---------- EQUAL ----------
function evaluateCurrentExpression() {
  try {
    const result = evaluateExpression();

    state.lastAnswer = result;
    state.history = `${state.expression} =`;
    state.expression = formatNumber(result);
    state.justEvaluated = true;
  } catch (err) {
    state.history = err.message || "Invalid expression";
    state.expression = "Error";
    state.justEvaluated = true;
  }

  updateDisplay();
}

// ---------- ACTION HANDLER ----------
function handleAction(action, detail) {
  switch (action) {
    case "clear":
      state.expression = "0";
      state.history = "Cleared";
      state.justEvaluated = false;
      break;

    case "backspace":
      state.expression =
        state.expression.length <= 1 ? "0" : state.expression.slice(0, -1);
      break;

    case "function":
      appendFunction(detail);
      return;

    case "constant":
      setConstant(detail);
      return;

    case "ans":
      appendValue("ANS");
      return;

    case "negate":
      negate();
      return;

    case "percent":
      state.expression += "%";
      return;

    case "equals":
      evaluateCurrentExpression();
      return;
  }

  updateDisplay();
}

// ---------- EVENTS ----------
buttonGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  if (btn.dataset.value) {
    appendValue(btn.dataset.value);
    return;
  }

  handleAction(btn.dataset.action, btn.dataset.fn || btn.dataset.constant);
});

toggleAngleBtn.addEventListener("click", () => {
  state.angleMode = state.angleMode === "RAD" ? "DEG" : "RAD";
  state.history = `Angle mode: ${state.angleMode}`;
  updateDisplay();
});

// ---------- KEYBOARD ----------
window.addEventListener("keydown", (e) => {
  const k = e.key;

  if (/^[0-9]$/.test(k)) return appendValue(k);
  if (["+", "-", "*", "/", "(", ")", "."].includes(k)) return appendValue(k);

  if (k === "Enter") {
    e.preventDefault();
    return evaluateCurrentExpression();
  }

  if (k === "Backspace") return handleAction("backspace");
  if (k.toLowerCase() === "c") return handleAction("clear");
  if (k === "%") return handleAction("percent");
  if (k === "^") return appendValue("^");
});

// ---------- INIT ----------
updateDisplay();