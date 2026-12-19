import { supabase } from "@/integrations/supabase/client";

type UntypedQueryResult = PromiseLike<{
  data: unknown;
  error: { message: string; code?: string } | null;
}>;

export interface UntypedTableQuery {
  select: (columns?: string) => UntypedFilterBuilder;
  insert: (
    values: Record<string, unknown> | Array<Record<string, unknown>>,
  ) => UntypedFilterBuilder;
  upsert: (
    values: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: { onConflict?: string },
  ) => UntypedFilterBuilder;
  update: (values: Record<string, unknown>) => UntypedFilterBuilder;
  delete: () => UntypedFilterBuilder;
}

export interface UntypedFilterBuilder extends UntypedQueryResult {
  select: (columns?: string) => UntypedFilterBuilder;
  eq: (column: string, value: unknown) => UntypedFilterBuilder;
  neq: (column: string, value: unknown) => UntypedFilterBuilder;
  in: (column: string, values: unknown[]) => UntypedFilterBuilder;
  is: (column: string, value: null | boolean) => UntypedFilterBuilder;
  gte: (column: string, value: unknown) => UntypedFilterBuilder;
  lte: (column: string, value: unknown) => UntypedFilterBuilder;
  order: (column: string, options?: { ascending?: boolean }) => UntypedFilterBuilder;
  limit: (count: number) => UntypedFilterBuilder;
  maybeSingle: () => UntypedQueryResult;
  single: () => UntypedQueryResult;
}

type DynamicClient = {
  from: (table: string) => UntypedTableQuery;
  rpc: (fn: string, params?: Record<string, unknown>) => UntypedQueryResult;
};

/**
 * Typed bridge for tables, columns, and RPCs added in 0005/0006 without editing
 * auto-generated `src/integrations/supabase/types.ts`.
 */
export function dbFrom(table: string): UntypedTableQuery {
  return (supabase as unknown as DynamicClient).from(table);
}

export async function dbRpc<T>(fn: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as DynamicClient).rpc(fn, params);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function dbQuery<T>(op: UntypedQueryResult): Promise<T> {
  const { data, error } = await op;
  if (error) throw new Error(error.message);
  return data as T;
}
