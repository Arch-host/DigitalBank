const svc = require("../Services/transaction.service");

exports.transfer = async (req, res, next) => {
  try {
    const { to, amount, narration } = req.body; // pick fields by hand
    const txn = await svc.transfer(req.customer, { to, amount, narration });
    res.status(txn.status === "success" ? 201 : 202).json({ transaction: txn });
  } catch (err) { next(err); }
};

exports.history = async (req, res, next) => {
  try { res.json(await svc.history(req.customer, req.query)); } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try { res.json({ transaction: await svc.getOne(req.customer, req.params.reference) }); }
  catch (err) { next(err); }
};