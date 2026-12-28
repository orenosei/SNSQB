import type { ReactNode } from "react";
import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";

export function RewardResults({
  query,
  empty,
  children,
}: {
  query: Pick<
    UseInfiniteQueryResult,
    | "isPending"
    | "isError"
    | "error"
    | "refetch"
    | "isFetchNextPageError"
    | "fetchNextPage"
    | "hasNextPage"
    | "isFetchingNextPage"
  >;
  empty: string;
  children: ReactNode;
}) {
  if (query.isPending) return <Loading label="Đang tải dữ liệu…" />;
  return (
    <>
      {children || (!query.isError && <EmptyState title={empty} />)}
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

