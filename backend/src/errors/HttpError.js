export default class HttpError extends Error {
  constructor(status, message, details = null, code = undefined) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
    if (code) this.code = code;
  }
}
