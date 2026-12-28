import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Modal } from "../../components/Modal";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { useProfile } from "../profile/api";
import { usePost } from "./api";
import { CommentDraftContext, CommentSection } from "./Comments";
import { PostCard } from "./PostCard";
import { PostForm, PostNavigationGuard } from "./PostForm";
import { postOverlayUrl } from "./postOverlayUrl";

export function PostOverlay({ id, editing }: { id: number; editing: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const query = usePost(id);
  const profile = useProfile();
  const [composerHost, setComposerHost] = useState<HTMLDivElement | null>(null);
  const [dirtyEditors, setDirtyEditors] = useState<ReadonlySet<string>>(new Set());
  const reportDraft = useCallback((editorId: string, dirty: boolean) => {
    setDirtyEditors(editors => {
      if (editors.has(editorId) === dirty) return editors;
      const next = new Set(editors);
      if (dirty) next.add(editorId);
      else next.delete(editorId);
      return next;
    });
  }, []);
  const hasDraft = !editing && dirtyEditors.size > 0;
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  function close() {
    const leave = () => {
      if (location.state?.postOverlay) navigate(-1);
      else navigate(postOverlayUrl(location), { replace: true });
    };
    if (editing || hasDraft || matchMedia("(prefers-reduced-motion: reduce)").matches) return leave();
    if (closeTimer.current !== undefined) return;
    setClosing(true);
    closeTimer.current = setTimeout(leave, 170);
  }

  function showPost() {
    navigate(postOverlayUrl(location, id), { replace: true, state: location.state });
  }

  return (
    <Modal title={editing ? "Chỉnh sửa bài viết" : "Bài viết"} onClose={close}
      dismissOnBackdrop className={`x-post-overlay${closing ? " x-post-overlay-closing" : ""}`}>
      <div className="x-post-overlay-scroll">
        {query.isPending || (editing && profile.isPending) ? (
          <Loading label="Đang tải bài viết…" />
        ) : query.isError || !query.data ? (
          <QueryError error={query.error} retry={() => void query.refetch()} />
        ) : editing ? (
          profile.data?.user_id && query.data.author?.user_id === profile.data.user_id
            ? <PostForm key={id} initial={query.data} onSaved={showPost} onCancel={showPost} />
            : <ErrorNotice message="Bạn chỉ được chỉnh sửa bài viết của chính mình." />
        ) : (
          <div>
            <PostCard post={query.data} detail inOverlay />
            <CommentDraftContext.Provider value={reportDraft}>
              <section id="post-overlay-comments" aria-label="Bình luận bài viết">
                <CommentSection postId={id} count={query.data.comment_count} composerHost={composerHost} />
              </section>
            </CommentDraftContext.Provider>
          </div>
        )}
      </div>
      {!editing && query.data && !query.isError && <div className="x-post-overlay-footer" ref={setComposerHost} />}
      {hasDraft && <PostNavigationGuard />}
    </Modal>
  );
}
