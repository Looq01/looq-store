import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Heart, Package, SignOut } from "@phosphor-icons/react";
import { Badge, Button, EmptyState, Input, Skeleton, toast } from "@looq-store/shared/ui";
import { authBackend, getCaps } from "../../lib/backend";
import { useSWR } from "../../lib/swr";
import { formatDate } from "../../lib/format";
import { useStore } from "../../store/StoreProvider";
import { useAuth } from "../../auth/AuthProvider";
import PasswordField from "../../auth/PasswordField";
import usePageTitle from "../../hooks/usePageTitle";
import Container from "../../components/Container";
import ErrorState from "../../components/ErrorState";
import { FormError, FormNotice } from "./AuthShell";

const card = "rounded-card border border-border bg-surface p-5 sm:p-6";
const STATUS_LABEL = { pending: "Placed", paid: "Paid", processing: "Processing", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };

function Profile({ user }) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const nameErr = tried && name.trim().length < 2 ? "Enter your name" : "";
  const phoneErr = tried && phone.trim() && !/^\+?[0-9 ()-]{10,15}$/.test(phone.trim()) ? "Enter a valid phone number" : "";
  const dirty = name.trim() !== (user.name || "") || phone.trim() !== (user.phone || "");
  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (name.trim().length < 2 || phoneErr || busy) return;
    setBusy(true); setError("");
    try { await updateProfile({ name: name.trim(), phone: phone.trim() }); toast.success("Profile saved"); setTried(false); }
    catch (x) { setError(x.isNetwork ? x.message : x.message || "We couldn't save your changes."); }
    finally { setBusy(false); }
  };
  return (
    <section className={card} aria-labelledby="acc-profile">
      <h2 id="acc-profile" className="text-title">Profile</h2>
      <form onSubmit={save} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
        <Input label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={nameErr} />
        <Input label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={phoneErr} />
        <Input className="sm:col-span-2" label="Email" value={user.email} readOnly disabled hint={user.emailVerified ? "Verified" : "Not verified yet"} />
        <div className="space-y-3 sm:col-span-2"><FormError>{error}</FormError><Button type="submit" size="lg" loading={busy} disabled={!dirty} needsNetwork>Save changes</Button></div>
      </form>
    </section>
  );
}

function Password({ user, minLength }) {
  const caps = getCaps();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const nextErr = tried && next.length < minLength ? `Use at least ${minLength} characters` : "";
  const curErr = tried && !cur ? "Enter your current password" : "";

  if (user.provider === "google") return <section className={card}><h2 className="text-title">Password</h2><p className="mt-2 text-body text-ink-muted">You sign in with Google, so there's no password to manage here.</p></section>;

  if (!caps.passwordChange) {
    const send = async () => {
      setBusy(true); setError("");
      try { await authBackend.forgot(user.email); setDone(true); } catch (x) { setError(x.message); } finally { setBusy(false); }
    };
    return (
      <section className={card} aria-labelledby="acc-pw">
        <h2 id="acc-pw" className="text-title">Password</h2>
        <p className="mt-2 text-body text-ink-muted">We'll email a secure link to <b className="break-all text-ink">{user.email}</b> so you can choose a new password.</p>
        <div className="mt-4 space-y-3"><FormError>{error}</FormError>{done && <FormNotice tone="success">Check your inbox for the reset link.</FormNotice>}<Button variant="secondary" size="lg" loading={busy} onClick={send} needsNetwork>Email me a reset link</Button></div>
      </section>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    setTried(true);
    if (!cur || next.length < minLength || busy) return;
    setBusy(true); setError(""); setDone(false);
    try { await authBackend.changePassword({ currentPassword: cur, newPassword: next }); setDone(true); setCur(""); setNext(""); setTried(false); toast.success("Password changed. Other devices were logged out."); }
    catch (x) { setError(x.status === 401 || x.status === 403 ? "Your current password isn't correct." : x.status === 429 ? x.message : x.isNetwork ? x.message : x.message || "We couldn't change your password."); }
    finally { setBusy(false); }
  };
  return (
    <section className={card} aria-labelledby="acc-pw">
      <h2 id="acc-pw" className="text-title">Change password</h2>
      <form onSubmit={save} noValidate className="mt-4 space-y-4">
        <PasswordField label="Current password" value={cur} onChange={(e) => setCur(e.target.value)} error={curErr} />
        <PasswordField label="New password" autoComplete="new-password" meter minLength={minLength} value={next} onChange={(e) => setNext(e.target.value)} error={nextErr} />
        <FormError>{error}</FormError>
        {done && <FormNotice tone="success">Password updated.</FormNotice>}
        <Button type="submit" size="lg" loading={busy} needsNetwork>Update password</Button>
      </form>
    </section>
  );
}

function Orders() {
  const { money } = useStore();
  const navigate = useNavigate();
  const { data, error, loading, refetch } = useSWR("account:orders", () => authBackend.orders(), { ttl: 15000 });
  return (
    <section className={card} aria-labelledby="acc-orders" id="orders">
      <div className="flex items-center justify-between gap-3"><h2 id="acc-orders" className="text-title">My orders</h2></div>
      <div className="mt-4">
        {loading ? <div className="space-y-3" role="status" aria-label="Loading orders">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" rounded="rounded-tile" />)}</div>
          : error && !data ? <ErrorState error={error} onRetry={refetch} />
          : !data?.length ? <EmptyState icon={Package} title="No orders yet" description="Orders you place while logged in show up here." actionLabel="Start shopping" onAction={() => navigate("/shop")} />
          : (
            <ul className="divide-y divide-border">
              {data.map((o) => (
                <li key={o.id}>
                  <Link to={`/order/${encodeURIComponent(o.id)}`} className="flex items-center gap-3 rounded-tile py-3 hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:px-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-label font-semibold text-ink">Order #{o.number}</span>
                      <span className="block text-caption text-ink-muted">{formatDate(o.createdAt)} · {o.lines.reduce((t, l) => t + l.qty, 0)} {o.lines.reduce((t, l) => t + l.qty, 0) === 1 ? "item" : "items"}</span>
                    </span>
                    <Badge tone={o.status === "delivered" ? "light" : "dark"} className="!max-w-none">{STATUS_LABEL[o.status] || o.status}</Badge>
                    <span className="w-24 text-right text-label font-semibold tabular-nums">{money(o.total, o.currency)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  );
}

export default function Account() {
  usePageTitle("My account");
  const { user, loading, enabled, providers, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [busy, setBusy] = useState("");
  const minLength = providers?.passwordRules?.minLength || 8;

  useEffect(() => {
    if (!loading && user && window.location.hash === "#orders") document.getElementById("orders")?.scrollIntoView({ block: "start" });
  }, [loading, user]);

  if (loading) return <Container size="narrow" className="py-10"><div className="mx-auto max-w-2xl space-y-4" role="status" aria-label="Loading"><Skeleton className="h-9 w-48" rounded="rounded-pill" /><Skeleton className="h-56 w-full" rounded="rounded-card" /></div></Container>;
  if (!user) return enabled ? <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace /> : <Navigate to="/login" replace />;

  const out = async (everywhere) => {
    setBusy(everywhere ? "all" : "one");
    await logout({ everywhere });
    toast.success(everywhere ? "Logged out on all devices" : "Logged out");
    navigate("/", { replace: true });
  };

  return (
    <Container size="narrow" className="py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-caption text-ink-muted">Signed in as {user.email}</p>
            <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] sm:text-[34px] sm:leading-[42px]">Hi, {(user.name || "there").split(" ")[0]}</h1>
          </div>
          <Link to="/wishlist" className="inline-flex items-center gap-1.5 text-label font-semibold text-ink underline underline-offset-4 hover:text-accent"><Heart size={16} aria-hidden="true" /> Wishlist</Link>
        </header>
        <Profile key={user.id + (user.name || "")} user={user} />
        <Orders />
        <Password user={user} minLength={minLength} />
        <section className={card} aria-labelledby="acc-session">
          <h2 id="acc-session" className="text-title">Sign out</h2>
          <p className="mt-2 text-body text-ink-muted">Logging out everywhere ends your session on every phone and computer you've used.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="lg" icon={SignOut} loading={busy === "one"} disabled={!!busy} onClick={() => out(false)}>Log out</Button>
            <Button variant="secondary" size="lg" loading={busy === "all"} disabled={!!busy} onClick={() => out(true)}>Log out everywhere</Button>
          </div>
        </section>
      </div>
    </Container>
  );
}
