const crypto = require("crypto")

const codes = new Map(); // email -> { code, expiresAt, attempts }

const TTL = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;

exports.generateCode = (email) => {
  const code = crypto.randomInt(0, 10000).toString().padStart(4, "0");
  codes.set(email, { code, expiresAt: Date.now() + TTL, attempts: 0 });
  return code;
}

exports.verifyCode = async (email, input) => {
  const entry = codes.get(email);
  if (!entry) return false;

  if (Date.now() > entry.expiresAt || entry.attempts >= MAX_ATTEMPTS) {
    codes.delete(email);
    return false;
  }

  entry.attempts++;

  if (entry.code !== input) return false;

  codes.delete(email); // single use
  return true;
}