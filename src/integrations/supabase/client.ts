import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

type MockUser = {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
};

type MockSession = {
  access_token: string;
  refresh_token: string;
  user: MockUser;
};

type AuthListener = (event: string, session: MockSession | null) => void;

const SESSION_KEY = "nebular_mock_supabase_session_v1";
const TABLE_PREFIX = "nebular_mock_supabase_table_v1_";
const memoryStore = new Map<string, string>();

function readStore(key: string): string | null {
  if (typeof window !== "undefined") {
    try {
      if (window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      /* fallback to memoryStore when storage is blocked in sandboxed iframes */
    }
  }
  return memoryStore.get(key) ?? null;
}

function writeStore(key: string, value: string | null): void {
  if (typeof window !== "undefined") {
    try {
      if (window.localStorage) {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      /* fallback to memoryStore when storage is blocked in sandboxed iframes */
    }
  }
  if (value === null) memoryStore.delete(key);
  else memoryStore.set(key, value);
}

function loadRows(table: string): Record<string, unknown>[] {
  try {
    const raw = readStore(`${TABLE_PREFIX}${table}`);
    return raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

function saveRows(table: string, rows: Record<string, unknown>[]): void {
  writeStore(`${TABLE_PREFIX}${table}`, JSON.stringify(rows));
}

function createMockSupabaseClient() {
  console.warn("[AI Studio] Supabase not configured — using local mock persistence");

  const listeners = new Set<AuthListener>();

  const getStoredSession = (): MockSession | null => {
    try {
      const raw = readStore(SESSION_KEY);
      return raw ? (JSON.parse(raw) as MockSession) : null;
    } catch {
      return null;
    }
  };

  const setStoredSession = (session: MockSession | null, event: string) => {
    writeStore(SESSION_KEY, session ? JSON.stringify(session) : null);
    for (const cb of listeners) {
      try {
        cb(event, session);
      } catch {
        /* ignore listener errors */
      }
    }
  };

  const makeUser = (email: string, metadata: Record<string, unknown> = {}): MockUser => ({
    id: `local-${email.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
    email,
    user_metadata: {
      username: email.split("@")[0] ?? "PILOT",
      ...metadata,
    },
  });

  const makeSession = (user: MockUser): MockSession => ({
    access_token: `mock-token-${user.id}`,
    refresh_token: `mock-refresh-${user.id}`,
    user,
  });

  const auth = {
    onAuthStateChange(callback: AuthListener) {
      listeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              listeners.delete(callback);
            },
          },
        },
      };
    },
    async getSession() {
      return { data: { session: getStoredSession() }, error: null };
    },
    async getUser() {
      const session = getStoredSession();
      return { data: { user: session?.user ?? null }, error: null };
    },
    async signUp(params: {
      email: string;
      password: string;
      options?: { data?: Record<string, unknown> };
    }) {
      const user = makeUser(params.email, params.options?.data ?? {});
      const session = makeSession(user);
      setStoredSession(session, "SIGNED_IN");
      return { data: { user, session }, error: null };
    },
    async signInWithPassword(params: { email: string; password: string }) {
      const existing = getStoredSession();
      const user =
        existing && existing.user.email === params.email
          ? existing.user
          : makeUser(params.email);
      const session = makeSession(user);
      setStoredSession(session, "SIGNED_IN");
      return { data: { user, session }, error: null };
    },
    async signInWithOAuth(params: { provider: string; options?: Record<string, unknown> }) {
      const user = makeUser("pilot@nebular.local", { provider: params.provider });
      const session = makeSession(user);
      setStoredSession(session, "SIGNED_IN");
      return { data: { provider: params.provider, url: "" }, error: null };
    },
    async signOut() {
      setStoredSession(null, "SIGNED_OUT");
      return { error: null };
    },
    async resetPasswordForEmail(_email: string, _opts?: Record<string, unknown>) {
      return { data: {}, error: null };
    },
    async updateUser(_attrs: Record<string, unknown>) {
      const session = getStoredSession();
      return { data: { user: session?.user ?? null }, error: null };
    },
    async setSession(_tokens: { access_token?: string; refresh_token?: string }) {
      const existing = getStoredSession();
      const session = existing ?? makeSession(makeUser("pilot@nebular.local"));
      setStoredSession(session, "SIGNED_IN");
      return { data: { session, user: session.user }, error: null };
    },
  };

  const from = (table: string) => {
    let op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
    let payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
    let conflictCol = "id";
    const filters: Array<{ col: string; val: unknown }> = [];
    let orderBy: { col: string; ascending: boolean } | null = null;
    let limitCount: number | null = null;
    let singleMode: "none" | "maybe" | "single" = "none";

    const execute = async () => {
      const rows = loadRows(table);
      const matches = (row: Record<string, unknown>) =>
        filters.every((f) => row[f.col] === f.val);

      if (op === "insert") {
        const items = Array.isArray(payload) ? payload : payload ? [payload] : [];
        const inserted = items.map((item) => ({
          id: item.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          ...item,
        }));
        saveRows(table, [...rows, ...inserted]);
        return { data: inserted, error: null };
      }

      if (op === "upsert") {
        const items = Array.isArray(payload) ? payload : payload ? [payload] : [];
        const nextRows = [...rows];
        for (const item of items) {
          const idx = nextRows.findIndex((r) => r[conflictCol] === item[conflictCol]);
          if (idx >= 0) {
            nextRows[idx] = { ...nextRows[idx], ...item };
          } else {
            nextRows.push({
              id: item.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              ...item,
            });
          }
        }
        saveRows(table, nextRows);
        return { data: items, error: null };
      }

      if (op === "update") {
        const patch = (Array.isArray(payload) ? payload[0] : payload) ?? {};
        const nextRows = rows.map((r) => (matches(r) ? { ...r, ...patch } : r));
        saveRows(table, nextRows);
        return { data: nextRows.filter(matches), error: null };
      }

      if (op === "delete") {
        const remaining = rows.filter((r) => !matches(r));
        saveRows(table, remaining);
        return { data: null, error: null };
      }

      let result = rows.filter(matches);
      if (orderBy) {
        const { col, ascending } = orderBy;
        result = [...result].sort((a, b) => {
          const av = a[col];
          const bv = b[col];
          if (typeof av === "number" && typeof bv === "number") {
            return ascending ? av - bv : bv - av;
          }
          return ascending
            ? String(av ?? "").localeCompare(String(bv ?? ""))
            : String(bv ?? "").localeCompare(String(av ?? ""));
        });
      }
      if (limitCount !== null) {
        result = result.slice(0, limitCount);
      }
      if (singleMode === "maybe" || singleMode === "single") {
        return { data: result[0] ?? null, error: null };
      }
      return { data: result, error: null };
    };

    const builder = {
      select(_cols?: string) {
        if (op === "select") op = "select";
        return builder;
      },
      insert(data: Record<string, unknown> | Record<string, unknown>[]) {
        op = "insert";
        payload = data;
        return builder;
      },
      upsert(
        data: Record<string, unknown> | Record<string, unknown>[],
        opts?: { onConflict?: string },
      ) {
        op = "upsert";
        payload = data;
        if (opts?.onConflict) conflictCol = opts.onConflict;
        return builder;
      },
      update(data: Record<string, unknown>) {
        op = "update";
        payload = data;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push({ col, val });
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orderBy = { col, ascending: opts?.ascending ?? true };
        return builder;
      },
      limit(n: number) {
        limitCount = n;
        return builder;
      },
      maybeSingle() {
        singleMode = "maybe";
        return execute();
      },
      single() {
        singleMode = "single";
        return execute();
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) {
        return execute().then(onfulfilled, onrejected);
      },
    };

    return builder;
  };

  return { auth, from } as unknown as ReturnType<typeof createClient<Database>>;
}

function createSupabaseClient() {
  const SUPABASE_URL =
    import.meta.env.VITE_SUPABASE_URL ||
    (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);
  const SUPABASE_PUBLISHABLE_KEY =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    (typeof process !== "undefined" ? process.env.SUPABASE_PUBLISHABLE_KEY : undefined);

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    return createMockSupabaseClient();
  }

  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: typeof window !== "undefined" ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
