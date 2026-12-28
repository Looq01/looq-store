import { useNavigate } from "react-router-dom";
import { Compass } from "@phosphor-icons/react";
import { EmptyState } from "@looq-store/shared/ui";
import Container from "../components/Container";
import usePageTitle from "../hooks/usePageTitle";

export default function NotFound() {
  const navigate = useNavigate();
  usePageTitle("Page not found");
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState as="h1" icon={Compass} title="Page not found" description="The page you're looking for doesn't exist or has moved." actionLabel="Back to home" onAction={() => navigate("/")} />
    </Container>
  );
}
