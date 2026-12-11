import { isAxiosError } from "axios";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Mail,
  MapPin,
  Pencil,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { errorMessage } from "../../lib/api";
import { VerifyEmailButton } from "../account/EmailVerification";
import { useUserPosts } from "../posts/api";
import { PostCard } from "../posts/PostCard";
import { useProfile } from "./api";

const roleNames = {
  STUDENT: "Sinh viên",
  LECTURER: "Giảng viên",
  ADMIN: "Quản trị viên",
};

const valueOrEmpty = (value?: number) =>
  value === undefined || value === null
    ? "—"
    : new Intl.NumberFormat("vi-VN").format(value);

function dateLabel(value?: string) {
  if (!value) return "Chưa cập nhật";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "Chưa cập nhật"
    : new Intl.DateTimeFormat("vi-VN").format(date);
}

function MyProfilePosts() {
  const query = useUserPosts(undefined, true);
  const posts = query.data?.pages.flatMap((page) => page.items || []) || [];
  if (query.isPending) return <Loading label="Đang tải bài viết…" />;
  return (
    <>
      {posts.length === 0 && !query.isError && (
        <EmptyState
          title="Chưa có bài viết"
          description="Chia sẻ điều vừa học cùng mọi người trên bảng tin."
          action={
            <Link to="/posts/new" className="button button-primary">
              Viết bài đầu tiên
            </Link>
          }
        />
      )}
      <div className="x-post-list">
        {posts.map((post, index) => (
          <PostCard key={post.post_id || index} post={post} />
        ))}
      </div>
      {query.isError && (
        <QueryError
          error={query.error}
          retry={() =>
            void (query.isFetchNextPageError
              ? query.fetchNextPage()
              : query.refetch())
          }
        />
      )}
      <LoadMore
        hasNext={!!query.hasNextPage}
        pending={query.isFetchingNextPage}
        load={() => void query.fetchNextPage()}
      />
    </>
  );
}

export function ProfilePage() {
  const { data: profile, isPending, error, refetch, isFetching } = useProfile();
  const location = useLocation();
  const [tab, setTab] = useState<"about" | "posts">("about");

  if (isPending) return <Loading />;
  if (error || !profile) {
    return (
      <div className="x-feed-page">
        <StickyHeader title="Hồ sơ cá nhân" backTo="/" />
        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <ErrorNotice message={errorMessage(error)} />
          <div className="inline-actions">
            <button
              type="button"
              className="button button-secondary"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              Thử lại
            </button>
            {isAxiosError(error) && error.response?.status === 403 && (
              <VerifyEmailButton />
            )}
          </div>
        </div>
      </div>
    );
  }

  const cover = imageUrl(profile.cover_url);

  return (
    <div className="x-feed-page">
      <StickyHeader
        title={profile.full_name || "Hồ sơ của bạn"}
        subtitle={`${valueOrEmpty(profile.total_proposed_questions)} câu hỏi đề xuất · ${valueOrEmpty(profile.gamification_points)} điểm`}
        backTo="/"
      />

      {location.state?.saved && (
        <div className="x-feed-banner-notice" role="status" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Check size={17} />
          <span>Đã cập nhật hồ sơ của bạn.</span>
        </div>
      )}

      <section aria-label="Hồ sơ cá nhân">
        <div
          className="x-profile-cover"
          style={
            cover
              ? { backgroundImage: `url(${JSON.stringify(cover)})` }
              : undefined
          }
        />

        <div className="x-profile-identity">
          <div className="x-profile-avatar-row">
            <div className="x-profile-avatar-ring">
              <Avatar
                large
                name={profile.full_name}
                url={profile.avatar_url}
                frame={profile.frame_url}
              />
            </div>
            <div className="x-profile-actions">
              <Link className="button button-secondary" to="/settings/profile">
                <Pencil size={15} /> Chỉnh sửa hồ sơ
              </Link>
              {profile.verified === false && <VerifyEmailButton />}
              <Link className="button button-secondary" to="/settings/password">
                Đổi mật khẩu
              </Link>
            </div>
          </div>

          <div className="x-profile-name-row">
            <h2>{profile.full_name || "Bạn chưa cập nhật họ tên"}</h2>
            {profile.verified && (
              <ShieldCheck
                size={20}
                className="x-verified-badge"
                aria-label="Đã xác minh"
              />
            )}
          </div>
          <p className="x-profile-handle">
            {profile.role ? roleNames[profile.role] : "Thành viên SNSQB"}
            {profile.class_name ? ` · ${profile.class_name}` : ""}
          </p>

          <p className="x-profile-bio">
            {profile.bio ||
              "Một vài dòng giới thiệu sẽ giúp mọi người hiểu bạn hơn. Bắt đầu bằng điều bạn yêu thích nhé!"}
          </p>

          <div className="x-profile-meta-inline">
            {profile.email && (
              <span>
                <Mail size={15} /> {profile.email}
              </span>
            )}
            <span>
              <CalendarDays size={15} /> {dateLabel(profile.date_of_birth)}
            </span>
            {profile.timezone && (
              <span>
                <MapPin size={15} /> {profile.timezone}
              </span>
            )}
          </div>

          <div className="x-profile-counts">
            <Link to="/friends">
              <strong>{valueOrEmpty(profile.friends_count)}</strong> bạn bè
            </Link>
            <Link to="/friends?tab=followers">
              <strong>{valueOrEmpty(profile.followers_count)}</strong> người theo
              dõi
            </Link>
            <Link to="/friends?tab=following">
              <strong>{valueOrEmpty(profile.following_count)}</strong> đang theo
              dõi
            </Link>
            <Link to="/badges?tab=mine">
              <strong>{valueOrEmpty(profile.badges_count)}</strong> huy hiệu
            </Link>
          </div>
        </div>
      </section>

      <TabBar
        tabs={[
          { id: "about", label: "Giới thiệu" },
          { id: "posts", label: "Bài viết" },
          { id: "submissions", label: "Bộ câu hỏi", to: "/submissions" },
        ]}
        activeId={tab}
        onChange={(next) => {
          if (next === "about" || next === "posts") setTab(next);
        }}
        ariaLabel="Mục hồ sơ"
      />

      {tab === "posts" ? (
        <MyProfilePosts />
      ) : (
        <>
          <section className="x-profile-section">
            <h3>Thông tin cá nhân</h3>
            <dl className="x-dl-grid">
              <div>
                <dt>
                  <Mail size={15} /> Email
                </dt>
                <dd>{profile.email || "Chưa cập nhật"}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays size={15} /> Ngày sinh
                </dt>
                <dd>{dateLabel(profile.date_of_birth)}</dd>
              </div>
              <div>
                <dt>
                  <Users size={15} /> Giới tính
                </dt>
                <dd>
                  {profile.gender === "MALE"
                    ? "Nam"
                    : profile.gender === "FEMALE"
                      ? "Nữ"
                      : "Chưa cập nhật"}
                </dd>
              </div>
              <div>
                <dt>
                  <MapPin size={15} /> Múi giờ
                </dt>
                <dd>{profile.timezone || "Chưa cập nhật"}</dd>
              </div>
            </dl>
          </section>

          <section className="x-profile-section">
            <h3>Thông tin học tập</h3>
            <dl className="x-dl-grid">
              <div>
                <dt>Trường / Khoa / Viện</dt>
                <dd>{profile.school_faculty || "Chưa cập nhật"}</dd>
              </div>
              <div>
                <dt>Chuyên ngành</dt>
                <dd>{profile.major || "Chưa cập nhật"}</dd>
              </div>
              <div>
                <dt>Lớp sinh hoạt</dt>
                <dd>{profile.class_name || "Chưa cập nhật"}</dd>
              </div>
              <div>
                <dt>Mã sinh viên / giảng viên</dt>
                <dd>{profile.student_lecturer_code || "Chưa cập nhật"}</dd>
              </div>
            </dl>
          </section>

          <section className="x-profile-section">
            <h3>Dấu ấn &amp; Cài đặt nhanh</h3>
            <div className="x-profile-counts" style={{ marginTop: 0, marginBottom: 12 }}>
              <span>
                <strong>{valueOrEmpty(profile.total_proposed_questions)}</strong>{" "}
                câu hỏi đề xuất
              </span>
              <span>
                <strong>{valueOrEmpty(profile.gamification_points)}</strong> điểm
                tích lũy
              </span>
            </div>
            <div className="inline-actions">
              <Link to="/my-posts" className="button button-secondary">
                Tất cả bài viết <ChevronRight size={15} />
              </Link>
              <Link
                to="/settings/account-deletion"
                className="text-button"
              >
                Xóa tài khoản
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
