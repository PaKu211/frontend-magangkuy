import type { PersonalBindings } from "./public-accounts";

export const domain = "mhs.magangkuy.xyz";
export function gmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^(?=.{1,64}@)[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/.test(email)
    ? email
    : null;
}
interface Message {
  to: string;
  setReject(reason: string): void;
  forward(destination: string): Promise<unknown>;
}
export default {
  async email(
    message: Message,
    env: { PERSONAL_DB: NonNullable<PersonalBindings["PERSONAL_DB"]> },
  ) {
    const [local, host, ...rest] = message.to.toLowerCase().split("@");
    const reject = () => message.setReject("Unknown recipient");
    if (!local || !/^mk-[a-f0-9]{16}$/.test(local) || host !== domain || rest.length)
      return reject();
    const db = env.PERSONAL_DB;
    const row = await db
      .prepare(
        "SELECT gmail FROM student_alias WHERE local=? AND confirmed IS NOT NULL AND active=1",
      )
      .bind(local)
      .first<{ gmail: string }>();
    const destination = gmail(row?.gmail);
    if (!destination) return reject();
    await message.forward(destination);
    // Failure to write telemetry must not cause duplicate delivery.
    await db
      .prepare("UPDATE student_alias SET last_forward=unixepoch() WHERE local=? AND gmail=?")
      .bind(local, destination)
      .run()
      .catch(() => undefined);
  },
};
