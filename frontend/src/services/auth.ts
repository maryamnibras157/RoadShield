import { apiRequest } from "../lib/api-client";
import type {
  LoginPayload,
  MessageResponse,
  RegisterPayload,
  TokenResponse,
  UserProfile,
} from "../types/api";

export function loginRequest(payload: LoginPayload): Promise<TokenResponse> {
  return apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    authToken: null,
  });
}

export function registerRequest(payload: RegisterPayload): Promise<TokenResponse> {
  return apiRequest<TokenResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
    authToken: null,
  });
}

export function fetchCurrentUser(): Promise<UserProfile> {
  return apiRequest<UserProfile>("/auth/me");
}

export function forgotPasswordRequest(email: string): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
    authToken: null,
  });
}

export function logoutRequest(): Promise<MessageResponse> {
  return apiRequest<MessageResponse>("/auth/logout", {
    method: "POST",
  });
}
