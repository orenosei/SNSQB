import { useEffect } from "react";
import { useNavigate } from "react-router";

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function useGlobalShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (document.querySelector("dialog[open]")) return;

      if (event.key === "/") {
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>(
          '[data-global-search-input="true"]',
        );
        if (input && input.offsetParent !== null) {
          input.focus();
          input.select();
        } else {
          navigate("/search");
        }
      } else if (event.key === "n") {
        event.preventDefault();
        navigate("/posts/new");
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navigate]);
}
