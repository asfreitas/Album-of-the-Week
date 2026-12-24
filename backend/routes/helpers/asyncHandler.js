// Passes errors from async routes on to the error handler in app.js
module.exports = handler => (req, res, next) => handler(req, res, next).catch(next);
