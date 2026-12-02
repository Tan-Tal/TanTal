import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type LiveTable = "member_directory" | "projects" | "problems" | "events" | "posts" | "comments" | "notifications";

/** Fetches data in the browser and refetches when any listed table changes (Lovable Cloud realtime). */
export function useLiveQuery<T>(key: QueryKey, tables: LiveTable[], fetcher: () => Promise<T>) {
  const qc = useQueryClient();
  const keyStr = JSON.stringify(key);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase.channel(`live-${keyStr}-${Math.random().toString(36).slice(2)}`);
    for (const table of tables) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => qc.invalidateQueries({ queryKey: key }), 300);
      });
    }
    channel.subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, keyStr, tables.join(",")]);
  return useQuery({ queryKey: key, queryFn: fetcher });
}

export async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}
