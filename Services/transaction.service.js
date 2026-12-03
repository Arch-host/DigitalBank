const Transaction = require("../Model/transaction");
const nibss = require("./nibss.client");
const AppError = require("../Utils/AppError");
const generateReference = require("../Utils/generateReference");

exports.transfer = async (customer, { to, amount, narration }) => {
  // 1. Validate. Amount stays a STRING until checked (no float surprises)
  const amountStr = String(amount ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(amountStr) || Number(amountStr) <= 0) {
    throw new AppError("Amount must be a positive number with at most 2 decimals", 400);
  }
  const amt = Number(amountStr);
  const toAcct = String(to ?? "").trim();
  if (!/^\d{10}$/.test(toAcct)) throw new AppError("Recipient account must be 10 digits", 400);
  if (toAcct === customer.accountNumber) throw new AppError("You cannot send money to yourself", 400);
  
  const ourBankCode = process.env.BANK_CODE;
  if (!ourBankCode) throw new AppError("Server misconfigured: BANK_CODE missing", 500);
  const transferType = toAcct.startsWith(ourBankCode) ? "intra" : "inter";

  // 2. Block an identical transfer that is still pending (double-click protection)
  const dup = await Transaction.exists({
    fromAccount: customer.accountNumber, toAccount: toAcct, amount: amt, status: "pending",
  });
  if (dup) throw new AppError("An identical transfer is still pending", 409);

  // 3. Confirm the recipient exists (a 404 from the bank stops us here)
  const r = await nibss.nameEnquiry(toAcct);
  const recipientName = r.accountName ?? r.data?.accountName ?? r.account?.accountName;

  // 4. Record BEFORE moving money, so a crash never leaves money moved with no record
  const txn = await Transaction.create({
    reference: generateReference(),
    initiatedBy: customer._id,
    fromAccount: customer.accountNumber,
    toAccount: toAcct,
    recipientName,
    amount: amt,
    narration,
    transferType,
  });

  // 5. Call the bank
  try {
    const res = await nibss.transfer({ from: customer.accountNumber, to: toAcct, amount: amountStr });
    txn.nibssTransactionId = res.transactionId;
    txn.status = String(res.status).toUpperCase() === "SUCCESS" ? "success" : "pending";
  } catch (err) {
    if (err.indeterminate) {
      txn.status = "pending"; // no reply from the bank: outcome UNKNOWN, never mark failed
    } else {
      txn.status = "failed"; // the bank answered with an error (e.g. insufficient funds)
      txn.failureReason = err.message;
      await txn.save();
      throw err;
    }
  }
  await txn.save();
  return txn;
};

exports.history = async (customer, { page, limit }) => {
  const p = Math.max(parseInt(page) || 1, 1);
  const l = Math.min(Math.max(parseInt(limit) || 20, 1), 100);
  const acct = customer.accountNumber;
  const filter = { $or: [{ fromAccount: acct }, { toAccount: acct }] }; // data isolation

  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ createdAt: -1 }).skip((p - 1) * l).limit(l).lean(),
    Transaction.countDocuments(filter),
  ]);

  return {
    page: p, limit: l, total,
    transactions: items.map(({ initiatedBy, __v, ...t }) => ({
      ...t,
      type: t.fromAccount === acct ? "debit" : "credit",
    })),
  };
};

// Status check: refreshes a pending transaction from the bank
exports.getOne = async (customer, reference) => {
  const acct = customer.accountNumber;
  const txn = await Transaction.findOne({
    $and: [
      { $or: [{ reference }, { nibssTransactionId: reference }] },
      { $or: [{ fromAccount: acct }, { toAccount: acct }] }, // still can't open someone else's
    ],
  });
  if (!txn) throw new AppError("Transaction not found", 404);

  if (txn.status === "pending" && txn.nibssTransactionId) {
    const r = await nibss.getTransaction(txn.nibssTransactionId);
    const s = String(r.status ?? r.data?.status ?? "").toUpperCase();
    if (s === "SUCCESS") txn.status = "success";
    else if (s === "FAILED") txn.status = "failed";
    await txn.save();
  }
  return txn;
};