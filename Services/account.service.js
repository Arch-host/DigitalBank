const nibss = require("./nibss.client");
const AppError = require("../Utils/AppError");

exports.getBalance = async (customer) => {
  const res = await nibss.getBalance(customer.accountNumber);
  const balance = res.balance ?? res.data?.balance ?? res.account?.balance;
  if (balance === undefined) throw new AppError("Bank did not return a balance", 502);
  return { accountNumber: customer.accountNumber, balance };
};

exports.nameEnquiry = async (accountNumber) => {
  if (!/^\d{10}$/.test(accountNumber)) throw new AppError("Account number must be 10 digits", 400);
  const res = await nibss.nameEnquiry(accountNumber);
  return {
    accountNumber,
    accountName: res.accountName ?? res.data?.accountName ?? res.account?.accountName,
    bankName: res.bankName ?? res.data?.bankName ?? res.account?.bankName,
  };
};