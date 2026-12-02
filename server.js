
const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]); // bypass the ISP's DNS for Node only

require("dotenv").config();
const app = require("./App");
const connectDB = require("./Config/db");

(async () => {
  await connectDB();
  app.listen(process.env.PORT || 3000, () =>
    console.log(`Server running on port ${process.env.PORT || 3000}`)
  );
})().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});