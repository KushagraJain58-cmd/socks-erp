import React, { useContext, useState } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { AppContext } from "../context/AppContextProvider";
import useAxiosInstance from "../lib/useAxiosInstance";
import logo from "../assets/images/logo/PS-Logo 3.png";

function LoginPage() {
  const axiosInstance = useAxiosInstance();
  const navigate = useNavigate();
  const { isLoggedIn, user, setIsLoggedIn, setThemes } = useContext(AppContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (isLoggedIn && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await axiosInstance.post("api/auth/login", {
        email,
        password
      });
      if (!response?.data?.data?.token || !response?.data?.data?.user) {
        throw new Error(response?.data?.message || "Unable to sign in");
      }

      const storedTheme = localStorage.getItem("themes");
      localStorage.clear();
      localStorage.setItem("client-token", response.data.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.data.user));
      localStorage.setItem("isLoggedIn", "true");

      if (storedTheme) {
        localStorage.setItem("themes", storedTheme);
      }

      setThemes(storedTheme || "lightMode");
      setIsLoggedIn(true);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message || requestError.message || "Login failed"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[color:var(--background)] px-4 py-8">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10rem] top-[-8rem] h-72 w-72 rounded-full bg-[color:var(--accent)]/30 blur-3xl" />
        <div className="absolute bottom-[-7rem] right-[-4rem] h-80 w-80 rounded-full bg-[#f59e0b]/15 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.2),transparent_60%)]" />
      </div>

      <div className="relative mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="hidden rounded-[40px] border border-white/10 bg-[color:var(--shell)] p-8 text-white shadow-2xl lg:block lg:p-12">
          <div className="max-w-xl">
            <span className="inline-flex rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-200">
              Socks ERP
            </span>
            <h1 className="mt-8 text-5xl font-semibold leading-tight text-white">
              Inventory workflow, simplified into one cleaner client shell.
            </h1>
            <p className="mt-6 text-lg leading-8 text-slate-300">
              The new flow keeps your current login and storage behavior, but
              reorganizes the experience into a tighter dashboard, assets, and items
              list journey.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {[
                ["Dashboard", "Track totals and operational snapshots"],
                ["Assets", "Manage users, roles, and office records"],
                ["Items List", "Browse the consolidated working data"]
              ].map(([title, text]) => (
                <div
                  key={title}
                  className="rounded-[28px] border border-white/10 bg-white/5 p-4"
                >
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-xl rounded-[32px] border border-white/10 bg-[color:var(--panel)] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="mb-8 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-[24px] bg-white p-3 shadow-lg">
              <img src={logo} alt="Socks ERP" className="max-h-full max-w-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.26em] text-[color:var(--text-soft)]">
                Welcome back
              </p>
              <h2 className="mt-1 text-3xl font-semibold text-[color:var(--text-strong)]">
                Sign in to continue
              </h2>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[color:var(--text-strong)]">
                Email address
              </span>
              <div className="flex items-center gap-3 rounded-[22px] border border-white/10 bg-white/5 px-4">
                <Mail className="h-4 w-4 text-[color:var(--text-soft)]" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@company.com"
                  className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[color:var(--text-strong)]">
                Password
              </span>
              <div className="flex items-center gap-3 rounded-[22px] border border-white/10 bg-white/5 px-4">
                <LockKeyhole className="h-4 w-4 text-[color:var(--text-soft)]" />
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full bg-transparent text-[color:var(--text-strong)] placeholder:text-[color:var(--text-soft)] focus:outline-none"
                  required
                />
              </div>
            </label>

            {error ? (
              <div className="rounded-[22px] border border-[color:var(--danger)]/30 bg-[color:var(--danger)]/10 px-4 py-3 text-sm text-[color:var(--danger)]">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-[22px] bg-[color:var(--accent)] px-6 text-sm font-semibold text-[color:var(--accent-contrast)] transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[color:var(--accent)]/30 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span>{isLoading ? "Signing in..." : "Sign In"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default LoginPage;
