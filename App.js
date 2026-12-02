const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const errorHandler = require("./Middleware/errorHandler");

const app = express();
app.use(helmet());
app.use(express.json({ limit: "10kb" }));

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }));
app.use("/api/auth", require("./Routes/auth.routes"));
app.use("/api/account", require("./Routes/account.routes"));
app.use("/api/transactions", require("./Routes/transaction.routes"));

app.use(errorHandler); // must be LAST
module.exports = app;