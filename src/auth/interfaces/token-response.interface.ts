import type { UserResponse } from './user-response.interface.js';

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  user: UserResponse;
}
