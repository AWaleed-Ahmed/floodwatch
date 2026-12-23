// Mirrors the Java model classes in api/src/main/java/com/floodwatch/model

export type DataStatus = 'LIVE' | 'CACHED' | 'SAMPLE' | 'UNAVAILABLE'
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type ShelterStatus = 'OPEN' | 'FULL' | 'CLOSED' | 'UNCONFIRMED'

export type IncidentStatus = 'OPEN' | 'ASSIGNED' | 'RESOLVED'
export type IncidentType = 'FLOODED_ROAD' | 'RESCUE_NEEDED' | 'SHELTER_FULL' | 'OTHER'
export type HelpNeed = 'RESCUE' | 'MEDICAL' | 'SUPPLIES' | 'SHELTER'

/** Steps the assigned team reports from the field. The incident itself stays ASSIGNED. */
export type ResponseProgress = 'ON_THE_WAY' | 'ARRIVED'

export interface HelpRequestSummary {
  id: string
  status: IncidentStatus
  people: number
  need: HelpNeed
  updatedAt: string
  /** What the assigned team last reported; null or missing when it has reported nothing. */
  progress?: ResponseProgress | null
}

export interface HelpRequestSubmission {
  latitude: number
  longitude: number
  people: number
  need: HelpNeed
  note: string
  phone: string
}

export interface IncidentReport {
  title: string
  type: IncidentType
  latitude: number
  longitude: number
  description: string
}

export interface Incident extends IncidentReport {
  helpRequest?: { people: number; need: HelpNeed; phone: string | null } | null
  id: string
  status: IncidentStatus
  assignedTeamId: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  version: number
  history: {
    from: IncidentStatus | null
    to: IncidentStatus
    teamId: string | null
    changedBy: string
    changedAt: string
    progress?: ResponseProgress | null
  }[]
}

export interface ResponseTeam {
  id: string
  name: string
  memberCount: number
}

export interface Supply {
  id: string
  item: string
  unit: string
  available: number
  allocated: number
  version: number
  updatedAt: string
}

export interface Allocation {
  id: string
  supplyId: string
  incidentId: string
  quantity: number
  status: 'RESERVED' | 'DELIVERED' | 'RELEASED'
  allocatedBy: string
  allocatedAt: string
  closedAt: string | null
}

export interface Volunteer {
  id: string
  name: string
  phone?: string
  skills: string[]
  teamId: string | null
  available: boolean
}

export interface Subscription {
  id: string
  userId: string
  areaId: string
  minLevel: RiskLevel
  createdAt: string
}

export interface FloodAlert {
  id: string
  areaId: string
  level: RiskLevel
  message: string
  reason: string
  createdAt: string
  demo: boolean
}

export interface AlertRule {
  areaId: string
  minLevel: RiskLevel
  enabled: boolean
}

export interface RiskAssessment {
  areaId: string
  date: string
  level: RiskLevel | null
  discharge: number | null
  baseline: number | null
  ratio: number | null
  rainMm: number | null
  reason: string
  dataStatus: DataStatus
  disclaimer: string
}

export interface Area {
  id: string
  name: string
  latitude: number
  longitude: number
  riverName: string
  city?: string | null
  experimental?: boolean | null
  highSusceptibilitySharePct?: number | null
  riverFlowVerified?: boolean | null
  riverFlowLatitude?: number | null
  riverFlowLongitude?: number | null
}

export interface ForecastPoint {
  time: string
  value: number | null
  probability: number | null
  temperatureC?: number | null
  weatherCode?: number | null
}

export interface ForecastSeries {
  areaId: string
  source: string
  unit: string
  fetchedAt: string
  status: DataStatus
  points: ForecastPoint[]
}

export interface Dashboard {
  area: Area
  rain: ForecastSeries
  discharge: ForecastSeries
  disclaimer: string
}

export interface Shelter {
  id: string
  areaId: string
  name: string
  latitude: number
  longitude: number
  status: ShelterStatus
  contact: string
  capacity: number
  sample: boolean
  /** When staff last changed the status (ISO time); null when nobody has set it. */
  statusUpdatedAt: string | null
}

export type ShelterFields = Omit<Shelter, 'id' | 'statusUpdatedAt'>

/** GET /api/support: where to send website help (set by SUPPORT_EMAIL on the server). */
export interface SupportContact {
  email: string
  subject: string
  mailto: string
}

/** GET /api/risk?areaId=: the risk level for one area and day (level is null when the data isn't good enough to judge). */
export interface RiskAssessment {
  areaId: string
  date: string
  level: RiskLevel | null
  discharge: number | null
  baseline: number | null
  ratio: number | null
  rainMm: number | null
  reason: string
  dataStatus: DataStatus
  disclaimer: string
}

/** Whether flood alerts are emailed to the caller's sign-up address. */
export interface EmailPreferences {
  enabled: boolean
  email: string
}

/** Staff account summary returned to administrators. */
export interface StaffAccount {
  id: string
  email: string
  username: string
  displayName: string
  role: 'RESPONDER' | 'COORDINATOR' | 'ADMIN'
  teamId: string | null
}
