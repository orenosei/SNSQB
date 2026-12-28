import {
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import { api, type ApiEnvelope, unwrap } from "../../lib/api";
import { nextCursor, validId, type CursorPage } from "../../lib/cursor";
import type {
  AuthorDto,
  ProfileResponse,
  RelationshipStatsResponseDto,
  FriendListResponseDto,
  FriendRequestReceivedListResponseDto,
  FriendRequestSentListResponseDto,
  FollowingListResponseDto,
  FollowerListResponseDto,
  BlockedListResponseDto,
  FriendshipResponseDto,
  FollowResponseDto,
  UnfollowResponseDto,
  BlockResponseDto,
  UnblockResponseDto,
} from "../social/types";

export const usePublicProfile = (id?: number) =>
  useQuery({
    queryKey: ["people", "profile", id],
    enabled: validId(id),
    queryFn: async ({ signal }) =>
      unwrap(
        await api.get<ApiEnvelope<ProfileResponse>>(`/users/${id}`, { signal }),
      ),
  });
export const useRelationship = (id?: number) =>
  useQuery({
    queryKey: ["people", "relationship", id],
    enabled: validId(id),
    queryFn: async ({ signal }) =>
      unwrap(
        await api.get<ApiEnvelope<RelationshipStatsResponseDto>>(
          `/users/${id}/relationship-stats`,
          { signal },
        ),
      ),
  });

export type PeopleKind =
  | "friends"
  | "received"
  | "sent"
  | "following"
  | "followers"
  | "blocked";
export interface PersonEntry {
  person: AuthorDto;
  status?: FriendshipResponseDto["status"];
  subtitle?: string;
  createdAt?: string;
  mutualFriends?: number;
  followingBack?: boolean;
}
const paths: Record<PeopleKind, string> = {
  friends: "/friendships",
  received: "/friendships/requests/received",
  sent: "/friendships/requests/sent",
  following: "/follows/following",
  followers: "/follows/followers",
  blocked: "/blocks",
};

type PeoplePage = CursorPage<PersonEntry> & { next_cursor?: string | null; pendingCount?: number };

async function getPeople(
  kind: PeopleKind,
  cursor: string | number | undefined,
  signal: AbortSignal,
): Promise<PeoplePage> {
  const config = { params: { ...(typeof cursor === "string" ? { cursor } : { after: cursor }), limit: 20 }, signal };
  // Normalize only at the UI boundary; DTO fields and request params remain Swagger's.
  if (kind === "received") {
    const data = unwrap(
      await api.get<ApiEnvelope<FriendRequestReceivedListResponseDto>>(
        paths[kind],
        config,
      ),
    );
    return {
      pagination: data.pagination,
      next_cursor: data.next_cursor,
      pendingCount: data.total_pending,
      items: data.items?.map((item) => ({
        person: item.requester || {},
        status: item.status,
        createdAt: item.created_at,
        mutualFriends: item.mutual_friends_count,
      })),
    };
  }
  if (kind === "sent") {
    const data = unwrap(
      await api.get<ApiEnvelope<FriendRequestSentListResponseDto>>(
        paths[kind],
        config,
      ),
    );
    return {
      pagination: data.pagination,
      next_cursor: data.next_cursor,
      items: data.items?.map((item) => ({
        person: item.receiver || {},
        status: item.status,
        createdAt: item.created_at,
        mutualFriends: item.mutual_friends_count,
      })),
    };
  }
  if (kind === "following") {
    const data = unwrap(
      await api.get<ApiEnvelope<FollowingListResponseDto>>(paths[kind], config),
    );
    return {
      pagination: data.pagination,
      next_cursor: data.next_cursor,
      items: data.items?.map((item) => ({
        person: item,
        subtitle: item.school_faculty,
      })),
    };
  }
  if (kind === "followers") {
    const data = unwrap(
      await api.get<ApiEnvelope<FollowerListResponseDto>>(paths[kind], config),
    );
    return {
      pagination: data.pagination,
      next_cursor: data.next_cursor,
      items: data.items?.map((item) => ({
        person: item,
        subtitle: item.school_faculty,
        followingBack: item.following_back,
      })),
    };
  }
  const data = unwrap(
    await api.get<ApiEnvelope<FriendListResponseDto | BlockedListResponseDto>>(
      paths[kind],
      config,
    ),
  );
  return {
    pagination: data.pagination,
    next_cursor: data.next_cursor,
    items: data.items?.map((person) => ({ person, mutualFriends: "mutual_friends_count" in person ? person.mutual_friends_count : undefined })),
  };
}

export const usePeople = (kind: PeopleKind, enabled = true) =>
  useInfiniteQuery({
    queryKey: ["people", "list", kind],
    initialPageParam: undefined as string | number | undefined,
    enabled,
    queryFn: ({ pageParam, signal }) => getPeople(kind, pageParam, signal),
    getNextPageParam: (last, _pages, cursor, used) => {
      const next = last.next_cursor === undefined
        ? nextCursor(last, typeof cursor === "number" ? cursor : undefined)
        : last.next_cursor || undefined;
      return used.includes(next) ? undefined : next;
    },
  });
export const sendFriendRequest = async (id: number) =>
  unwrap(
    await api.post<ApiEnvelope<FriendshipResponseDto>>("/friendships/request", {
      addressee_id: id,
    }),
  );
export const acceptFriendRequest = async (id: number) =>
  unwrap(
    await api.post<ApiEnvelope<FriendshipResponseDto>>("/friendships/accept", {
      requester_id: id,
    }),
  );
export const withdrawFriendRequest = async (id: number) =>
  unwrap(await api.delete<ApiEnvelope<unknown>>(`/friendships/requests/sent/${id}`));
export const declineFriendRequest = async (id: number) =>
  unwrap(
    await api.post<ApiEnvelope<null>>("/friendships/decline", {
      requester_id: id,
    }),
  );
export const unfriend = async (id: number) =>
  unwrap(await api.delete<ApiEnvelope<unknown>>(`/friendships/${id}`));
export const follow = async (id: number) =>
  unwrap(await api.post<ApiEnvelope<FollowResponseDto>>(`/follows/${id}`));
export const unfollow = async (id: number) =>
  unwrap(await api.delete<ApiEnvelope<UnfollowResponseDto>>(`/follows/${id}`));
export const block = async (id: number) =>
  unwrap(await api.post<ApiEnvelope<BlockResponseDto>>(`/blocks/${id}`));
export const unblock = async (id: number) =>
  unwrap(await api.delete<ApiEnvelope<UnblockResponseDto>>(`/blocks/${id}`));

export async function refreshPeople(client: QueryClient, privacy = false) {
  if (privacy) {
    // Drop inactive threads before the next visit without marking existing messages read.
    client.removeQueries({ queryKey: ["chat-messages"], type: "inactive" });
    await Promise.all([
      ["comments"], ["video-posts"], ["conversations"], ["hidden-conversations"],
      ["chat-messages"], ["chat-presence"], ["people", "profile"],
    ].map((queryKey) => client.resetQueries({ queryKey })));
  }
  // Blocking can revoke visibility immediately; clear stale social content before refetch.
  await Promise.all([
    privacy
      ? client.resetQueries({ queryKey: ["posts"] })
      : client.invalidateQueries({ queryKey: ["posts"] }),
    privacy
      ? client.resetQueries({ queryKey: ["feed"] })
      : client.invalidateQueries({ queryKey: ["feed"] }),
    privacy
      ? client.resetQueries({ queryKey: ["search"] })
      : client.invalidateQueries({ queryKey: ["search"] }),
    client.invalidateQueries({ queryKey: ["people"] }),
    client.invalidateQueries({ queryKey: ["profile", "me"] }),
  ]);
}
