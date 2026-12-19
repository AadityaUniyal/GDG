import { NotFoundBody } from "@/components/not-found-body";

// notFound() from a site page (a missing event, profile or certificate) renders here, inside the
// site layout, which already provides the header, <main> and footer.
export default function SiteNotFound() {
  return <NotFoundBody />;
}
