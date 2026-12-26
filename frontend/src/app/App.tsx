import { restoreWebSession } from "../lib/api";
import { lazy, useEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, Link, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AppShell } from "./AppShell";
import { WelcomeSplash } from "../components/ui/WelcomeSplash";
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
const BadgesPage = lazy(() =>
  import("../features/rewards/BadgePages").then((module) => ({ default: module.BadgesPage })),
);
const BadgeDetailPage = lazy(() =>
  import("../features/rewards/BadgePages").then((module) => ({ default: module.BadgeDetailPage })),
);
const UserBadgesPage = lazy(() =>
  import("../features/rewards/BadgePages").then((module) => ({ default: module.UserBadgesPage })),
);
const CosmeticsPage = lazy(() =>
  import("../features/rewards/CosmeticsPage").then((module) => ({ default: module.CosmeticsPage })),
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

export function App() {
  const { tokens } = useSession();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!tokens) queryClient.clear();
  }, [tokens, queryClient]);
  return (
    <>
      <WelcomeSplash />
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<FeedPage />} />
          <Route path="/posts/new" element={<PostEditorPage />} />
          <Route path="/posts/:postId" element={<PostDetailPage />} />
          <Route path="/posts/:postId/edit" element={<PostEditorPage />} />
          <Route path="/my-posts" element={<MyPostsPage />} />
          <Route path="/friends" element={<PeoplePage />} />
          <Route path="/users/:userId" element={<UserPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/comments/:commentId" element={<CommentContextPage />} />
          <Route path="/notifications/:notificationId" element={<NotificationDetailPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings/notifications" element={<NotificationSettingsPage />} />
          <Route path="/settings/password" element={<ChangePasswordPage />} />
          <Route path="/settings/devices" element={<DevicesPage />} />
          <Route path="/lecturer/course-classes" element={<LecturerOnly><ClassesPage/></LecturerOnly>} />
          <Route path="/lecturer/course-classes/:courseClassId" element={<LecturerOnly><ClassDetailPage/></LecturerOnly>} />
          <Route path="/videos" element={<VideoPage />} />
          <Route path="/lecturer/topics" element={<LecturerOnly><TopicsPage /></LecturerOnly>} />
          <Route path="/question-bank" element={<BankPage />} />
          <Route path="/practice-catalog" element={<PracticeCatalogPage />} />
          <Route path="/rewards" element={<RewardsPage />} />
          <Route path="/badges" element={<BadgesPage />} />
          <Route path="/badges/:badgeId" element={<BadgeDetailPage />} />
          <Route path="/users/:userId/badges" element={<UserBadgesPage />} />
          <Route path="/cosmetics" element={<CosmeticsPage />} />
          <Route path="/settings/account-deletion" element={<AccountDeletionPage />} />
          <Route path="/submissions" element={<SubmissionsPage />} />
          <Route path="/submissions/new" element={<SubmissionEditorPage />} />
          <Route
            path="/submissions/:sessionId"
            element={<SubmissionDetailPage />}
          />
          <Route
            path="/submissions/:sessionId/edit"
            element={<SubmissionEditorPage />}
          />
          <Route path="/practice/:sessionId" element={<PracticePage />} />
          <Route
            path="/lecturer/reviews"
            element={
              <LecturerOnly>
                <ReviewListPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/reviews/:sessionId"
            element={
              <LecturerOnly>
                <ReviewDetailPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams"
            element={
              <LecturerOnly>
                <ExamsPage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams/new"
            element={
              <LecturerOnly>
                <ExamCreatePage />
              </LecturerOnly>
            }
          />
          <Route
            path="/lecturer/exams/:examId"
            element={
              <LecturerOnly>
                <ExamDetailPage />
              </LecturerOnly>
            }
          />
          <Route path="/me" element={<ProfilePage />} />
          <Route path="/settings/profile" element={<EditProfilePage />} />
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
    </Routes>
    </>
  );
}
