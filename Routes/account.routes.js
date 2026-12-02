const router = require("express").Router();
const auth = require("../Middleware/auth");
const c = require("../Controller/account.controller");

router.use(auth); // everything below needs login
router.get("/me", c.me);
router.get("/balance", c.balance); // no account number in the URL on purpose
router.get("/name-enquiry/:accountNumber", c.nameEnquiry);

module.exports = router;