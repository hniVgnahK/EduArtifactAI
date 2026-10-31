import type { JoinRoomResponse } from '../types';

const key = (code: string) => `eduartifact_participant_${code.toUpperCase()}`;

export function getParticipant(code: string): JoinRoomResponse | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key(code)) || 'null');
    return data?.participantId && data?.participantToken ? data : null;
  } catch { return null; }
}

export function saveParticipant(code: string, value: JoinRoomResponse) {
  sessionStorage.setItem(key(code), JSON.stringify(value));
}

export function clearParticipant(code: string) { sessionStorage.removeItem(key(code)); }
