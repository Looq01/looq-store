import { Input, Textarea } from "@looq-store/shared/ui";
import { LIMITS, cleanLine, cleanPhone, cleanText, validPhone } from "../../lib/chatOrder";
import { useStore } from "../../store/StoreProvider";

export const emptyCustomer = () => ({ name: "", phone: "", address: "", note: "" });

/** Sanitised copy of the form values: what is allowed to leave the form (messages, links, API calls). */
export function cleanCustomer(v, collect) {
  const on = (k) => collect[k] !== "off";
  return {
    name: on("name") ? cleanLine(v.name, LIMITS.name) : "",
    phone: on("phone") ? cleanPhone(v.phone) : "",
    address: on("address") ? cleanText(v.address, LIMITS.address) : "",
    note: on("note") ? cleanText(v.note, LIMITS.note) : "",
  };
}

/** Errors by field for the collect rules (required / optional / off). */
export function validateCustomer(v, collect) {
  const e = {};
  const c = cleanCustomer(v, collect);
  if (collect.name === "required" && c.name.length < 2) e.name = "Enter your name";
  if (collect.phone !== "off" && (collect.phone === "required" || c.phone) && !validPhone(c.phone)) e.phone = "Enter a phone number with 8 to 15 digits";
  if (collect.address === "required" && c.address.length < 5) e.address = "Enter your delivery address";
  if (collect.note === "required" && !c.note) e.note = "Add a note";
  return e;
}

/** Fields shown per the store's `collect` rules. Pure controlled form; the parent owns state and validation timing. */
export default function CustomerForm({ values, onChange, collect, errors = {} }) {
  const { source } = useStore();
  const set = (k) => (e) => onChange({ ...values, [k]: e.target.value });
  const lab = (text, k) => (collect[k] === "optional" ? `${text} (optional)` : text);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {collect.name !== "off" && <Input label={lab("Your name", "name")} autoComplete="name" maxLength={LIMITS.name} value={values.name} onChange={set("name")} error={errors.name} className="sm:col-span-1" />}
      {collect.phone !== "off" && <Input label={lab("Phone number", "phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder={source.currency === "INR" ? "+91 98765 43210" : "+1 555 012 3456"} maxLength={LIMITS.phone} hint="So the store can reach you" value={values.phone} onChange={set("phone")} error={errors.phone} className="sm:col-span-1" />}
      {collect.address !== "off" && <div className="sm:col-span-2"><Textarea label={lab("Delivery address", "address")} rows={3} maxLength={LIMITS.address} autoComplete="street-address" value={values.address} onChange={set("address")} error={errors.address} /></div>}
      {collect.note !== "off" && <div className="sm:col-span-2"><Textarea label={lab("Note for the store", "note")} rows={2} maxLength={LIMITS.note} value={values.note} onChange={set("note")} error={errors.note} /></div>}
    </div>
  );
}
