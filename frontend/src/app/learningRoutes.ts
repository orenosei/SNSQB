export const learningTabs = [
  { id: "practice", label: "Luyện tập", to: "/practice-catalog", end: true },
  { id: "submissions", label: "Đóng góp của tôi", to: "/submissions", end: true },
  { id: "videos", label: "Video bài giảng", to: "/videos", end: true },
];

export function isLearningListRoute(pathname: string) {
  const path = pathname.replace(/\/$/, "");
  return path === "/question-bank" || learningTabs.some(tab => tab.to === path);
}

export function isLearningRoute(pathname: string) {
  return isLearningListRoute(pathname) || /^\/(?:practice|submissions)\//.test(pathname);
}
