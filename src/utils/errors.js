class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
const E = {
  badRequest: (m = 'Invalid request', d) => new ApiError(400, 'VALIDATION_ERROR', m, d),
  unauthorized: (m = 'Authentication required') => new ApiError(401, 'UNAUTHORIZED', m),
  forbidden: (m = 'You do not have permission to perform this action') => new ApiError(403, 'FORBIDDEN', m),
  notFound: (m = 'Resource not found') => new ApiError(404, 'NOT_FOUND', m),
  conflict: (m, d) => new ApiError(409, 'CONFLICT', m, d),
  unprocessable: (m, d) => new ApiError(422, 'INVALID_REFERENCE', m, d),
};
module.exports = { ApiError, E };