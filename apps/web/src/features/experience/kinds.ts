/** Paid work and volunteering are told apart, and a kind without entries is left out. */
export function byKind<T extends Readonly<{ employment_type: string }>>(
  experiences: readonly T[],
): readonly Readonly<{ name: string; roles: readonly T[] }>[] {
  const volunteer = (role: T) => role.employment_type === "volunteer";
  return [
    { name: "Professional", roles: experiences.filter((role) => !volunteer(role)) },
    { name: "Volunteering", roles: experiences.filter(volunteer) },
  ].filter(({ roles }) => roles.length > 0);
}
