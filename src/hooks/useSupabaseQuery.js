import { useQuery } from "@tanstack/react-query";
import supabase from "../lib/supabase";

const OPERATORS = ["gte", "lte", "gt", "lt", "like", "ilike", "neq"];

export function useSupabaseQuery({
  table,
  queryKey,
  select = "*",
  filters = {},
  orderBy = { column: "created_at", asc: false },
  enabled = true,
}) {
  return useQuery({
    queryKey,
    enabled,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      let query = supabase.from(table).select(select);

      // Apply filters dynamically (supports dot-suffix operators like "status.neq")
      Object.entries(filters).forEach(([key, value]) => {
        if (value === undefined || value === null) return;

        const parts = key.split(".");
        const lastPart = parts[parts.length - 1];

        if (OPERATORS.includes(lastPart)) {
          const column = parts.slice(0, -1).join(".");
          query = query[lastPart](column, value);
        } else {
          query = query.eq(key, value);
        }
      });

      if (orderBy?.column) {
        query = query.order(orderBy.column, { ascending: orderBy.asc ?? true });
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}
