/**
 * Vercel Serverless Function: /api/calculate
 * Secure calculation endpoint executing basic arithmetic operations.
 * 
 * Strict Security Controls:
 * - Method limitation: Only POST allowed.
 * - Strict type & boundary validation on numerical inputs (no NaN, no Infinity, finite numbers only).
 * - Whitelist switch-statement verification for arithmetic operators (+, -, *, /).
 * - Graceful zero-division handling.
 * - Zero execution of arbitrary strings (no eval, no Function constructor).
 */

module.exports = function handler(req, res) {
  // Set security headers
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Enforce HTTP method restriction
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      error: 'Method Not Allowed. Only POST requests are permitted.'
    });
  }

  try {
    // Safely retrieve payload (Vercel automatically parses JSON bodies, with fallback check)
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (parseError) {
        return res.status(400).json({
          error: 'Invalid JSON payload.'
        });
      }
    }

    if (!body || typeof body !== 'object') {
      return res.status(400).json({
        error: 'Malformed request: body must be a valid JSON object.'
      });
    }

    const { num1, num2, operator } = body;

    // Strict validation: num1 and num2 must strictly be numbers and finite
    if (typeof num1 !== 'number' || !Number.isFinite(num1)) {
      return res.status(400).json({
        error: 'Validation Error: num1 must be a valid finite number.'
      });
    }

    if (typeof num2 !== 'number' || !Number.isFinite(num2)) {
      return res.status(400).json({
        error: 'Validation Error: num2 must be a valid finite number.'
      });
    }

    // Operator validation & arithmetic execution using strict switch statement
    let result;
    switch (operator) {
      case '+':
        result = num1 + num2;
        break;
      case '-':
        result = num1 - num2;
        break;
      case '*':
        result = num1 * num2;
        break;
      case '/':
        // Handle division by zero gracefully
        if (num2 === 0) {
          return res.status(400).json({
            error: 'Division by zero is not allowed.'
          });
        }
        result = num1 / num2;
        break;
      default:
        // Reject any non-whitelisted operator
        return res.status(400).json({
          error: 'Validation Error: Invalid operator. Supported operators are +, -, *, and /.'
        });
    }

    // Mitigate IEEE 754 floating-point inaccuracies (e.g., 0.1 + 0.2 = 0.30000000000000004)
    const normalizedResult = parseFloat(result.toPrecision(14));

    return res.status(200).json({
      success: true,
      result: normalizedResult
    });
  } catch (error) {
    // Catch-all to avoid server crash and sanitize internal errors
    return res.status(500).json({
      error: 'An internal server error occurred while processing the calculation.'
    });
  }
};

