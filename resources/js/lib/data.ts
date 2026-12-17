export type Provider = 'google_meet' | 'zoom' | 'teams' | 'webex' | 'google_calendar' | 'outlook'

/** `file` = PNG name inside public/images/providers/ */
export const providers: Record<string, { label: string; color: string; file: string }> = {
  google_meet: { label: 'Google Meet', color: '#16A34A', file: 'google-meet' },
  zoom: { label: 'Zoom', color: '#2563EB', file: 'zoom' },
  teams: { label: 'Microsoft Teams', color: '#6D28D9', file: 'teams' },
  webex: { label: 'Webex', color: '#0891B2', file: 'webex' },
  google_calendar: { label: 'Google Calendar', color: '#2563EB', file: 'google-calendar' },
  outlook: { label: 'Outlook', color: '#0369A1', file: 'outlook' },
}
