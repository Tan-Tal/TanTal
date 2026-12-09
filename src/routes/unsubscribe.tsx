import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { unsubscribeNewsletterServer } from "@/server/platform.functions";

export const Route = createFileRoute("/unsubscribe")({
  head: () => ({
    meta: [{ title: "Unsubscribe | Tantal Club" }, { name: "robots", content: "noindex" }],
  }),
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const [status, setStatus] = useState<"checking" | "done" | "missing" | "error">("checking");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token || !z.string().uuid().safeParse(token).success) {
      setStatus("missing");
      return;
    }
    unsubscribeNewsletterServer({ data: { token } })
      .then((res) => setStatus(res.unsubscribed ? "done" : "missing"))
      .catch(() => setStatus("error"));
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      {status === "checking" && <p className="font-mono text-sm">Updating preferences…</p>}
      {status === "done" && (
        <>
          <h1 className="text-2xl font-bold">You&apos;ve been unsubscribed</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You will no longer receive promotional Tantal Club updates at this email address.
          </p>
        </>
      )}
      {status === "missing" && (
        <>
          <h1 className="text-2xl font-bold">Unsubscribe link invalid or already processed</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            If you still receive messages, contact us and we will remove your address manually.
          </p>
        </>
      )}
      {status === "error" && (
        <>
          <h1 className="text-2xl font-bold">Could not complete request</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Please try again or contact Tantal Club support.
          </p>
        </>
      )}
      <Button asChild variant="outline" className="mt-6">
        <Link to="/">Return Home</Link>
      </Button>
    </div>
  );
}
