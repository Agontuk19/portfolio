export type SaveFailure = Readonly<{
  ok: false;
  message: string;
  /** Messages by field. A nested one is there under its whole path and its first part. */
  fields: Readonly<Record<string, string>>;
}>;

export type SaveOutcome<Saved extends object = object> =
  Readonly<{ ok: true } & Saved> | SaveFailure;

/** Redirecting to the sign-in page instead would throw away what the owner has written. */
export const SIGNED_OUT: SaveFailure = {
  ok: false,
  message: "Your session has ended. Sign in again in another tab, then save here.",
  fields: {},
};

/** When the save itself could not be sent. */
export const NOT_SENT: SaveFailure = {
  ok: false,
  message: "Nothing was saved. Try again in a moment.",
  fields: {},
};
