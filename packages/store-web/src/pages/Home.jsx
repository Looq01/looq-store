import { useStore } from "../store/StoreProvider";
import usePageTitle from "../hooks/usePageTitle";
import Container from "../components/Container";
import HomeSections from "../home/HomeSections";

export default function Home() {
  const { source } = useStore();
  usePageTitle(null);
  return (
    <>
      {!source.catalogLive && (
        <Container className="pt-6">
          <div role="status" className="rounded-card border border-border bg-tile p-5 text-center">
            <p className="text-label font-semibold">Our catalogue is being set up</p>
            <p className="mt-1 text-body text-ink-muted">Products will show up here as soon as they're ready. Please check back shortly.</p>
          </div>
        </Container>
      )}
      <HomeSections />
    </>
  );
}
