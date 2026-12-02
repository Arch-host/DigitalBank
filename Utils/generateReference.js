const crypto = require("crypto");
module.exports = () => `TXN-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;