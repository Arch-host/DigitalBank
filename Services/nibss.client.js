const axios = require("axios");
const AppError = require("../Utils/AppError");

const http = axios.create({
  baseURL: process.env.NIBSS_BASE_URL,
  timeout: 60000,
  headers: { "Content-Type": "application/json" },
});

/// ---------- Token handling ----------
let cachedToken = null;
let pendingTokenRequest = null;

async function fetchToken() {
  const { data } = await http.post("/api/auth/token", {
    apiKey: process.env.NIBSS_API_KEY,
    apiSecret: process.env.NIBSS_API_SECRET,
  });

  if (typeof data !== "object" || !data.token) {
    throw new AppError("Bank API did not return a token. Check NIBSS_BASE_URL", 502);
  }
  return data.token; // confirmed by your debug output: { token, fintech }
}

async function getToken(forceRefresh = false) {
  if (cachedToken && !forceRefresh) return cachedToken;
  if (!pendingTokenRequest) {
    pendingTokenRequest = fetchToken()
      .then((t) => (cachedToken = t))
      .finally(() => (pendingTokenRequest = null));
  }
  return pendingTokenRequest;
}

// ---------- Error translation ----------
function toAppError(err) {
  if (err instanceof AppError) return err;
  const status = err.response?.status || 502;
  const message =
    err.response?.data?.message || err.response?.data?.error || "Bank API request failed";
  const appErr = new AppError(message, status);
  appErr.indeterminate = !err.response;
  // Keep the real error for debugging (never send this to the client)
  appErr.cause = {
    code: err.code,                 // e.g. ENOTFOUND, ECONNABORTED
    message: err.message,
    url: `${err.config?.baseURL ?? ""}${err.config?.url ?? ""}`,
    upstreamStatus: err.response?.status,
    upstreamBody: err.response?.data,
  };
  return appErr;
}

// ---------- The one function everything goes through ----------
async function call(config, { auth = true } = {}) {
  try {
    if (!auth) return (await http(config)).data;

    const send = async (token) =>
      (await http({ ...config, headers: { ...config.headers, Authorization: `Bearer ${token}` } })).data;

    try {
      return await send(await getToken());
    } catch (err) {
      // Token expired: get a fresh one and retry ONCE (a 401 means nothing was processed)
      if (err.response?.status === 401) return await send(await getToken(true));
      throw err;
    }
  } catch (err) {
    throw toAppError(err);
  }
}

// ---------- Public functions ----------
module.exports = {
  // One-time setup
  onboardFintech: ({ name, email }) =>
    call({ method: "post", url: "/api/fintech/onboard", data: { name, email } }, { auth: false }),

  registerWebhook: (url) =>
    call({ method: "post", url: "/api/fintech/webhook", data: { url } }),

  // Identity checks (dob format: "YYYY-MM-DD")
  validateBvn: (bvn) =>
    call({ method: "post", url: "/api/validateBvn", data: { bvn } }, { auth: false }),
  validateNin: (nin) =>
    call({ method: "post", url: "/api/validateNin", data: { nin } }, { auth: false }),
  insertBvn: (data) => call({ method: "post", url: "/api/insertBvn", data }, { auth: false }),
  insertNin: (data) => call({ method: "post", url: "/api/insertNin", data }, { auth: false }),

  // Accounts
createAccount: ({ kycType, kycID, dob }) =>
  call({
    method: "post",
    url: "/api/account/create",
    data: { kycType: String(kycType).toLowerCase(), kycID, dob },
  }),
  nameEnquiry: (accountNumber) =>
    call({ method: "get", url: `/api/account/name-enquiry/${accountNumber}` }),
  getBalance: (accountNumber) =>
    call({ method: "get", url: `/api/account/balance/${accountNumber}` }),
  listAccounts: () => call({ method: "get", url: "/api/accounts" }),

  // Money
  transfer: ({ from, to, amount }) =>
    call({ method: "post", url: "/api/transfer", data: { from, to, amount } }),
  getTransaction: (ref) =>
    call({ method: "get", url: `/api/transaction/${ref}` }),
};