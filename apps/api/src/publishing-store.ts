import { Denied } from "@mk/contracts/partner";
import {
  announcementList,
  type Publication,
  publicationReceipt,
  publishingContext,
} from "@mk/contracts/publishing";
import postgres from "postgres";
import { connectDatabase, type DatabaseTarget } from "./database";
import type { Identity } from "./session";

export type PublishingTask =
  | { type: "announcements" }
  | { type: "context" }
  | { type: "publish"; campus: string; key: string; input: Publication };

export async function publishingStore(
  url: DatabaseTarget,
  identity: Identity | null,
  task: PublishingTask,
) {
  const { db, close } = connectDatabase(url);
  try {
    return await db.begin(async (tx) => {
      if (task.type === "announcements") {
        const items =
          await tx`select id,campus,title,body,"publishedAt" from mk.public_announcements order by "publishedAt" desc,id desc limit 50`;
        return announcementList.parse({ items });
      }
      if (!identity) throw new Denied("Forbidden");
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true),set_config('app.mfa',${String(identity.mfa === true)},true),set_config('app.role',${identity.role ?? ""},true)`;
      if (task.type === "context") {
        const [row] =
          await tx`select mk.publishing_context() as campuses,mk.editable_announcements() as announcements`;
        if (!Array.isArray(row?.campuses) || !row.campuses.length) throw new Denied("Forbidden");
        return publishingContext.parse({
          userId: user.id,
          role: identity.role ?? null,
          mfa: identity.mfa === true,
          campuses: row?.campuses,
          announcements: row?.announcements,
        });
      }
      if (task.input.kind === "correct" || task.input.kind === "withdraw") {
        const [receipt] =
          await tx`select * from mk.change_announcement(${task.campus}::uuid,${task.key}::uuid,${JSON.stringify(task.input)}::text::jsonb)`;
        return publicationReceipt.parse(receipt);
      }
      const [row] =
        await tx`select * from mk.publish_campus(${task.campus}::uuid,${task.key}::uuid,${JSON.stringify(task.input)}::text::jsonb)`;
      return publicationReceipt.parse(row);
    });
  } catch (error) {
    if (error instanceof postgres.PostgresError) {
      if (error.code === "42501") throw new Denied("Forbidden");
      if (error.code === "23505") throw new Denied("Conflict", 409);
      if (["23514", "22007", "22008", "22P02"].includes(error.code))
        throw new Denied("Invalid", 422);
    }
    throw error;
  } finally {
    await close();
  }
}
