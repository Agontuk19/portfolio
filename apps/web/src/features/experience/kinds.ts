const isVolunteering = (role: Readonly<{ employment_type: string }>) =>
  role.employment_type === "volunteer";

/** Paid work and volunteering are told apart, and a kind without entries is left out. */
export function byKind<T extends Readonly<{ employment_type: string }>>(
  experiences: readonly T[],
): readonly Readonly<{ name: string; roles: readonly T[] }>[] {
  return [
    { name: "Professional", roles: experiences.filter((role) => !isVolunteering(role)) },
    { name: "Volunteering", roles: experiences.filter(isVolunteering) },
  ].filter(({ roles }) => roles.length > 0);
}

/** How many roles the home page has room for. The experience page has all of them. */
const HOME_ROLES = 2;

/**
 * The latest roles for the home page: paid ones first, but never without volunteering when
 * there is some. The list comes in display order, latest first.
 */
export function forHomePage<T extends Readonly<{ employment_type: string }>>(
  experiences: readonly T[],
): readonly T[] {
  const paid = experiences.filter((role) => !isVolunteering(role)).slice(0, HOME_ROLES);
  const volunteering = experiences.filter(isVolunteering);
  return [...paid, ...volunteering.slice(0, paid.length > 0 ? 1 : HOME_ROLES)];
}
