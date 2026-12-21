import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Button, Input } from "@looq-store/shared/ui";
import { api } from "../lib/api";

/** Order lookup by number + the email/phone used at checkout. Errors are deliberately generic. */
export default function TrackForm({ className = "" }) {
  const navigate = useNavigate();
  const [number, setNumber] = useState("");
  const [contact, setContact] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!number.trim() || !contact.trim()) { setErr("Enter your order number and the email or phone number you used."); return; }
    setErr("");
    setBusy(true);
    try {
      const { order } = await api.lookupOrder(number.trim().replace(/^#/, ""), contact.trim());
      navigate(`/order/${encodeURIComponent(order.id)}`);
    } catch (e2) {
      setErr(e2.status === 404 ? "We couldn't find an order with those details. Please check and try again." : e2.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className={`space-y-4 ${className}`}>
      <Input label="Order number" placeholder="e.g. 1001" autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} />
      <Input label="Email or phone used at checkout" autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} />
      {err && <p role="alert" className="text-caption text-danger">{err}</p>}
      <Button type="submit" size="lg" fullWidth icon={MagnifyingGlass} loading={busy} needsNetwork>Track order</Button>
    </form>
  );
}
