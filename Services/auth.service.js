const jwt = require("jsonwebtoken");
const Customer = require("../Model/customer");
const nibss = require("./nibss.client");
const AppError = require("../Utils/AppError");

const norm = (s) => String(s || "").trim().toLowerCase();
const dateOnly = (d) => new Date(d).toISOString().slice(0, 10);

// Ask the bank if this BVN/NIN exists AND belongs to the person registering
async function verifyIdentity(customer, kycType, kycID) {
  let result;
  try {
    result = kycType === "bvn" ? await nibss.validateBvn(kycID) : await nibss.validateNin(kycID);
  } catch (err) {
    if (err.statusCode === 400 || err.statusCode === 404) {
      throw new AppError(`${kycType.toUpperCase()} could not be verified`, 400);
    }
    throw err;
  }

  const record = result.data || result;
  const matches =
    norm(record.firstName) === norm(customer.firstName) &&
    norm(record.lastName) === norm(customer.lastName) &&
    record.dob &&
    dateOnly(record.dob) === dateOnly(customer.dateOfBirth);

  if (!matches) throw new AppError("Details do not match the identity record", 400);
}

async function register(input) {
  // Pick fields by hand. NEVER spread req.body (see bug notes below)
  const { firstName, lastName, email, phone, password, dateOfBirth, bvn, nin } = input;

  // 1. Build and validate locally FIRST, before touching the bank
  const customer = new Customer({ firstName, lastName, email, phone, password, dateOfBirth, bvn, nin });
  await customer.validate();
  if (customer.bvn && customer.nin) {
    throw new AppError("Provide either a BVN or an NIN, not both", 400);
  }

  // 2. Duplicate check
  const conditions = [{ email: customer.email }, { phone: customer.phone }];
  if (customer.bvn) conditions.push({ bvn: customer.bvn });
  if (customer.nin) conditions.push({ nin: customer.nin });
  if (await Customer.exists({ $or: conditions })) {
    throw new AppError("A customer with these details already exists", 409);
  }
  
  // Creates the identity at the bank (if needed), then verifies it
 async function onboardIdentity(customer, kycType, kycID) {
   const dob = dateOnly(customer.dateOfBirth);
   try {
     if (kycType === "bvn") {
       await nibss.insertBvn({
         bvn: kycID, firstName: customer.firstName, lastName: customer.lastName,
         dob, phone: customer.phone,
       });
     } else {
       await nibss.insertNin({
         nin: kycID, firstName: customer.firstName, lastName: customer.lastName, dob,
       });
     }
   } catch (err) {
     if (err.statusCode !== 409) throw err; // 409 = already exists, so verify ownership below
   }
   await verifyIdentity(customer, kycType, kycID);
 }

  // 3. Verify identity with the bank
  const kycType = customer.bvn ? "bvn" : "nin";
  const kycID = customer.bvn || customer.nin;
  await onboardIdentity(customer, kycType, kycID);

  // 4. Open the bank account
  const res = await nibss.createAccount({
    kycType,
    kycID,
    dob: dateOnly(customer.dateOfBirth),
  });
  const accountNumber = res.account?.accountNumber ?? res.accountNumber;
  if (!accountNumber) throw new AppError("Bank did not return an account number", 502);

  // 5. Save the customer with their account number
  try {
    customer.accountNumber = accountNumber;
    await customer.save();
  } catch (err) {
    // The bank account exists but we failed to save. Log it so it can be reconciled
    console.error("ORPHANED BANK ACCOUNT:", accountNumber, err.message);
    throw err;
  }
  return customer;
}

async function login({ email, password }) {
  if (!email || !password) throw new AppError("Email and password are required", 400);

  // String(...) stops object payloads like { "$gt": "" } (NoSQL injection)
  const customer = await Customer.findOne({ email: norm(email) }).select("+password");
  const ok = customer && (await customer.comparePassword(String(password)));
  if (!ok) throw new AppError("Invalid email or password", 401); // same message either way

  if (customer.status !== "active") throw new AppError("Account is not active", 403);

  const token = jwt.sign({ id: customer._id }, process.env.JWT_SECRET, { expiresIn: "1h" });
  customer.password = undefined;
  return { token, customer };
}

module.exports = { register, login };