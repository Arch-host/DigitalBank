const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true },
    nibssTransactionId: { type: String, index: true, sparse: true },
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    fromAccount: { type: String, required: true, index: true },
    toAccount: { type: String, required: true, index: true },
    recipientName: String,
    amount: { type: Number, required: true, min: 0.01 },
    narration: { type: String, trim: true, maxlength: 100 },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
    failureReason: String,
    transferType: { type: String, enum: ["intra", "inter"] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Transaction", transactionSchema);