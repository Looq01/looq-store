import Container from "../components/Container";
import TrackForm from "../components/TrackForm";
import usePageTitle from "../hooks/usePageTitle";

export default function TrackOrder() {
  usePageTitle("Track your order");
  return (
    <Container className="py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <h1 className="text-[28px] font-extrabold tracking-[-0.02em] sm:text-[34px]">Track your order</h1>
        <p className="mb-6 mt-2 text-body text-ink-muted">Enter your order number and the email or phone number you used at checkout.</p>
        <TrackForm />
      </div>
    </Container>
  );
}
