"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { readJson } from "@/lib/http";

/** Shape returned by every paginated collection endpoint. */
export interface ListResponse<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  truncated?: boolean;
}

export type ListSort = { key: string; dir: "asc" | "desc" } | null;

/** Debounces fast-changing input (search boxes) without extra renders. */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export interface UseListQueryOptions {
  /** Collection endpoint, e.g. `/api/donations/donors`. */
  url: string;
  pageSize?: number;
  initialFilters?: Record<string, string>;
  /**
   * Controlled filters. When provided, the caller owns filter state (useful for
   * pages with their own filter toolbar) and the hook just serialises it into
   * `filter_<key>=<value>` query parameters.
   */
  filters?: Record<string, string>;
  sort?: ListSort;
  enabled?: boolean;
  debounceMs?: number;
}

export interface UseListQueryResult<T, R extends ListResponse<T> = ListResponse<T>> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  /** Raw search input (bind to the search box). */
  searchInput: string;
  /** Debounced term actually sent to the API. */
  search: string;
  filters: Record<string, string>;
  setSearch: (value: string) => void;
  setFilter: (key: string, value: string) => void;
  setFilters: (next: Record<string, string>) => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  refresh: () => void;
  /** Fetches the whole filtered collection (used by Excel/PDF/CSV exports). */
  fetchAllRows: () => Promise<T[]>;
  /** Full response, including any endpoint-specific summary fields. */
  response: R | undefined;
}

/**
 * One hook for every ERP list view: server-side search, filters, sorting and
 * pagination, with the previous page kept on screen while the next loads.
 */
export function useListQuery<
  T = Record<string, unknown>,
  R extends ListResponse<T> = ListResponse<T>,
>(options: UseListQueryOptions): UseListQueryResult<T, R> {
  const {
    url,
    pageSize: initialPageSize = 25,
    initialFilters,
    filters: controlledFilters,
    sort = null,
    enabled = true,
    debounceMs = 300,
  } = options;

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, debounceMs);
  const [page, setPageState] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [internalFilters, setFiltersState] = useState<Record<string, string>>(
    initialFilters ?? {}
  );
  const filters = controlledFilters ?? internalFilters;

  const setSearch = useCallback((value: string) => {
    setSearchInput(value);
    setPageState(1);
  }, []);

  const setFilter = useCallback((key: string, value: string) => {
    setFiltersState((prev) => {
      const next = { ...prev };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    setPageState(1);
  }, []);

  const setFilters = useCallback((next: Record<string, string>) => {
    setFiltersState(next);
    setPageState(1);
  }, []);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.trunc(next)));
  }, []);

  const setPageSize = useCallback((next: number) => {
    setPageSizeState(Math.max(1, Math.trunc(next)));
    setPageState(1);
  }, []);

  const filtersKey = useMemo(
    () =>
      Object.entries(filters)
        .filter(([, value]) => Boolean(value))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join("&"),
    [filters]
  );

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (page > 1) params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    if (sort) {
      params.set("sort", sort.key);
      params.set("dir", sort.dir);
    }
    if (filtersKey) {
      const filterParams = new URLSearchParams(filtersKey);
      filterParams.forEach((value, key) => params.set(`filter_${key}`, value));
    }
    return params.toString();
  }, [search, page, pageSize, sort, filtersKey]);

  const [urlBase, urlQuery] = useMemo(() => {
    const [base, query] = url.split("?");
    return [base, query ?? ""];
  }, [url]);

  const requestUrl = useMemo(() => {
    const parts = [urlQuery, queryString].filter(Boolean).join("&");
    return parts ? `${urlBase}?${parts}` : urlBase;
  }, [urlBase, urlQuery, queryString]);

  const query = useQuery<R>({
    queryKey: ["list", urlBase, urlQuery, queryString],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const res = await fetch(requestUrl, { signal });
      const json = (await readJson<R & { error?: string }>(res)) ?? ({} as R);
      if (!res.ok) throw new Error(json.error || "Failed to load records");
      return json;
    },
  });

  const fetchAllRows = useCallback(async (): Promise<T[]> => {
    const params = new URLSearchParams(queryString);
    params.set("all", "1");
    const exportUrl = urlQuery
      ? `${urlBase}?${urlQuery}&${params.toString()}`
      : `${urlBase}?${params.toString()}`;
    const res = await fetch(exportUrl);
    const json = await readJson<ListResponse<T> & { error?: string }>(res);
    if (!res.ok) throw new Error(json.error || "Failed to load records");
    return json.rows ?? [];
  }, [urlBase, urlQuery, queryString]);

  const data = query.data;

  return {
    rows: data?.rows ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? page,
    pageSize: data?.pageSize ?? pageSize,
    totalPages: data?.totalPages ?? 1,
    hasMore: data?.hasMore ?? false,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error ? (query.error as Error).message : null,
    searchInput,
    search,
    filters,
    setSearch,
    setFilter,
    setFilters,
    setPage,
    setPageSize,
    refresh: () => {
      void query.refetch();
    },
    fetchAllRows,
    response: data,
  };
}
