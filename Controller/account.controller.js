const accountService = require("../Services/account.service");

exports.me = (req, res) => res.json({ customer: req.customer });

exports.balance = async (req, res, next) => {
  try { res.json(await accountService.getBalance(req.customer)); } catch (err) { next(err); }
};

exports.nameEnquiry = async (req, res, next) => {
  try { res.json(await accountService.nameEnquiry(req.params.accountNumber)); } catch (err) { next(err); }
};