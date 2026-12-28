import type { ReactNode } from "react";
import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { Loading } from "../../components/Feedback";
import { EmptyState, LoadMore, QueryError } from "../../components/SocialFeedback";

export function RewardResults({
  query,
  empty,
  children,
  loading,
  loadingLabel,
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
  loading?: ReactNode;
  loadingLabel?: string;
}) {
  if (query.isPending) return loading
    ? <div role="status" aria-label={loadingLabel}>{loading}</div>
    : <Loading label="Đang tải dữ liệu…" />;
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

