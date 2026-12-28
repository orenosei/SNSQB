import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/teaching/ui/button";

export function RefreshButton({ fetching, refresh }: {
  fetching: boolean;
  refresh: () => Promise<unknown>;
}) {
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      // Keep one full rotation visible even for fast responses.
      await Promise.allSettled([
        refresh(),
        new Promise(resolve => window.setTimeout(resolve, 800)),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <Button type="button" className="moderation-refresh" aria-busy={refreshing}
      disabled={fetching || refreshing} onClick={handleRefresh}>
      <RefreshCw size={16} aria-hidden="true" /> Làm mới
    </Button>
  );
}
