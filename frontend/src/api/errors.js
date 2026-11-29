/**
 * Normalised API error. Mirrors the backend's error envelope:
 *   { "error": { "code": "DUPLICATE_CODE", "message": "...", "details": { field: message } } }
 * `details` carries field-level validation errors (HTTP 422) so forms can show them inline.
 */
export class ApiError extends Error {
  constructor({ status = 0, code = "UNKNOWN", message = "Something went wrong.", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNotFound() {
    return this.status === 404;
  }

  get fieldErrors() {
    return this.details && typeof this.details === "object" ? this.details : {};
  }
}
