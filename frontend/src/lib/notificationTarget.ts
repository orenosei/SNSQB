import type { NotificationDto } from "./contracts/v2";
import { validId } from "./cursor";

/** Only destinations implemented by this frontend may be followed from API data. */
export function supportedDestination(value?: string): string | undefined {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return;
  try {
    const url = new URL(value, "https://snsqb.invalid");
    if (url.origin !== "https://snsqb.invalid") return;
    if (
      /^\/(?:$|me$|friends$|my-posts$|search$|question-bank$|practice-catalog$|videos$|chat$|notifications(?:\/[1-9]\d*)?$|comments\/[1-9]\d*$|rewards$|badges(?:\/[1-9]\d*)?$|cosmetics$|settings\/(?:profile|password|notifications|devices|account-deletion)$|posts\/(?:new|[1-9]\d*(?:\/edit)?)$|users\/[1-9]\d*(?:\/badges)?$|submissions(?:\/(?:new|[1-9]\d*(?:\/edit)?))?$|practice\/[1-9]\d*$|lecturer\/(?:reviews|exams|topics|course-classes)(?:\/(?:new|[1-9]\d*))?$)/.test(
        url.pathname,
      )
    )
      return url.pathname + url.search + url.hash;
  } catch {
    /* Unsupported destination. */
  }
}

export function notificationDestination(item: NotificationDto, canReview = false) {
  if (item.metadata?.withdrawn) return;
  const target = item.target;
  const supported = supportedDestination(target?.url);
  const explicit = !canReview && supported?.startsWith("/lecturer/") ? undefined : supported;
  const post = explicit && /^\/posts\/[1-9]\d*(?:[?#]|$)/.test(explicit) ? explicit :
    target?.type === "POST" && validId(target.target_id) ? `/posts/${target.target_id}` : undefined;
  const source = item.metadata?.source;
  if ((item.type === "NEW_COMMENT" || item.type === "COMMENT_REPLY") && validId(source)) {
    if (!post) return `/comments/${source}`;
    const url = new URL(post, "https://snsqb.invalid");
    url.searchParams.set("comment", String(source));
    return url.pathname + url.search + url.hash;
  }
  if (post) return post;
  if (!target) {
    if (item.type === "FRIEND_REQUEST") return "/friends";
    if (item.type === "FRIEND_ACCEPTED" && validId(item.actor?.user_id))
      return `/users/${item.actor.user_id}`;
    if (item.type === "LEADERBOARD_HONOR") return "/rewards?tab=leaderboard";
    return;
  }
  if (explicit) return explicit;
  if (!validId(target.target_id)) return;
  switch (target.type) {
    case "USER":
      return `/users/${target.target_id}`;
    case "SESSION":
      return `/practice/${target.target_id}`;
    case "CONVERSATION":
      return `/chat?id=${target.target_id}`;
    case "BADGE":
      return `/badges/${target.target_id}`;
    case "QUESTION":
      if (item.type === "QUESTION_ERROR_REPORTED" && canReview)
        return `/lecturer/reviews?reportQuestion=${target.target_id}`;
      return;
    default:
      return;
  }
}
