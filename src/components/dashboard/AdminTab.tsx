import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminAnalyticsPanel } from "@/components/dashboard/admin/AdminAnalyticsPanel";
import { AdminApplicationsPanel } from "@/components/dashboard/admin/AdminApplicationsPanel";
import { AdminEngagementPanel } from "@/components/dashboard/admin/AdminEngagementPanel";
import { AdminMembersPanel } from "@/components/dashboard/admin/AdminMembersPanel";
import { AdminOperationsPanel } from "@/components/dashboard/admin/AdminOperationsPanel";

export function AdminTab({
  actorId,
  isAdmin,
  isStaff,
}: {
  actorId: string;
  isAdmin: boolean;
  isStaff: boolean;
}) {
  return (
    <Tabs defaultValue={isStaff ? "analytics" : "applications"} className="space-y-6">
      <TabsList className="flex flex-wrap">
        {isStaff && <TabsTrigger value="analytics">Analytics &amp; Audit</TabsTrigger>}
        <TabsTrigger value="applications">Applications</TabsTrigger>
        <TabsTrigger value="members">Members &amp; Roles</TabsTrigger>
        <TabsTrigger value="operations">Operations CMS</TabsTrigger>
        {isStaff && <TabsTrigger value="engagement">Comms, Points &amp; Site CMS</TabsTrigger>}
      </TabsList>

      {isStaff && (
        <TabsContent value="analytics">
          <AdminAnalyticsPanel isStaff={isStaff} isAdmin={isAdmin} />
        </TabsContent>
      )}

      <TabsContent value="applications">
        <AdminApplicationsPanel actorId={actorId} />
      </TabsContent>

      <TabsContent value="members">
        <AdminMembersPanel actorId={actorId} isAdmin={isAdmin} isStaff={isStaff} />
      </TabsContent>

      <TabsContent value="operations">
        <AdminOperationsPanel actorId={actorId} />
      </TabsContent>

      {isStaff && (
        <TabsContent value="engagement">
          <AdminEngagementPanel actorId={actorId} isStaff={isStaff} />
        </TabsContent>
      )}
    </Tabs>
  );
}
