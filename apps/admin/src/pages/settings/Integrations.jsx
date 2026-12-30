import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { Card, PageHeader } from "../../components/common";
import TelegramCard from "../../components/integrations/TelegramCard";
import Developer from "../../components/integrations/Developer";

export default function Integrations() {
  return (
    <>
      <PageHeader title="Integrations" description="Connect your store to the tools you already use." />
      <div className="flex max-w-3xl flex-col gap-8">
        <Card title="Get paid" description="Connect your own Razorpay, Stripe, UPI ID or payment link. The money goes to your account.">
          <Link to="/settings/orders#payments" className="inline-flex min-h-11 items-center gap-2 rounded-tile text-body font-semibold text-ink underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
            Set up payments, step by step <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
        <TelegramCard />
        <Developer />
      </div>
    </>
  );
}
