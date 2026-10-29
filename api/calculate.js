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

const { neon } = require('@neondatabase/serverless');

module.exports = async function handler(req, res) {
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
    // Safely retrieve payload (handles pre-parsed JSON and stringified JSON)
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

    // Strict validation: num1 and num2 must strictly be finite numbers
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

    // Operator validation & arithmetic execution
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
        if (num2 === 0) {
          return res.status(400).json({
            error: 'Division by zero is not allowed.'
          });
        }
        result = num1 / num2;
        break;
      default:
        return res.status(400).json({
          error: 'Validation Error: Invalid operator. Supported operators are +, -, *, and /.'
        });
    }

    // Mitigate IEEE 754 floating-point inaccuracies
    const normalizedResult = parseFloat(result.toPrecision(14));

    // Securely connect to Neon using your encrypted Vercel environment variable
    const sql = neon(process.env.DATABASE_URL);

    // Save calculation record to Neon PostgreSQL (uses parameterized input to prevent SQL injection)
    await sql`
      INSERT INTO calculations (num1, num2, operation, result)
      VALUES (${num1}, ${num2}, ${operator}, ${normalizedResult})
    `;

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
