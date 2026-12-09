import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ShieldAlert } from "lucide-react";
import { EmptyState, ErrorState, GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { useAuditLog, useClubAnalytics } from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";

export function AdminAnalyticsPanel({ isStaff, isAdmin }: { isStaff: boolean; isAdmin: boolean }) {
  const analytics = useClubAnalytics(isStaff);
  const auditLog = useAuditLog(isAdmin);

  if (!isStaff) {
    return (
      <EmptyState
        title="Club-wide analytics are restricted to Core & Admin roles"
        hint="Use Operations & Applications tabs to manage your domain."
      />
    );
  }

  return (
    <div className="space-y-8">
      {analytics.isLoading ? (
        <GridSkeleton count={3} />
      ) : analytics.isError ? (
        <ErrorState
          title="Analytics RPC unavailable"
          hint="Ensure migration 0006_tantal_platform.sql has been applied in Supabase."
          onRetry={() => analytics.refetch()}
        />
      ) : analytics.data ? (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Accounts", analytics.data.total_accounts],
              ["Active Members", analytics.data.active_members],
              ["Pending Apps", analytics.data.pending_applications],
              ["Active Projects", analytics.data.active_projects],
              ["Event Check-ins", analytics.data.total_attendance],
              ["Solved Problems", analytics.data.solved_problems],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-md border border-border bg-card p-4">
                <dt className="font-mono text-[11px] uppercase text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-primary">{val}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-md border border-border bg-card p-5">
              <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
                <Activity className="h-4 w-4" />
                Domain Members &amp; Projects
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.data.domain_breakdown}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181b",
                        border: "1px solid #3f3f46",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="members" name="Members" fill="#a3e635" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="projects" name="Projects" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-5">
              <p className="flex items-center gap-2 font-mono text-xs uppercase text-accent">
                <Activity className="h-4 w-4" />
                Recruitment Funnel
              </p>
              <div className="mt-4 h-64 w-full">
                {analytics.data.application_funnel.length === 0 ? (
                  <p className="pt-16 text-center text-sm text-muted-foreground">
                    No applications recorded yet.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.data.application_funnel}>
                      <XAxis dataKey="status" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#9ca3af" }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#18181b",
                          border: "1px solid #3f3f46",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Applications"
                        fill="#a3e635"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}

      {isAdmin && (
        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <ShieldAlert className="h-4 w-4" />
            <span>Recent Audit Log ({auditLog.data?.length ?? 0})</span>
          </div>
          {auditLog.isLoading ? (
            <GridSkeleton count={1} />
          ) : (auditLog.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto rounded-sm border border-border bg-background/50">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border font-mono uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Time (IST)</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {auditLog.data?.map((entry) => (
                    <tr key={entry.id}>
                      <td className="p-3 font-mono text-muted-foreground">
                        {formatKolkataDateTime(entry.created_at)}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {entry.action}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono">{entry.entity}</td>
                      <td className="p-3 font-mono text-muted-foreground">
                        {entry.actor_id.slice(0, 8)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
