const jwt = require("jsonwebtoken");
const Customer = require("../Model/customer");
const AppError = require("../Utils/AppError");

module.exports = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw new AppError("Not authenticated", 401);

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new AppError("Invalid or expired token", 401);
    }

    const customer = await Customer.findById(payload.id);
    if (!customer || customer.status !== "active") throw new AppError("Not authenticated", 401);

    req.customer = customer;
    next();
  } catch (err) {
    next(err);
  }
};