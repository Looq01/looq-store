import Container from "../../components/Container";

/** Centered card used by every auth page. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <Container size="narrow" className="py-8 sm:py-14">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-[28px] font-extrabold leading-9 tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-10">{title}</h1>
        {subtitle && <p className="mt-2 text-body text-ink-muted">{subtitle}</p>}
        <div className="mt-6 rounded-card border border-border bg-surface p-5 sm:p-6">{children}</div>
        {footer && <p className="mt-5 text-center text-body text-ink-muted">{footer}</p>}
      </div>
    </Container>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" className="rounded-tile bg-danger/10 px-3 py-2.5 text-body text-danger">{children}</p>;
}
export function FormNotice({ children, tone = "info" }) {
  if (!children) return null;
  return <p role="status" className={`rounded-tile px-3 py-2.5 text-body ${tone === "success" ? "bg-success/10 text-success" : "bg-tile text-ink"}`}>{children}</p>;
}
