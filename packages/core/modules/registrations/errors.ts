export type RegistrationErrorCode = "not_found" | "not_open" | "full" | "invalid_answers" | "not_registered";

export class RegistrationError extends Error {
  constructor(
    public readonly code: RegistrationErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "RegistrationError";
  }
}
