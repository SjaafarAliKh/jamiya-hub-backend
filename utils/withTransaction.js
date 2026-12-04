const mongoose = require('mongoose');

let transactionsSupported = null;

async function detectTransactionSupport() {
  if (transactionsSupported !== null) return transactionsSupported;
  try {
    const admin = mongoose.connection.db.admin();
    const info = await admin.command({ isMaster: 1 });
    transactionsSupported = !!info.setName || info.msg === 'isdbgrid';
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

async function withTransaction(fn) {
  const supported = await detectTransactionSupport();

  if (supported) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  // Fallback for local standalone DB: run without session
  return fn(null);
}

module.exports = { withTransaction };
