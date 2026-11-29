import { LayoutDashboard, SearchX } from "lucide-react";
import { Card } from "../components/ui/Card.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { Button } from "../components/ui/Button.jsx";

export default function NotFound() {
  return (
    <Card className="animate-rise">
      <EmptyState
        icon={SearchX}
        title="This page doesn't exist"
        description="The link may be out of date. Use the navigation to find what you need."
        action={
          <Button to="/">
            <LayoutDashboard aria-hidden="true" />
            Back to overview
          </Button>
        }
      />
    </Card>
  );
}
