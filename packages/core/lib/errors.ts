/** An error whose message is safe to show the user. Pure: domain commands throw it. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
