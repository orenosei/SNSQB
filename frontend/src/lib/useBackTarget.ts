import { useLocation } from "react-router";

export function useBackTarget(
  fallback: string,
  alternatives: readonly (string | RegExp)[] = [],
) {
  const { state } = useLocation();
  const backTo: unknown = state?.backTo;
  if (typeof backTo !== "string") return fallback;
  const [pathname] = backTo.split("?", 1);
  const allowed = [fallback, ...alternatives].some((target) =>
    typeof target === "string" ? target === pathname : target.test(pathname),
  );
  return allowed ? backTo : fallback;
}
