/** Keep route transitions instant like X so navigation feels immediate. */
export function useSurfaceEntrance(
  _surface: { readonly current: HTMLElement | null },
  _pathname: string,
) {
  // Intentionally no-op: page entrance animations are disabled in the X-style shell.
}
