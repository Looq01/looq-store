import { PageHeader } from "../../components/common";
import TelegramCard from "../../components/integrations/TelegramCard";
import Developer from "../../components/integrations/Developer";

export default function Integrations() {
  return (
    <>
      <PageHeader title="Integrations" description="Connect your store to the tools you already use." />
      <div className="flex max-w-3xl flex-col gap-8">
        <TelegramCard />
        <Developer />
      </div>
    </>
  );
}
