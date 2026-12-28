import { restoreWebSession } from "../lib/api";
import { lazy, useEffect, useState } from "react";
import { Navigate, Outlet, Route, Link, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "./AppShell";
import { WelcomeSplash } from "../components/ui/WelcomeSplash";
import { ErrorFallback } from "../components/ErrorBoundary";
import { LoginPage } from "../features/auth/LoginPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { EditProfilePage } from "../features/profile/EditProfilePage";
import { sessionRestoreSuppressed, useSession } from "../features/auth/session";
import { FeedPage } from "../features/feed/FeedPage";
import {
  PostDetailPage,
  PostEditorPage,
  MyPostsPage,
} from "../features/posts/Pages";
import { CommentContextPage } from "../features/posts/Comments";
import { PeoplePage } from "../features/people/PeoplePage";
import { UserPage } from "../features/people/UserPage";
import { SearchPage } from "../features/search/SearchPage";
import { NotificationDetailPage, NotificationsPage } from "../features/notifications/NotificationsPage";
import { NotificationSettingsPage } from "../features/notifications/SettingsPage";
import { ChangePasswordPage } from "../features/auth/ChangePasswordPage";
import { VideoPage } from "../features/feed/VideoPage";
import { LecturerOnly } from "../features/academic/components";

const ChatPage = lazy(() => import("../features/chat/ChatPage").then(module => ({ default: module.ChatPage })));

// Keep academic screens out of the initial social/auth bundle.
const BankPage = lazy(() =>
  import("../features/academic/BankPage").then((module) => ({
    default: module.BankPage,
  })),
);
const SubmissionsPage = lazy(() =>
  import("../features/academic/SubmissionPages").then((module) => ({
    default: module.SubmissionsPage,
  })),
);
const SubmissionDetailPage = lazy(() =>
  import("../features/academic/SubmissionPages").then((module) => ({
    default: module.SubmissionDetailPage,
  })),
);
const SubmissionEditorPage = lazy(() =>
  import("../features/academic/SubmissionPages").then((module) => ({
    default: module.SubmissionEditorPage,
  })),
);
const PracticePage = lazy(() =>
  import("../features/academic/PracticePage").then((module) => ({
    default: module.PracticePage,
  })),
);
const ReviewListPage = lazy(() =>
  import("../features/academic/ReviewPages").then((module) => ({
    default: module.ReviewListPage,
  })),
);
const ReviewDetailPage = lazy(() =>
  import("../features/academic/ReviewPages").then((module) => ({
    default: module.ReviewDetailPage,
  })),
);
const ExamsPage = lazy(() =>
  import("../features/academic/ExamPages").then((module) => ({
    default: module.ExamsPage,
  })),
);
const ExamCreatePage = lazy(() =>
  import("../features/academic/ExamPages").then((module) => ({
    default: module.ExamCreatePage,
  })),
);
const ExamDetailPage = lazy(() =>
  import("../features/academic/ExamPages").then((module) => ({
    default: module.ExamDetailPage,
  })),
);
const DevicesPage = lazy(() => import("../features/devices/DevicesPage").then(module => ({default: module.DevicesPage})));
const ClassesPage = lazy(() => import("../features/course-classes/ClassPages").then(module => ({default: module.ClassesPage})));
const ClassDetailPage = lazy(() => import("../features/course-classes/ClassPages").then(module => ({default: module.ClassDetailPage})));

const RewardsPage = lazy(() =>
  import("../features/rewards/RewardsPages").then((module) => ({ default: module.RewardsPage })),
);
const LegacyRewardsPage = lazy(() =>
  import("../features/rewards/RewardsPages").then((module) => ({ default: module.LegacyRewardsPage })),
);
const BadgeDetailPage = lazy(() =>
  import("../features/rewards/BadgePages").then((module) => ({ default: module.BadgeDetailPage })),
);
const UserBadgesPage = lazy(() =>
  import("../features/rewards/BadgePages").then((module) => ({ default: module.UserBadgesPage })),
);
const AccountDeletionPage = lazy(() =>
  import("../features/account/AccountDeletionPage").then((module) => ({ default: module.AccountDeletionPage })),
);
const PracticeCatalogPage = lazy(() =>
  import("../features/academic/PracticeCatalogPage").then((module) => ({ default: module.PracticeCatalogPage })),
);

const TopicsPage = lazy(() => import("../features/academic/TopicsPage").then((module) => ({ default: module.TopicsPage })));

function ProtectedRoute() {
  const { tokens } = useSession();
  const location = useLocation();
  const [status, setStatus] = useState<"pending" | "anonymous" | "error">("pending");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (tokens) return;
    let current = true;
    restoreWebSession().then(
      () => { if (current) setStatus("anonymous"); },
      () => { if (current) setStatus("error"); },
    );
    return () => { current = false; };
  }, [attempt, tokens]);

  if (tokens) return <Outlet />;
  if (status === "pending") return <main role="status">Đang kiểm tra phiên đăng nhập…</main>;
  if (status === "error") return (
    <main className="workspace-page">
      <p role="alert">Không thể kiểm tra phiên đăng nhập. Hãy kiểm tra kết nối và thử lại.</p>
      <button type="button" className="button button-primary" onClick={() => {
        setStatus("pending");
        setAttempt((value) => value + 1);
      }}>Thử lại</button>
      <Link to="/login" state={{ from: location.pathname + location.search }}>Đến trang đăng nhập</Link>
    </main>
  );
  return (
    <Navigate
      to="/login"
      state={
        sessionRestoreSuppressed()
          ? undefined
          : { from: location.pathname + location.search + location.hash }
      }
      replace
    />
  );
}

function App() {
  const { tokens } = useSession();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!tokens) queryClient.clear();
  }, [tokens, queryClient]);
  return (
    <>
      <WelcomeSplash />
      <Outlet />
    </>
  );
}

export const appRoutes = (
  <Route element={<App />} errorElement={<ErrorFallback />}>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<FeedPage />} />
          <Route path="/posts/new" element={<PostEditorPage />} />
          <Route path="/posts/:postId" element={<PostDetailPage />} />
          <Route path="/post/:postId" element={<PostDetailPage />} />
          <Route path="/posts/:postId/edit" element={<PostEditorPage />} />
          <Route path="/my-posts" element={<MyPostsPage />} />
          <Route path="/friends" element={<PeoplePage />} />
          <Route path="/users/:userId" element={<UserPage />} />
          <Route path="/search" handle={{ layout: "workspace" }} element={<SearchPage />} />
          <Route path="/chat" handle={{ layout: "messaging" }} element={<ChatPage />} />
          <Route path="/comments/:commentId" element={<CommentContextPage />} />
          <Route path="/notifications/:notificationId" handle={{ layout: "workspace" }} element={<NotificationDetailPage />} />
          <Route path="/notifications" handle={{ layout: "workspace" }} element={<NotificationsPage />} />
          <Route path="/settings/notifications" handle={{ layout: "workspace" }} element={<NotificationSettingsPage />} />
          <Route path="/settings/password" handle={{ layout: "workspace" }} element={<ChangePasswordPage />} />
          <Route path="/settings/devices" handle={{ layout: "workspace" }} element={<DevicesPage />} />
          <Route path="/lecturer/course-classes" handle={{ layout: "workspace" }} element={<LecturerOnly><ClassesPage/></LecturerOnly>} />
          <Route path="/lecturer/course-classes/:courseClassId" handle={{ layout: "workspace" }} element={<LecturerOnly><ClassDetailPage/></LecturerOnly>} />
          <Route path="/videos" handle={{ layout: "workspace" }} element={<VideoPage />} />
          <Route path="/lecturer/topics" handle={{ layout: "workspace" }} element={<LecturerOnly><TopicsPage /></LecturerOnly>} />
          <Route path="/question-bank" handle={{ layout: "workspace" }} element={<BankPage />} />
          <Route path="/practice-catalog" handle={{ layout: "workspace" }} element={<PracticeCatalogPage />} />
          <Route path="/rewards" handle={{ layout: "workspace" }} element={<RewardsPage />} />
          <Route path="/badges" handle={{ layout: "workspace" }} element={<LegacyRewardsPage section="badges" />} />
          <Route path="/badges/:badgeId" handle={{ layout: "workspace" }} element={<BadgeDetailPage />} />
          <Route path="/users/:userId/badges" element={<UserBadgesPage />} />
          <Route path="/cosmetics" handle={{ layout: "workspace" }} element={<LegacyRewardsPage section="shop" />} />
          <Route path="/settings/account-deletion" handle={{ layout: "workspace" }} element={<AccountDeletionPage />} />
          <Route path="/submissions" handle={{ layout: "workspace" }} element={<SubmissionsPage />} />
          <Route path="/submissions/new" handle={{ layout: "workspace" }} element={<SubmissionEditorPage />} />
          <Route
            path="/submissions/:sessionId" handle={{ layout: "workspace" }}
            element={<SubmissionDetailPage />}
          />
          <Route
            path="/submissions/:sessionId/edit" handle={{ layout: "workspace" }}
            element={<SubmissionEditorPage />}
          />
          <Route path="/practice/:sessionId" handle={{ layout: "workspace" }} element={<PracticePage />} />
          <Route
            path="/lecturer/reviews" handle={{ layout: "workspace" }}
            element={
              <LecturerOnly>
                <ReviewListPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/reviews/:sessionId" handle={{ layout: "workspace" }}
            element={
              <LecturerOnly>
                <ReviewDetailPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams" handle={{ layout: "workspace" }}
            element={
              <LecturerOnly>
                <ExamsPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams/new" handle={{ layout: "workspace" }}
            element={
              <LecturerOnly>
                <ExamCreatePage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams/:examId" handle={{ layout: "workspace" }}
            element={
              <LecturerOnly>
                <ExamDetailPage />
              </LecturerOnly>
            }
          />
          <Route path="/me" element={<ProfilePage />} />
          <Route path="/settings/profile" handle={{ layout: "workspace" }} element={<EditProfilePage />} />
          <Route
            path="*"
            element={
              <div className="x-not-found">
                <p className="eyebrow text-brand">404</p>
                <h1>Chưa tìm thấy trang này</h1>
                <Link to="/" className="button button-primary">
                  Về trang chủ
                </Link>
              </div>
            }
          />
        </Route>
      </Route>
  </Route>
);
