import type { ReactNode } from "react";

const signed = sessionStorage.getItem("signed") === "true";
const clerk = {
  session: signed ? { id: "test", status: "active", getToken: async () => "synthetic" } : null,
  addListener: () => () => {},
};
export const useClerk = () => clerk;
export const useSession = () => clerk;
export const useUser = () => ({
  isLoaded: true,
  isSignedIn: signed,
  user: { id: "test", emailAddresses: [{ verification: { status: "verified" } }] },
});
export const UserButton = () => null;
let targets: string[];
export function ClerkProvider(props: {
  children: ReactNode;
  signInForceRedirectUrl: string;
  signUpForceRedirectUrl: string;
}) {
  targets = [props.signInForceRedirectUrl, props.signUpForceRedirectUrl];
  return props.children;
}
function complete(index: number) {
  sessionStorage.setItem("signed", "true");
  location.assign(targets[index] ?? "/missing");
}
export const SignIn = () => (
  <button type="button" onClick={() => complete(0)}>
    Masuk sintetis
  </button>
);
export const SignUp = () => (
  <button type="button" onClick={() => complete(1)}>
    Daftar sintetis
  </button>
);
export const useReverification = () => undefined;
