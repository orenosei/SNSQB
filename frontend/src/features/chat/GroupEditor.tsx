import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ConfirmDialog, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { LoadMore, QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { nextCursor, validId, type CursorPage } from "../../lib/cursor";
import type { Conversation } from "./api";

type Role = "CHIEF" | "VILLAGE_ELDER" | "VILLAGER";
type Member = { user_id: number; full_name?: string; role: Role };
type Candidate = { user_id: number; full_name?: string };
type GroupAction =
  | { type: "name"; name: string }
  | { type: "add"; ids: number[] }
  | { type: "role"; id: number; role: Role }
  | { type: "remove"; id: number }
  | { type: "leave"; successor?: number };

const roleLabels: Record<Role, string> = {
  CHIEF: "Tù trưởng",
  VILLAGE_ELDER: "Già làng",
  VILLAGER: "Dân làng",
};

function CandidatePicker({
  conversationId,
  selected,
  onChange,
}: {
  conversationId?: number;
  selected: Candidate[];
  onChange: (items: Candidate[]) => void;
}) {
  const [search, setSearch] = useState("");
  const results = useInfiniteQuery({
    queryKey: ["chat-candidates", conversationId, search],
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) =>
      unwrap(
        await api.get<ApiEnvelope<CursorPage<Candidate>>>(
          "/conversations/group/candidates",
          {
            signal,
            params: {
              conversation_id: conversationId,
              search: search.trim(),
              after: pageParam,
              limit: 20,
            },
          },
        ),
      ),
    getNextPageParam: (page, _pages, cursor) => nextCursor(page, cursor),
  });
  const candidates =
    results.data?.pages.flatMap((page) => page.items || []) || [];

  return (
    <div className="x-modal-stack">
      <label>
        Tìm người để mời
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {!!selected.length && (
        <div className="x-chip-wrap">
          {selected.map((item) => (
            <button
              type="button"
              key={item.user_id}
              className="x-chip"
              onClick={() =>
                onChange(
                  selected.filter((person) => person.user_id !== item.user_id),
                )
              }
            >
              <span>Bỏ chọn {item.full_name || `#${item.user_id}`}</span>
              <span>×</span>
            </button>
          ))}
        </div>
      )}
      {results.isPending && <Loading label="Đang tìm người dùng…" />}
      {results.isError && (
        <QueryError
          error={results.error}
          retry={() =>
            void (results.isFetchNextPageError
              ? results.fetchNextPage()
              : results.refetch())
          }
        />
      )}
      {results.isSuccess && !candidates.length && (
        <p className="x-post-meta">Chưa tìm thấy người phù hợp.</p>
      )}
      {candidates
        .filter((item) => validId(item.user_id))
        .map((item) => (
          <button
            type="button"
            className="button button-secondary"
            key={item.user_id}
            disabled={
              selected.length >= 99 ||
              selected.some((person) => person.user_id === item.user_id)
            }
            onClick={() => onChange([...selected, item])}
          >
            Chọn {item.full_name || `#${item.user_id}`}
          </button>
        ))}
      <LoadMore
        hasNext={results.hasNextPage}
        pending={results.isFetchingNextPage}
        load={() => void results.fetchNextPage()}
      />
    </div>
  );
}

export function CreateChatGroup({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (id: number) => void;
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Candidate[]>([]);
  const discard = useDiscardConfirmation(!!name.trim() || selected.length > 0, onClose);
  const client = useQueryClient();
  const create = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.post<ApiEnvelope<{ conversation_id?: number }>>(
          "/conversations/group",
          {
            name: name.trim(),
            member_ids: selected.map((item) => item.user_id),
          },
        ),
      ),
    onSuccess: async (group) => {
      await client.invalidateQueries({ queryKey: ["conversations"] });
      if (validId(group?.conversation_id)) onOpen(group.conversation_id);
      else onClose();
    },
  });

  return (
    <Modal
      title="Tạo nhóm trò chuyện"
      pending={create.isPending}
      onClose={discard.close}
    >
      <form
        className="x-modal-stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() && selected.length >= 2 && !create.isPending)
            create.mutate();
        }}
      >
        <fieldset disabled={create.isPending} className="x-modal-stack" style={{ border: "none", padding: 0, margin: 0 }}>
          <label>
            Tên nhóm
            <input
              value={name}
              required
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <p className="x-post-meta">Chọn ít nhất hai người để tạo nhóm.</p>
          <CandidatePicker selected={selected} onChange={setSelected} />
          <button
            className="button button-primary"
            disabled={!name.trim() || selected.length < 2}
          >
            Tạo nhóm
          </button>
        </fieldset>
        {create.isError && <ErrorNotice message={errorMessage(create.error)} />}
        {discard.dialog}
      </form>
    </Modal>
  );
}

export function ManageChatGroup({
  group,
  userId,
  onClose,
  onLeave,
}: {
  group: Conversation & { conversation_id: number };
  userId?: number;
  onClose: () => void;
  onLeave: () => void;
}) {
  const id = group.conversation_id;
  const path = `/conversations/${id}`;
  const key = ["chat-members", id];
  const client = useQueryClient();
  const [name, setName] = useState(group.display_name || "");
  const [selected, setSelected] = useState<Candidate[]>([]);
  const [adding, setAdding] = useState(false);
  const [successor, setSuccessor] = useState("");
  const [confirming, setConfirming] = useState<GroupAction>();
  const discard = useDiscardConfirmation(name !== (group.display_name || "") || selected.length > 0, onClose);

  const roster = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.get<ApiEnvelope<Member[]>>(`${path}/members`, { signal }),
      ),
  });
  const members = roster.data || [];
  const myRole = members.find((item) => item.user_id === userId)?.role;
  const mayManage = myRole === "CHIEF" || myRole === "VILLAGE_ELDER";

  const change = useMutation({
    mutationFn: async (action: GroupAction) => {
      switch (action.type) {
        case "name":
          unwrap(
            await api.put<ApiEnvelope<unknown>>(path, { name: action.name }),
          );
          break;
        case "remove":
          unwrap(
            await api.delete<ApiEnvelope<unknown>>(
              `${path}/members/${action.id}`,
            ),
          );
          break;
        case "role":
          unwrap(
            await api.put<ApiEnvelope<unknown>>(
              `${path}/members/${action.id}/role`,
              { role: action.role },
            ),
          );
          break;
        case "leave":
          unwrap(
            await api.post<ApiEnvelope<unknown>>(
              `${path}/leave`,
              action.successor ? { new_chief_id: action.successor } : {},
            ),
          );
          break;
        case "add":
          return unwrap(
            await api.post<
              ApiEnvelope<{
                added_members?: Member[];
                failed_members?: { user_id?: number; reason?: string }[];
                invited_member_count?: number;
              }>
            >(`${path}/members`, { user_ids: action.ids }),
          );
      }
    },
    onSuccess: async (_data, action) => {
      setConfirming(undefined);
      if (action.type === "add") {
        setSelected([]);
        setAdding(false);
      }
      if (action.type === "leave") {
        client.removeQueries({ queryKey: ["chat-messages", id] });
        client.removeQueries({ queryKey: key });
        onLeave();
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: ["conversations"] }),
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: ["chat-candidates", id] }),
      ]);
    },
  });

  return (
    <Modal title="Quản lý nhóm" onClose={discard.close} pending={change.isPending}>
      {roster.isPending && <Loading label="Đang tải thành viên…" />}
      {roster.isError && (
        <QueryError error={roster.error} retry={() => void roster.refetch()} />
      )}
      <fieldset
        disabled={change.isPending || !!confirming}
        className="x-modal-stack"
        style={{ border: "none", padding: 0, margin: 0 }}
      >
        {mayManage && (
          <form
            className="x-modal-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim())
                change.mutate({ type: "name", name: name.trim() });
            }}
          >
            <label>
              Tên nhóm
              <input
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button
              className="button button-secondary"
              disabled={!name.trim() || name.trim() === group.display_name}
            >
              Lưu tên
            </button>
          </form>
        )}

        <ul className="x-modal-list">
          {members.map((member) => (
            <li className="x-modal-row" key={member.user_id}>
              <div className="x-modal-stack" style={{ gap: 6, flex: 1 }}>
                <strong>{member.full_name || `#${member.user_id}`}</strong>
                <span className="x-post-meta">{roleLabels[member.role]}</span>
                {member.user_id !== userId && myRole === "CHIEF" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 13, color: "var(--x-text-muted)" }}>
                      Vai trò của {member.full_name || member.user_id}
                    </span>
                    <SelectMenu
                      ariaLabel={`Vai trò của ${member.full_name || member.user_id}`}
                      value={member.role}
                      onChange={(val) => {
                        change.reset();
                        setConfirming({
                          type: "role",
                          id: member.user_id,
                          role: val as Role,
                        });
                      }}
                      options={Object.entries(roleLabels).map(([role, label]) => ({
                        value: role,
                        label,
                      }))}
                    />
                  </div>
                )}
              </div>
              {member.user_id !== userId &&
                (myRole === "CHIEF" ||
                  (myRole === "VILLAGE_ELDER" &&
                    member.role === "VILLAGER")) && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      change.reset();
                      setConfirming({ type: "remove", id: member.user_id });
                    }}
                  >
                    Xóa khỏi nhóm
                  </button>
                )}
            </li>
          ))}
        </ul>

        {mayManage && (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setAdding(!adding)}
          >
            {adding ? "Đóng danh sách mời" : "Mời thành viên"}
          </button>
        )}

        {mayManage && adding && (
          <>
            <CandidatePicker
              conversationId={id}
              selected={selected}
              onChange={setSelected}
            />
            <button
              type="button"
              className="button button-primary"
              disabled={!selected.length}
              onClick={() =>
                change.mutate({
                  type: "add",
                  ids: selected.map((item) => item.user_id),
                })
              }
            >
              Thêm hoặc gửi lời mời
            </button>
          </>
        )}

        {myRole === "CHIEF" && members.length > 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              Người thay thế khi bạn rời nhóm
            </span>
            <SelectMenu
              ariaLabel="Người thay thế khi bạn rời nhóm"
              value={successor}
              placeholder="Chọn tù trưởng mới"
              onChange={setSuccessor}
              options={[
                { value: "", label: "Chọn tù trưởng mới" },
                ...members
                  .filter((item) => item.user_id !== userId)
                  .map((item) => ({
                    value: String(item.user_id),
                    label: item.full_name || String(item.user_id),
                  })),
              ]}
            />
          </div>
        )}

        {myRole && (
          <button
            type="button"
            className="button button-danger"
            onClick={() => {
              change.reset();
              setConfirming({
                type: "leave",
                successor: Number(successor) || undefined,
              });
            }}
          >
            Rời nhóm
          </button>
        )}
      </fieldset>

      {confirming && (
        <ConfirmDialog
          title={
            confirming.type === "role"
              ? "Đổi vai trò thành viên?"
              : confirming.type === "remove"
                ? "Xóa thành viên khỏi nhóm?"
                : "Rời nhóm trò chuyện?"
          }
          description={
            confirming.type === "role"
              ? "Vai trò mới sẽ được áp dụng ngay trong nhóm."
              : confirming.type === "remove"
                ? "Thành viên này sẽ không còn truy cập được hội thoại nhóm."
                : "Bạn sẽ rời khỏi nhóm trò chuyện này."
          }
          confirmLabel={confirming.type === "role" ? "Đổi vai trò" : confirming.type === "remove" ? "Xóa khỏi nhóm" : "Rời nhóm"}
          tone={confirming.type === "role" ? "warning" : "danger"}
          pending={change.isPending}
          error={change.isError ? errorMessage(change.error) : undefined}
          onClose={() => setConfirming(undefined)}
          onConfirm={() => change.mutate(confirming)}
        />
      )}

      {discard.dialog}
      {change.isError && !confirming && (
        <ErrorNotice message={errorMessage(change.error)} />
      )}
      {change.data && (
        <div className="x-modal-stack">
          <p role="status" className="x-post-meta">
            Đã thêm {change.data.added_members?.length || 0} · Đã mời{" "}
            {change.data.invited_member_count || 0} · Không thêm được{" "}
            {change.data.failed_members?.length || 0}
          </p>
          {change.data.failed_members?.map((item, index) => (
            <p key={item.user_id ?? index} className="x-post-meta">
              #{item.user_id} · {item.reason || "Không thể thêm vào nhóm"}
            </p>
          ))}
        </div>
      )}
    </Modal>
  );
}
