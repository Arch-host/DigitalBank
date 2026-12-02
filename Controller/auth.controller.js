const authService = require("../Services/auth.service");

exports.register = async (req, res, next) => {
  try {
    const customer = await authService.register(req.body);
    res.status(201).json({ message: "Registration successful", customer });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { token, customer } = await authService.login(req.body);
    res.json({ message: "Login successful", token, customer });
  } catch (err) {
    next(err);
  }
};