const router = require("express").Router();
const auth = require("../Middleware/auth");
const c = require("../Controller/transaction.controller");

router.use(auth);
router.post("/transfer", c.transfer);
router.get("/", c.history);
router.get("/:reference", c.getOne);

module.exports = router;