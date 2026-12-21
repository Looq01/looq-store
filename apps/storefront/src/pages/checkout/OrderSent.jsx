import { Link } from "react-router-dom";
import { CheckCircle } from "@phosphor-icons/react";
import { Button } from "@looq-store/shared/ui";
import Container from "../../components/Container";

/**
 * Confirmation screen for chat / own-payment orders.
 * `children` = extra blocks (copy hints, payment details); `actions` = extra buttons next to "View order summary".
 */
export default function OrderSent({ title = "Order sent", message, orderRef, hash, children, actions }) {
  return (
    <Container size="narrow" className="py-10 sm:py-16">
      <div className="mx-auto max-w-xl text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success/10 text-success" aria-hidden="true"><CheckCircle size={48} weight="fill" /></span>
        <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.02em] sm:text-[34px]">{title}</h1>
        {message && <p className="mx-auto mt-2 max-w-md whitespace-pre-line break-words text-body text-ink-muted" role="status">{message}</p>}
        {orderRef && <p className="mt-4 text-body text-ink-muted">Your order reference: <b className="select-all rounded-tile bg-tile px-2 py-1 font-mono text-ink">{orderRef}</b></p>}
      </div>
      {children && <div className="mx-auto mt-6 max-w-xl space-y-3 text-left">{children}</div>}
      <div className="mx-auto mt-8 flex max-w-xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
        {actions}
        {hash && <Link to={{ pathname: "/o", hash: `#${hash}` }}><Button variant="secondary" size="lg" fullWidth>View order summary</Button></Link>}
        <Link to="/shop"><Button size="lg" fullWidth>Continue shopping</Button></Link>
      </div>
    </Container>
  );
}
