/**
 * Full-Stack Secure Calculator - Frontend Controller
 * 
 * Strict Security Principles Enforced:
 * 1. ZERO EVAL: No eval(), new Function(), or unsafe string execution is used.
 * 2. XSS PREVENTION: All DOM text updates strictly use .textContent (never .innerHTML).
 * 3. RELATIVE FETCHING: Uses relative endpoint '/api/calculate' without hardcoded hosts.
 */

(function () {
  'use strict';

  // DOM Elements
  const mainDisplay = document.getElementById('main-display');
  const historyDisplay = document.getElementById('history-display');
  const statusDisplay = document.getElementById('status-message');
  const keypad = document.querySelector('.keypad');
  const operatorButtons = document.querySelectorAll('.btn-operator');

  // Application State
  let currentInput = '0';
  let storedValue = null;
  let pendingOperator = null;
  let waitingForSecondOperand = false;
  let isProcessing = false;

  // Map operator characters to human-readable math symbols for display
  const OPERATOR_SYMBOLS = {
    '+': '+',
    '-': '−',
    '*': '×',
    '/': '÷'
  };

  /**
   * Safe text update helper to ensure .textContent is strictly utilized
   */
  function updateDisplays() {
    mainDisplay.textContent = currentInput;

    if (storedValue !== null && pendingOperator !== null) {
      const symbol = OPERATOR_SYMBOLS[pendingOperator] || pendingOperator;
      historyDisplay.textContent = `${storedValue} ${symbol}`;
    } else {
      historyDisplay.textContent = '\u00A0'; // Non-breaking space to maintain layout height
    }
  }

  /**
   * Set or clear error/status messages safely
   */
  function setStatus(message = '', isError = false) {
    statusDisplay.textContent = message;
    statusDisplay.style.color = isError ? 'var(--text-error)' : 'var(--text-accent)';
  }

  /**
   * Visual indicator for currently active operator button
   */
  function highlightOperator(op) {
    operatorButtons.forEach((btn) => {
      if (btn.dataset.value === op) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });
  }

  /**
   * Clear active operator visual state
   */
  function clearOperatorHighlight() {
    operatorButtons.forEach((btn) => btn.classList.remove('is-active'));
  }

  /**
   * Append digit to input
   */
  function handleDigit(digit) {
    if (isProcessing) return;
    setStatus('');

    if (waitingForSecondOperand) {
      currentInput = digit;
      waitingForSecondOperand = false;
    } else {
      // Prevent unbounded length to avoid visual overflow
      if (currentInput.length >= 16) return;
      currentInput = currentInput === '0' ? digit : currentInput + digit;
    }

    updateDisplays();
  }

  /**
   * Append decimal point to input
   */
  function handleDecimal() {
    if (isProcessing) return;
    setStatus('');

    if (waitingForSecondOperand) {
      currentInput = '0.';
      waitingForSecondOperand = false;
      updateDisplays();
      return;
    }

    if (!currentInput.includes('.')) {
      currentInput += '.';
      updateDisplays();
    }
  }

  /**
   * Delete last character (DEL)
   */
  function handleDelete() {
    if (isProcessing) return;
    setStatus('');

    if (waitingForSecondOperand) return;

    if (currentInput.length > 1) {
      currentInput = currentInput.slice(0, -1);
      if (currentInput === '-' || currentInput === '-0') {
        currentInput = '0';
      }
    } else {
      currentInput = '0';
    }

    updateDisplays();
  }

  /**
   * Toggle sign of current input (±)
   */
  function handleNegate() {
    if (isProcessing) return;
    if (currentInput === '0' || currentInput === 'Error') return;

    if (currentInput.startsWith('-')) {
      currentInput = currentInput.slice(1);
    } else {
      currentInput = '-' + currentInput;
    }

    updateDisplays();
  }

  /**
   * Reset all calculator state (AC)
   */
  function handleClear() {
    if (isProcessing) return;

    currentInput = '0';
    storedValue = null;
    pendingOperator = null;
    waitingForSecondOperand = false;
    clearOperatorHighlight();
    setStatus('');
    updateDisplays();
  }

  /**
   * Select an arithmetic operator (+, -, *, /)
   */
  async function handleOperator(op) {
    if (isProcessing) return;
    setStatus('');

    const inputValue = parseFloat(currentInput);

    if (isNaN(inputValue)) {
      handleClear();
      return;
    }

    // If an operation is already pending and user didn't just change operators, evaluate first
    if (storedValue !== null && pendingOperator !== null && !waitingForSecondOperand) {
      const evaluationSuccess = await performCalculation();
      if (!evaluationSuccess) return;
    }

    storedValue = parseFloat(currentInput);
    pendingOperator = op;
    waitingForSecondOperand = true;

    highlightOperator(op);
    updateDisplays();
  }

  /**
   * Execute serverless backend calculation via relative fetch
   */
  async function performCalculation() {
    if (storedValue === null || pendingOperator === null) {
      return false;
    }

    const num1 = storedValue;
    const num2 = parseFloat(currentInput);
    const op = pendingOperator;

    if (isNaN(num1) || isNaN(num2)) {
      setStatus('Invalid numerical input.', true);
      return false;
    }

    const symbol = OPERATOR_SYMBOLS[op] || op;
    historyDisplay.textContent = `${num1} ${symbol} ${num2} =`;

    isProcessing = true;
    setStatus('Calculating...');

    try {
      // Relative path: no hardcoded localhost or IP
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          num1: num1,
          num2: num2,
          operator: op
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        // Handle division by zero or server validation errors gracefully
        const errorMessage = data.error || 'Server error occurred.';
        currentInput = 'Error';
        storedValue = null;
        pendingOperator = null;
        waitingForSecondOperand = true;
        clearOperatorHighlight();
        updateDisplays();
        setStatus(errorMessage, true);
        return false;
      }

      // Successful calculation result
      currentInput = String(data.result);
      storedValue = null;
      pendingOperator = null;
      waitingForSecondOperand = true;
      clearOperatorHighlight();
      setStatus('');
      updateDisplays();
      return true;
    } catch (networkError) {
      // Handle network or connection failures
      currentInput = 'Error';
      storedValue = null;
      pendingOperator = null;
      waitingForSecondOperand = true;
      clearOperatorHighlight();
      updateDisplays();
      setStatus('Unable to connect to serverless endpoint.', true);
      return false;
    } finally {
      isProcessing = false;
    }
  }

  /**
   * Equals button triggered
   */
  async function handleEquals() {
    if (isProcessing) return;
    if (storedValue === null || pendingOperator === null) return;
    await performCalculation();
  }

  /**
   * Event delegation for button keypad clicks
   */
  keypad.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;

    const action = target.dataset.action;
    const value = target.dataset.value;

    switch (action) {
      case 'number':
        handleDigit(value);
        break;
      case 'decimal':
        handleDecimal();
        break;
      case 'operator':
        handleOperator(value);
        break;
      case 'equals':
        handleEquals();
        break;
      case 'clear':
        handleClear();
        break;
      case 'delete':
        handleDelete();
        break;
      case 'negate':
        handleNegate();
        break;
      default:
        break;
    }
  });

  /**
   * Physical Keyboard Navigation and Accessibility
   */
  window.addEventListener('keydown', (event) => {
    const key = event.key;

    if (key >= '0' && key <= '9') {
      handleDigit(key);
    } else if (key === '.') {
      handleDecimal();
    } else if (key === '+' || key === '-' || key === '*' || key === '/') {
      event.preventDefault();
      handleOperator(key);
    } else if (key === 'Enter' || key === '=') {
      event.preventDefault();
      handleEquals();
    } else if (key === 'Backspace') {
      event.preventDefault();
      handleDelete();
    } else if (key === 'Escape' || key.toLowerCase() === 'c') {
      event.preventDefault();
      handleClear();
    }
  });

  // Initial render
  updateDisplays();
})();

