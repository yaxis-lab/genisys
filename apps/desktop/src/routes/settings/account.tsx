import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/settings/account")({
  component: AccountPage,
});

function AccountPage() {
  return <div>Hello "/account"!</div>;
}
