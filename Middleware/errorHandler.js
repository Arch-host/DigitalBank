module.exports = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;

  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  }
  if (err.code === 11000) {
    status = 409;
    message = "A record with these details already exists";
  }
  if (status >= 500) {
    console.error(err); // full detail stays in your terminal
    message = "Something went wrong";
  }
  res.status(status).json({ message });
};