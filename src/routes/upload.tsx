// Redirect /upload to home (home page now contains upload UI like the reference design).
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/upload")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
  component: () => null,
});
