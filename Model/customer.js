const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const customerSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: [true, "First name is required"], trim: true },
    lastName: { type: String, required: [true, "Last name is required"], trim: true },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      trim: true,
    },

    // Stored as a bcrypt hash, never plain text. select:false = hidden from queries by default.
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },

    dateOfBirth: { type: Date, required: [true, "Date of birth is required"] },

    // Onboarding identity: customer provides BVN or NIN (11 digits each)
    bvn: {
      type: String,
      match: [/^\d{11}$/, "BVN must be 11 digits"],
      unique: true,
      sparse: true, // allows many customers with no BVN
      select: false,
    },
    nin: {
      type: String,
      match: [/^\d{11}$/, "NIN must be 11 digits"],
      unique: true,
      sparse: true,
      select: false,
    },

    // Filled in AFTER the bank API creates the account
    accountNumber: { type: String, unique: true, sparse: true },

    status: {
      type: String,
      enum: ["active", "suspended", "closed"],
      default: "active",
    },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Rule: at least one of BVN or NIN must be present
customerSchema.pre("validate", function () {
  if (!this.bvn && !this.nin) {
    this.invalidate("bvn", "Either BVN or NIN is required");
  }
});

// Hash the password before saving, only when it was set or changed
customerSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Used at login: compares typed password with the stored hash
customerSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

// Strip sensitive fields whenever a customer is sent as JSON
customerSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.bvn;
    delete ret.nin;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Customer", customerSchema);