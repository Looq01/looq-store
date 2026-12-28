/** Address validation shared by the checkout form (client) and the API (server). Returns field -> message. */
import type { Address } from "./types";

export type AddressErrors = Partial<Record<keyof Address, string>>;

export function validateAddress(a: Partial<Address>): AddressErrors {
  const e: AddressErrors = {};
  const s = (v?: string) => (v ?? "").trim();
  if (s(a.fullName).length < 2) e.fullName = "Enter your full name";
  // India (the default): 10-digit mobile starting 6-9, optionally written with +91 / 91 / 0 and spaces. Elsewhere: any 10-15 digit number.
  const india = !s(a.country) || /^(in|india)$/i.test(s(a.country));
  const phoneOk = (() => {
    const p = s(a.phone);
    if (!/^\+?[0-9 ()-]{10,15}$/.test(p)) return false;
    if (!india) return true;
    const d = p.replace(/\D/g, "");
    const local = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
    return /^[6-9][0-9]{9}$/.test(local);
  })();
  if (!phoneOk) e.phone = india ? "Enter a valid 10-digit mobile number" : "Enter a valid phone number";
  if (s(a.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s(a.email))) e.email = "Enter a valid email";
  if (s(a.line1).length < 5) e.line1 = "Enter your street address";
  if (s(a.city).length < 2) e.city = "Enter your city";
  if (s(a.state).length < 2) e.state = "Enter your state";
  if (india ? !/^[1-9][0-9]{5}$/.test(s(a.pincode)) : !/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(s(a.pincode))) e.pincode = india ? "Enter a valid 6-digit PIN code" : "Enter a valid postal code";
  return e;
}
