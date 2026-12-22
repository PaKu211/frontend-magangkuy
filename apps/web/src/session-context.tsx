import { createContext, useContext } from "react";

export type AuthState = {
  enabled: boolean;
  loaded: boolean;
  signedIn: boolean;
  name?: string | undefined;
  error: string;
  token: () => Promise<string | null>;
  logout: () => Promise<void>;
  clearError: () => void;
};

export const disabledAuth: AuthState = {
  enabled: false,
  loaded: true,
  signedIn: false,
  error: "",
  token: async () => null,
  logout: async () => {},
  clearError: () => {},
};

export const AuthContext = createContext<AuthState>(disabledAuth);
export const useLocalAuth = () => useContext(AuthContext);

type SessionTarget = { magangkuySession?: () => Promise<string | null> };
export function bindSession(target: SessionTarget, token?: () => Promise<string | null>) {
  if (!token) {
    delete target.magangkuySession;
    return () => {};
  }
  target.magangkuySession = token;
  return () => {
    if (target.magangkuySession === token) delete target.magangkuySession;
  };
}
