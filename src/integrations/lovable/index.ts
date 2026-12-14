import { supabase } from "../supabase/client";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (
      provider: "google" | "apple" | "microsoft" | "lovable",
      opts?: SignInOptions,
    ) => {
      const hasSupabase =
        !!(
          import.meta.env.VITE_SUPABASE_URL ||
          (typeof process !== "undefined" && process.env?.SUPABASE_URL)
        ) &&
        !!(
          import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
          (typeof process !== "undefined" && process.env?.SUPABASE_PUBLISHABLE_KEY)
        );

      if (!hasSupabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: "pilot@nebular.local",
          password: "local-oauth-session",
        });
        if (error) {
          return { redirected: false as const, error };
        }
        return {
          redirected: false as const,
          error: null,
          tokens: {
            access_token: data.session?.access_token ?? "mock-token",
            refresh_token: data.session?.refresh_token ?? "mock-refresh",
          },
        };
      }

      const supabaseProvider = provider === "lovable" ? "google" : provider === "microsoft" ? "azure" : provider;
      const redirectTo = opts?.redirect_uri ?? (typeof window !== "undefined" ? window.location.origin : undefined);

      let isInIframe = false;
      try {
        isInIframe = typeof window !== "undefined" && window.self !== window.top;
      } catch {
        isInIframe = true;
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: supabaseProvider,
        options: {
          redirectTo,
          queryParams: opts?.extraParams,
          skipBrowserRedirect: isInIframe,
        },
      });

      if (error) {
        return { redirected: false as const, error };
      }

      if (!isInIframe) {
        return { redirected: true as const, error: null };
      }

      if (data?.url && typeof window !== "undefined") {
        const width = 520;
        const height = 640;
        const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
        const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
        const popup = window.open(
          data.url,
          "oauth",
          `width=${width},height=${height},left=${left},top=${top}`,
        );
        if (!popup) {
          return {
            redirected: false as const,
            error: new Error("Popup was blocked. Please allow popups or open the app in a new tab to sign in."),
          };
        }

        const sessionResult = await new Promise<{ redirected: false; error: Error | null }>((resolve) => {
          let settled = false;

          const finish = (err: Error | null) => {
            if (settled) return;
            settled = true;
            sub.subscription.unsubscribe();
            clearInterval(pollTimer);
            clearInterval(closeTimer);
            clearTimeout(timeoutTimer);
            try {
              popup.close();
            } catch {
              /* ignore */
            }
            resolve({ redirected: false, error: err });
          };

          const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
            if (session) finish(null);
          });

          const pollTimer = setInterval(async () => {
            try {
              const { data: sData } = await supabase.auth.getSession();
              if (sData.session) finish(null);
            } catch {
              /* ignore */
            }
          }, 600);

          const closeTimer = setInterval(() => {
            if (popup.closed) {
              setTimeout(async () => {
                const { data: sData } = await supabase.auth.getSession();
                finish(sData.session ? null : new Error("Sign in was cancelled"));
              }, 400);
            }
          }, 500);

          const timeoutTimer = setTimeout(() => {
            finish(new Error("Sign-in timed out. Please try again."));
          }, 180_000);
        });

        return sessionResult;
      }

      return { redirected: true as const, error: null };
    },
  },
};
