import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { Avatar } from "../../components/Avatar";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { errorMessage } from "../../lib/api";
import { formatTime, nextCursor, validId } from "../../lib/cursor";
import { getGroupInvitations, respondToInvitation } from "./api";

const invitationsKey = ["chat-group-invitations"];

export function GroupInvitations({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (id: number) => void;
}) {
  const client = useQueryClient();
  const [declining, setDeclining] = useState<{ id: number; group: string }>();
  const query = useInfiniteQuery({
    queryKey: invitationsKey,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => getGroupInvitations(pageParam, signal),
    getNextPageParam: (page, _pages, cursor) => nextCursor(page, cursor),
  });
  const items = query.data?.pages.flatMap((page) => page.items || []) || [];
  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: number; accept: boolean }) =>
      respondToInvitation(id, accept),
    onSuccess: async (conversationId, variables) => {
      if (!variables.accept) setDeclining(undefined);
      await client.invalidateQueries({ queryKey: invitationsKey });
      if (validId(conversationId)) {
        await client.invalidateQueries({ queryKey: ["conversations"] });
        onOpen(conversationId);
      }
    },
    onError: () => void client.invalidateQueries({ queryKey: invitationsKey }),
  });

  return (
    <Modal
      title="Lời mời vào nhóm"
      onClose={onClose}
      pending={respond.isPending}
    >
      {query.isPending ? (
        <Loading label="Đang tải lời mời…" />
      ) : (
        <div className="x-modal-stack">
          {!items.length && !query.isError && (
            <p className="x-post-meta">Chưa có lời mời vào nhóm.</p>
          )}
          {!!items.length && (
            <ul className="x-modal-list">
              {items.map((item) => {
                const expired =
                  !!item.expires_at &&
                  Date.parse(item.expires_at) <= Date.now();
                return (
                  <li key={item.invitation_id} className="x-modal-row">
                    <Avatar
                      name={item.group_name}
                      url={item.group_avatar_url}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong>{item.group_name || "Nhóm trò chuyện"}</strong>
                      {item.inviter_name && (
                        <p className="x-post-meta">Người mời: {item.inviter_name}</p>
                      )}
                      {item.expires_at && (
                        <p className="x-post-meta">
                          {expired
                            ? "Đã hết hạn"
                            : `Hết hạn ${formatTime(item.expires_at)}`}
                        </p>
                      )}
                      <div className="inline-actions" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={
                            respond.isPending ||
                            expired ||
                            !validId(item.invitation_id)
                          }
                          onClick={() =>
                            respond.mutate({
                              id: item.invitation_id,
                              accept: true,
                            })
                          }
                        >
                          Chấp nhận
                        </button>
                        <button
                          type="button"
                          className="button button-secondary"
                          disabled={
                            respond.isPending ||
                            expired ||
                            !validId(item.invitation_id)
                          }
                          onClick={() => {
                            if (!validId(item.invitation_id)) return;
                            respond.reset();
                            setDeclining({ id: item.invitation_id, group: item.group_name || "Nhóm trò chuyện" });
                          }}
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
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
          {respond.isError && !declining && (
            <ErrorNotice message={errorMessage(respond.error)} />
          )}
          {respond.isSuccess && !respond.variables?.accept && (
            <p role="status" className="x-post-meta">
              Đã từ chối lời mời.
            </p>
          )}
          <LoadMore
            hasNext={!!query.hasNextPage}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </div>
      )}
      {declining && <ConfirmDialog
        title="Từ chối lời mời vào nhóm?"
        description={`Lời mời tham gia “${declining.group}” sẽ bị gỡ khỏi danh sách chờ.`}
        confirmLabel="Từ chối"
        pending={respond.isPending}
        error={respond.isError ? errorMessage(respond.error) : undefined}
        onConfirm={() => respond.mutate({ id: declining.id, accept: false })}
        onClose={() => { respond.reset(); setDeclining(undefined); }}
      />}
    </Modal>
  );
}
