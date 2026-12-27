import type { Dispatch, SetStateAction } from 'react';

export interface Img {
  imgId: string;
  imgUrl: string;
  imgAlt: string;
}

/** Metadata for a PDF uploaded to Cloudinary. */
export interface PdfMetadata {
  publicId: string;
  secureUrl: string;
  fileName: string;
  format: string;
  bytes: number;
  resourceType: 'image' | 'raw';
}

type YesNoUnknown = 'si' | 'no' | 'no_se';

export interface CompatibilityType {
  dogs: YesNoUnknown;
  cats: YesNoUnknown;
  kids: YesNoUnknown;
}
export interface Animal {
  id: string;
  name: string;
  gender: 'macho' | 'hembra';
  species: 'perro' | 'gato' | 'otros';
  images: Img[];
  bannerImage?: string | null;
  description: string;
  aproxBirthDate: number;
  lifeStage: 'cachorro' | 'joven' | 'adulto';
  size: 'pequeño' | 'mediano' | 'grande' | 'no_se_sabe';
  compatibility: CompatibilityType;
  isSterilized: YesNoUnknown;
  /**
   * Public mirror of `PrivateInfoType.totalCost`.
   * The private collection remains the source of truth; this field is kept in
   * sync so the public animal page can display the accumulated rescue cost.
   */
  totalCost?: number;
  isAvalible?: boolean; // Note: Typo is intentional to match existing code
  isAvailable?: boolean;
  isVisible: boolean;
  status: 'calle' | 'protectora' | 'transitorio' | 'adoptado' | 'hogar' | 'fallecido';
  waitingSince: number;
  isDeleted?: boolean;
  hardDeleted?: boolean;
  litterId?: string;
  litterName?: string;
  motherId?: string;
  fatherId?: string;
  /** Timestamp when the case was created from the admin app (used by the notification bell). */
  createdAt?: number;
  /** Member email that created the case from the admin app. */
  createdBy?: string;
}

interface ContactType {
  type: 'celular' | 'email' | 'other';
  value: string | number;
  /** Identifies whose contact this is (e.g. "familiar", "pareja", "vecino"). */
  label?: string;
}
interface Vaccination {
  date: number;
  vaccine: string;
}

export interface PrivateInfoType {
  id: string;
  name: string;
  caseManager?: string[];
  rescueReason?:
    | 'abandonment'
    | 'lost'
    | 'sterilization'
    | 'illness'
    | 'abuse'
    | 'other'
    | 'hit_by_vehicle';
  vaccinations?: Vaccination[];
  medicalConditions?: string;
  notes?: string[];
  contactName?: string;
  address?: string;
  contacts?: ContactType[];
  /**
   * Source of truth for the accumulated rescue cost.
   * Mirrored into `Animal.totalCost` for the public animal page when costs are
   * registered from the admin.
   */
  totalCost?: number;
  adoptionFormId?: string;
  adoptionFormName?: string;
  /** Timestamp for the next scheduled follow-up. Used by the seguimiento dashboard to highlight pending cases. */
  nextFollowUpDate?: number;

  // ─── Seguimiento denormalized fields (sentinel-based, never undefined) ───
  /** Duplicated from Animal.species. Sentinel: 'perro'. */
  species?: 'perro' | 'gato' | 'otros';
  /** Duplicated from Animal.images[0].imgUrl. Sentinel: ''. */
  mainImageUrl?: string;
  /** Duplicated from Animal.isSterilized. Sentinel: 'no'. */
  isSterilized?: YesNoUnknown;
  /** Whether this animal is currently adopted. Sentinel: false. */
  isAdopted?: boolean;
  /** Follow-up tracking status. Sentinel: 'active'. */
  followUpStatus?: 'active' | 'closed';
  /** Person responsible for follow-up tracking (sentinel: ''). Distinct from caseManager (rescuer). */
  followUpManager?: string[];
  /** Name given by the adopter, distinct from the original organization name. Sentinel: ''. */
  newName?: string;
  /** Timestamp of the adoption event. Sentinel: 0. */
  adoptionDate?: number;
  /** Timestamp of the last follow-up event. Sentinel: 0. */
  lastFollowUpDate?: number;
  /** Note from the last follow-up event. Sentinel: ''. */
  lastFollowUpNote?: string;
  /** Timestamp of the sterilization event. Sentinel: 0. */
  sterilizationDate?: number;
  /** Images uploaded during follow-up events (sterilizations, vaccinations, etc.). */
  eventImages?: Img[];
  /** Applicant profile (ficha) of the current adopter, when adoption came from a linked form. */
  currentAdopterApplicantId?: string;
  /** Last follow-up outcome recorded from the admin app. */
  lastFollowUpOutcome?: FollowUpOutcome;
  /** Operational case stage used by the admin "Casos" view. */
  caseStage?: CaseStage;
  /** Zone or neighborhood of the case. */
  zona?: string;
}

/** Operational case stages used by the admin quick case view. */
export type CaseStage =
  | 'rescatado'
  | 'veterinaria'
  | 'transito'
  | 'adopcion'
  | 'nodisp'
  | 'adoptado'
  | 'baja';

/** Outcomes that can be recorded for an adoption follow-up event. */
export type FollowUpOutcome = 'sinresp' | 'resp' | 'castr' | 'visita' | 'alerta' | 'otro';

export type beforeAfterType = Partial<Animal> & Partial<PrivateInfoType>;

export interface AnimalTransactionType extends Partial<Animal>, PrivateInfoType {
  transactionId?: string;
  transactionType?:
    | 'create'
    | 'update'
    | 'delete'
    | 'transit_change'
    | 'adoption'
    | 'return'
    | 'medical'
    | 'vaccination'
    | 'sterilization'
    | 'emergency'
    | 'supply'
    | 'followup'
    | 'transfer'
    | 'rename'
    | 'deceased'
    | 'note'
    | 'other';
  id: string;
  name: string;
  transactionNote?: string;
  date: number;
  modifiedBy: string;
  since: number;
  cost?: number;
  img?: Img;
  /** Image(s) uploaded specifically for this event. Supports legacy single image for backward compatibility. */
  eventImg?: Img | Img[];
  /** PDF documents uploaded specifically for this event. */
  eventPdfs?: PdfMetadata[];
  /** Applicant profile involved in adoption/return events, when known. */
  applicantId?: string;
  changes?: {
    before?: beforeAfterType;
    after?: beforeAfterType;
  };
  /** Marks transactions registered for animals without a profile (external cases). */
  isExternal?: boolean;
  /** Outcome classification recorded for adoption follow-up events. */
  followUpOutcome?: FollowUpOutcome;
}

/**
 * User role types defining access levels in the system.
 * - superadmin: Full system access, can manage all admins and users
 * - admin: Can manage rescatistas and all content
 * - rescatista: Can manage animals and adoptions
 * - user: Basic read-only access
 */
export type UserRole = 'superadmin' | 'admin' | 'rescatista' | 'user';

/**
 * User interface representing authenticated users in the system.
 */
export interface UserType {
  id: string;
  name: string;
  role: UserRole;
  /** Explicit permission to access finance modules (Contabilidad and Colaboraciones). */
  financeAccess?: boolean;
}

/**
 * Pending request created by a Google-authenticated user who is not yet authorized.
 */
export interface AccessRequestType {
  id: string;
  email: string;
  name: string;
  requestedAt: number;
  status: 'pending';
}

/** Notification preferences stored per user email. */
export interface NotificationPrefs {
  recordatorio: boolean;
  liberado: boolean;
  web: boolean;
  urg: boolean;
  caso: boolean;
  colab: boolean;
  chat: boolean;
  adop: boolean;
  lev: boolean;
  ev: boolean;
  seguimientos: boolean;
}

/** Push tokens, preferences and seen markers for one team member. */
export interface NotificationSettingsType {
  id: string;
  tokens: string[];
  prefs: NotificationPrefs;
  /** Last seen timestamp per notification category. */
  seen?: Record<string, number>;
  updatedAt: number;
}

/** Chat / notice shown in the team chat and notice bell. */
export interface AvisoType {
  id: string;
  txt: string;
  urg: boolean;
  tipo:
    | 'aviso'
    | 'urgentes'
    | 'urg'
    | 'chat'
    | 'adop'
    | 'lev'
    | 'ev'
    | 'liberado'
    | 'web'
    | 'seguimiento';
  animalId?: string;
  a: string;
  aName?: string;
  t: number;
  /** Reply target, if this message quotes another chat message. */
  re?: { id: string; n: string; txt: string };
  /** Emoji reactions keyed by emoji, valued by list of member emails. */
  reac?: Record<string, string[]>;
  /** System message category (levantar / evento). */
  kind?: 'lev' | 'ev' | 'caso' | 'adop' | '';
  /** Related document ID for system messages (levantar item or event). */
  ref?: string;
  /** Released slot document ID (when tipo is liberado). */
  turnoId?: string;
  /** Released slot date key YYYY-MM-DD (when tipo is liberado). */
  fecha?: string;
  /** Released slot time HH:mm (when tipo is liberado). */
  hora?: string;
}

export type TurnoEstado = 'reservado' | 'programado' | 'publicado' | 'nopub';

/** Publication slot reserved in the admin agenda. */
export interface TurnoType {
  id: string;
  /** Local date key in America/Montevideo, format YYYY-MM-DD. */
  fecha: string;
  /** Local time in America/Montevideo, format HH:mm. */
  hora: string;
  a: string;
  aName?: string;
  animalId?: string;
  txt?: string;
  urg?: boolean;
  estado: TurnoEstado;
  t: number;
  /** Timestamp when the slot was marked as published. */
  pt?: number;
  /** Timestamp when the slot was marked as not published. */
  nT?: number;
  /** User who marked the slot as not published. */
  nA?: string;
  /** Timestamp when the slot was marked as scheduled. */
  prT?: number;
  /** User who marked the slot as scheduled. */
  prA?: string;
}

export interface InsumoHistoryEntry {
  t: number;
  a: string;
  aName?: string;
  txt: string;
}

/** Supply item stored in the team inventory. */
export interface InsumoType {
  id: string;
  nombre: string;
  cat: string;
  lugar?: string;
  unidad: string;
  cant: number;
  prest?: number;
  min?: number;
  vence?: string;
  notas?: string;
  foto?: Img;
  hist: InsumoHistoryEntry[];
  u?: number;
  ua?: string;
}

export type ColabEstado = 'pendiente' | 'verificado' | 'noaparece';

export interface ColabDestination {
  id: string;
  nombre: string;
}

/** Donation receipt submitted for verification. */
export interface ColabType {
  id: string;
  monto?: number;
  fecha?: string;
  donante?: string;
  destino?: string;
  animalId?: string;
  nota?: string;
  fotos?: Img[];
  pdfs?: PdfMetadata[];
  estado: ColabEstado;
  a: string;
  aName?: string;
  t: number;
  vA?: string;
  vName?: string;
  vT?: number;
  vNota?: string;
  movId?: string;
}

/** Finance account with its initial balance. */
export interface FinanceAccountType {
  id: string;
  nombre: string;
  inicial: number;
  desde: string;
  moneda?: 'UYU' | 'USD';
  soloEgresos?: boolean;
  orden?: number;
  ejemplo?: boolean;
  a?: string;
  t?: number;
}

export type FinanceMovementKind = 'ingreso' | 'pago';

/** Finance income or expense movement. */
export interface FinanceMovementType {
  id: string;
  tipo: FinanceMovementKind;
  monto: number;
  fecha: string;
  concepto?: string;
  cat: string;
  cuentaId: string;
  prov?: string;
  animalId?: string;
  vet?: string;
  comprobante?: Img;
  pdfs?: PdfMetadata[];
  link?: string;
  a: string;
  aName?: string;
  t: number;
  colabId?: string;
  transactionId?: string;
}

/** Item that needs to be picked up (donation or transfer). */
export interface LevantarType {
  id: string;
  que: string;
  donde?: string;
  contacto?: string;
  tel?: string;
  llevar?: string;
  animalId?: string;
  fecha?: string;
  nota?: string;
  urg?: boolean;
  estado: 'pendiente' | 'hecho';
  toma?: string;
  tomaName?: string;
  hA?: string;
  hName?: string;
  hT?: number;
  a: string;
  aName?: string;
  t: number;
}

/** Adoption fair or community event. */
export interface JornadaType {
  id: string;
  titulo: string;
  fecha: string;
  desde?: string;
  hasta?: string;
  lugar?: string;
  notas?: string;
  flyer?: Img;
  a: string;
  aName?: string;
  t: number;
}

/** Person or animal attached to an event. */
export interface JornadaPartType {
  id: string;
  jor: string;
  tipo: 'persona' | 'animal';
  va?: 'si' | 'no';
  nota?: string;
  animalId?: string;
  nombre?: string;
  lleva?: string;
  llevaA?: string;
  llevaTel?: string;
  trae?: string;
  traeA?: string;
  traeTel?: string;
  a: string;
  aName?: string;
  t: number;
}

/** Fundraiser cup design. */
export interface TazaType {
  id: string;
  nombre: string;
  precio: number;
  ini: number;
  orden?: number;
}

/** Cup sale record. */
export interface TazaVentaType {
  id: string;
  dis: string;
  n: number;
  para?: string;
  pagado: boolean;
  donde?: string;
  dondeTxt?: string;
  dondeNom?: string;
  monto: number;
  nota?: string;
  a: string;
  aName?: string;
  t: number;
  pA?: string;
  pName?: string;
  pT?: number;
  entregada?: boolean;
  eA?: string;
  eName?: string;
  eT?: number;
}

/** Veterinary clinic account profile. */
export interface VetType {
  id: string;
  nombre: string;
  contacto?: string;
  situacion?: string;
  aviso?: string;
  consulta?: string;
  internacion?: string;
  urgencias?: string;
  cc?: string;
  formaPago?: string;
  procedimiento?: string;
  factura?: string;
  notas?: string;
  detalle?: boolean;
  orden?: number;
  a?: string;
  t?: number;
}

export type VetMovementKind = 'gasto' | 'pago' | 'entrega' | 'nc';

/** Veterinary current-account movement. */
export interface VetMovementType {
  id: string;
  vet: string;
  tipo: VetMovementKind;
  monto: number;
  fecha: string;
  animal?: string;
  resp?: string;
  detalle?: string;
  animalId?: string;
  liq?: string;
  doc?: string;
  nota?: string;
  origen?: string;
  movId?: string;
  desdeMov?: boolean;
  a?: string;
  aName?: string;
  t?: number;
}

/** Per-animal vaccine request state. Stored with the animal ID as document ID. */
export interface VaccineRecordType {
  id: string;
  animalId: string;
  estado: 'pedir' | 'pedida' | 'recibida' | 'no';
  fecha?: string;
  fRec?: string;
  a?: string;
  aName?: string;
  t?: number;
}

/** Manually tracked litter for vaccine requests. */
export interface VaccineLitterType {
  id: string;
  camada: string;
  fecha: string;
  cant: number;
  resp?: string;
  pedido?: string;
  retiro?: string;
  nota?: string;
  casos?: string[];
  a?: string;
  aName?: string;
  pA?: string;
  pAName?: string;
  t?: number;
}

/** Config doc at config/vetSettings. */
export interface VetSettingsType {
  protocolo?: string[];
}

/** Config doc at config/vaccineSettings. */
export interface VaccineSettingsType {
  mails?: string;
  desde_mail?: string;
  desde?: number;
  ultimo?: string;
}

/** Config doc stored at config/colab. */
export interface ColabConfigType {
  destinos: ColabDestination[];
}

/** Config doc stored at config/fin. */
export interface FinanceConfigType {
  drive?: string;
}

/**
 * Types of entities that can be audited in the system
 */
export type AuditLogType =
  | 'user'
  | 'banner'
  | 'contact'
  | 'animal'
  | 'config'
  | 'sponsor'
  | 'carousel'
  | 'form'
  | 'applicant'
  | 'finance'
  | 'colab'
  | 'access';

/**
 * Actions that can be performed on entities
 */
export type AuditAction = 'create' | 'update' | 'delete';

/**
 * System audit log entry
 * Used to track all changes made to entities in the system
 */
export interface SystemAuditLog {
  id: string;
  type: AuditLogType;
  action: AuditAction;
  entityId: string;
  entityName?: string;
  modifiedBy: string;
  modifiedByName?: string;
  date: number;
  changes?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

export interface WpContactType {
  id: string;
  name: string;
  phone: string;
  countryCode: string;
}

/**
 * Lean representation of a transaction stored in the public dashboard analytics document.
 * Contains only non-sensitive fields (no contact info, addresses, medical details).
 * Used for dashboard charts, stat cards, and "Últimos eventos" preview cards.
 * Click "Ver Detalles" loads the full AnimalTransactionType from animalTransactions (with auth).
 */
export interface LeanTransaction {
  transactionId: string;
  id: string;
  name: string;
  date: number;
  modifiedBy: string;
  transactionType?: AnimalTransactionType['transactionType'];
  status?: string;
  img?: Img;
  cost?: number;
  /** Marks transactions registered for animals without a profile (external cases). */
  isExternal?: boolean;
}

/**
 * Enriched adoption entry stored inside a monthly aggregate.
 *
 * `adoptedAnimalIds` remains the compact list used for counters and filters.
 * This entry keeps the fields needed to render adoption cards or a monthly grid
 * without extra Firestore reads.
 */
export interface MonthlyAdoption {
  animalId: string;
  transactionId?: string;
  name: string;
  img?: Img;
  /** Exact adoption timestamp when known; 0 for legacy entries without a matching transaction. */
  date: number;
  species?: Animal['species'];
  gender?: Animal['gender'];
  lifeStage?: Animal['lifeStage'];
  size?: Animal['size'];
  isExternal?: boolean;
}

/**
 * Monthly aggregated data for dashboard charts.
 * Pre-computed on each transaction write to avoid costly read-time queries.
 */
export interface MonthlyAggregate {
  transactionCount: number;
  adoptionCount: number;
  adoptedAnimalIds: string[];
  animalIdsWithTx: string[];
  byUser: Record<string, number>;
  /** Enriched adoption cards for this month. */
  adoptions?: MonthlyAdoption[];
}

/**
 * Dashboard analytics summary document stored in dashboardAnalytics/summary.
 * Public collection (allow read: if true) — contains only non-sensitive animal data.
 * Enables server-side caching via 'use cache' directive.
 */
export interface DashboardAnalyticsData {
  recentTransactions: LeanTransaction[];
  monthly: Record<string, MonthlyAggregate>;
  updatedAt: number;
}

/**
 * Daily aggregated transactions document stored in dailyTransactionAggregates/{dayKey}.
 * Keeps a full copy of each day's transactions so the timeline page can read one
 * document per day instead of one per transaction.
 */
export interface DailyTransactionAggregate {
  /** Day key in America/Montevideo timezone, format 'YYYY-MM-DD'. */
  dayKey: string;
  /** Full transaction copies keyed by transactionId (or doc id for legacy records). */
  transactions: Record<string, AnimalTransactionType>;
  updatedAt: number;
}

export interface CollectionsType {
  currentColection:
    | 'animals'
    | 'authorizedEmails'
    | 'contacts'
    | 'animalTransactions'
    | 'animalPrivateInfo'
    | 'banners'
    | 'sponsors'
    | 'carousels'
    | 'dashboardAnalytics'
    | 'config'
    | 'googleForms'
    | 'googleFormComments'
    | 'applicantProfiles'
    | 'applicantContactIndex'
    | 'seguimientoMatches'
    | 'accessRequests'
    | 'notificationSettings'
    | 'avisos'
    | 'turnos'
    | 'insumos'
    | 'colab'
    | 'financeAccounts'
    | 'financeMovements'
    | 'levantar'
    | 'jornadas'
    | 'jparts'
    | 'tazas'
    | 'tazaVentas'
    | 'vets'
    | 'vetMovements'
    | 'vaccineRecords'
    | 'vaccineLitters';
}

// ---------------------------------------------------------------------------
// Google Forms adoption CRM
// ---------------------------------------------------------------------------

export type GoogleFormStatus = 'pending' | 'reviewing' | 'approved' | 'rejected';

export interface GoogleFormPreferences {
  species: 'perro' | 'gato' | 'cualquiera';
  size: 'pequeño' | 'mediano' | 'grande' | 'cualquiera';
  hasKids: boolean;
  hasOtherDogs: boolean;
  hasOtherCats: boolean;
  hasYard: boolean;
}

export interface GoogleFormEvaluation {
  score: number;
  strengths: string[];
  concerns: string[];
  missingInformation: string[];
  summary: string;
  recommendation: 'high' | 'medium' | 'low';
  preferences: GoogleFormPreferences;
}

export interface GoogleFormEntry {
  id: string;
  // Personal info
  fullName?: string;
  phone?: string;
  address?: string;
  age?: string;
  // Housing
  housingType?: string;
  housingOwnership?: string;
  yardSecurity?: string;
  // Household
  householdMembers?: string;
  familyAgreement?: string;
  neighborIssues?: string;
  // Animal care
  otherPets?: string;
  hoursAlone?: string;
  sleepLocation?: string;
  petNeeds?: string;
  petDiet?: string;
  foodBrands?: string;
  neuteringOpinion?: string;
  chainingOpinion?: string;
  offLeashPlan?: string;
  annualVaccination?: string;
  identificationCommitment?: string;
  behaviorResponse?: string;
  // Preferences & motivation
  sizePreference?: string;
  selectionCriteria?: string;
  adoptionReason?: string;
  alternativePetInterest?: string;
  selectedPet?: string;
  contactSource?: string;
  // Experience
  petExperience?: string;
  growthTolerance?: string;
  lifespanKnowledge?: string;
  // Work & lifestyle
  workSchedule?: string;
  employmentStatus?: string;
  vacationPlan?: string;
  // Form version
  formVersion?: 'legacy' | 'v2';
  // Email fields (stored separately, excluded from AI evaluation)
  applicantEmail?: string;
  googleAccountEmail?: string;
  // Responsible-ownership-law response (v2)
  responsibleOwnershipAgreement?: string;
  // Metadata
  submittedAt?: string;
  createdAt: string;
  rawData?: Record<string, string>;
  evaluation: GoogleFormEvaluation | null;
  status?: GoogleFormStatus;
  // Approved animal reference (does NOT auto-execute adoption)
  approvedAnimalId?: string;
  approvedAnimalName?: string;
  // Applicant profile linkage (added by the identity resolution pipeline)
  applicantId?: string;
  identityResolution?: IdentityResolution;
  /**
   * When the applicant profile processing (ficha + contact index) ran for this
   * form. Set by the client-side pipeline when staff opens the form; `null`
   * or missing means it is still pending.
   */
  identityProcessedAt?: string | null;
  // Human decision details shown in the applicant history
  decisionReason?: string;
  decisionAt?: string;
  decisionBy?: string;
  // Lifecycle of the AI evaluation; distinguishes "not run yet" from "skipped"
  evaluationState?:
    | 'pending'
    | 'running'
    | 'completed'
    | 'failed'
    | 'skipped_blacklist'
    | 'skipped_error';
  /**
   * When the current AI evaluation run started. Used by the admin UI to
   * detect evaluations that were interrupted while `running`.
   */
  evaluationStartedAt?: string;
}

/**
 * Result of resolving which applicant profile a form belongs to.
 *
 * - `created`: a brand new profile was created for this submission.
 * - `matched`: exactly one existing profile was found via its contacts.
 * - `ambiguous`: different contacts pointed to different profiles; needs review.
 * - `unresolved`: no reliable contact was present to build identity on.
 * - `manually_linked`: an admin linked the form by hand.
 */
export type IdentityMatchStatus =
  | 'created'
  | 'matched'
  | 'ambiguous'
  | 'unresolved'
  | 'manually_linked';

export interface IdentityResolution {
  status: IdentityMatchStatus;
  matchedContactTypes: ('email' | 'phone')[];
  /** Profiles that were candidates when the outcome was ambiguous. */
  candidateApplicantIds?: string[];
  /**
   * Legacy: contacts that already belonged to another applicant profile when
   * the old pipeline ran. New processing does not populate it because only the
   * automatic Google email is used, and a shared anchor email leaves the form
   * unresolved.
   */
  sharedContacts?: SharedContact[];
  resolvedAt: string;
  resolvedBy: 'system' | string;
}

/** A contact from a submission that is also used by other applicant profiles. */
export interface SharedContact {
  type: 'email' | 'phone';
  /** Normalized contact value, e.g. `92194030` or `juan@pp.com`. */
  value: string;
  /** Every applicant profile that has this contact (at processing time). */
  applicantIds: string[];
}

// ---------------------------------------------------------------------------
// Applicant profiles (fichas de postulantes)
// ---------------------------------------------------------------------------

/** Activation state and audit trail of the applicant blacklist. */
export interface ApplicantBlacklist {
  active: boolean;
  reason: string | null;
  activatedAt: string | null;
  activatedBy: string | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

/** Why an applicant profile was flagged for identity review. */
export type ApplicantReviewReason = 'blacklist_merge' | 'manual';

/**
 * Canonical, stable record of a person applying to adopt ("ficha de postulante").
 * The document ID is a UUID generated server-side and never changes even when
 * the person's contacts change. Contacts are stored inline in the profile; the
 * automatic Google email is indexed automatically, while phone numbers are
 * indexed only after staff confirms them in `applicantContactIndex`.
 */
export interface ApplicantProfile {
  id: string;
  canonicalName: string;
  /** Lowercase, accent-free canonical name used for prefix search. */
  searchName?: string;
  nameAliases: string[];
  /** All known contacts, stored inline (small, bounded list per person). */
  contacts: ApplicantContact[];
  blacklist: ApplicantBlacklist;
  /** Number of linked googleForms (denormalized counter). */
  formsCount: number;
  /** Number of confirmed adoption transactions (denormalized counter). */
  adoptionCount: number;
  /** Number of return transactions (denormalized counter). */
  returnCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  /**
   * Identity lifecycle state of the profile.
   * - `active`: the profile is operational and usable.
   * - `needs_review`: there is insufficient info or an identity conflict.
   * - `merged`: the profile was merged into another (see `mergedInto`).
   */
  identityStatus: 'active' | 'needs_review' | 'merged';
  /** Why the profile is in `needs_review`. */
  identityReviewReason?: ApplicantReviewReason | null;
  /** When staff resolved the review and set the profile back to active. */
  identityReviewedAt?: string | null;
  identityReviewedBy?: string | null;
  /** Optional note left by the reviewer. */
  identityReviewNote?: string | null;
  /**
   * When a profile is merged into another, this points to the surviving
   * profile. The merged profile is kept (never deleted) so history is
   * recoverable and links do not break.
   */
  mergedInto?: string;
  createdAt: string;
  updatedAt: string;
  /** General inline notes (no subcollections per project decision). */
  notes?: ApplicantNote[];
}

/** A free-form note left by staff on an applicant profile. */
export interface ApplicantNote {
  text: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

/**
 * Human review state of a contact extracted from a form.
 *
 * - `pending`: the value is shown to staff but not indexed nor used to match.
 * - `confirmed`: staff reviewed it; it is indexed for coincidence detection.
 * - `discarded`: staff rejected it; it is kept for history only.
 *
 * Legacy records may not have this field; see `getApplicantContactStatus`.
 */
export type ApplicantContactStatus = 'pending' | 'confirmed' | 'discarded';

/** User-facing kind of an applicant contact (mirrors private info contacts). */
export type ApplicantContactKind = 'celular' | 'email' | 'other';

/** A contact stored inline in the applicant profile's `contacts` array. */
export interface ApplicantContact {
  /** Identity channel used for normalization and indexing. */
  type: 'email' | 'phone';
  /** User-facing kind shown in the UI. Missing on legacy records. */
  kind?: ApplicantContactKind;
  /** Optional user-facing label, e.g. "Pareja". */
  label?: string;
  /** Raw value as entered, for display purposes. */
  value: string;
  /**
   * Normalized value used for matching. Only set for confirmed, indexable
   * contacts; pending contacts and `other` contacts keep the raw value only.
   */
  normalizedValue?: string;
  /** Human review state (missing on legacy records). */
  confirmationStatus?: ApplicantContactStatus;
  /** Staff member who confirmed the contact (or `system` for the Google email). */
  confirmedBy?: string | null;
  confirmedAt?: string | null;
  /** Staff member who discarded the contact. */
  discardedBy?: string | null;
  discardedAt?: string | null;
  /** Source field(s) the value came from, e.g. ['applicantEmail']. */
  labels: string[];
  /** Forms where this contact was seen. */
  sourceFormIds: string[];
  firstSeenAt: string;
  lastSeenAt: string;
}

/**
 * Reverse index: normalized contact -> applicant profiles that use it.
 *
 * The document ID is `${type}:${normalizedValue}` (e.g. `email:juan@pp.com`,
 * `phone:92194030`), so authenticated staff can look up a contact from the
 * client without a server secret. Access is controlled by Firestore rules.
 *
 * The automatic Google email and phone numbers explicitly confirmed by staff
 * are written here.
 *
 * Several profiles can share a contact (family phone, recycled numbers); those
 * cases are appended to `applicantIds` and flagged with `conflict`, and the UI
 * warns about them instead of merging automatically.
 */
export interface ApplicantContactIndexEntry {
  id: string;
  type: 'email' | 'phone';
  applicantIds: string[];
  conflict: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
}

/**
 * A chat message stored inside a googleFormComments/{formId} document.
 */
export interface ChatMessage {
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  formId: string;
}

export interface BannerType {
  id: string;
  showTitle?: boolean;
  title?: string;
  showDescription?: boolean;
  description?: string;
  showButton?: boolean;
  buttonText?: string;
  buttonUrl?: string;
  image: Img;
}

/**
 * Link configuration shared by sponsors and section buttons.
 */
export interface SponsorLinkConfig {
  /** Link mode. Defaults to 'url'. */
  linkType?: 'url' | 'whatsapp';
  /** Uruguayan phone number without country code or leading zero. */
  whatsappNumber?: string;
}

/**
 * Link rendered as a button inside a sponsor card section.
 */
export interface SponsorButton extends SponsorLinkConfig {
  id: string;
  label: string;
  href: string;
  /** Visual style of the button. Defaults to 'primary'. */
  variant?: 'primary' | 'secondary';
}

/** Title block inside a sponsor card section. */
export interface SponsorTitleBlock {
  id: string;
  type: 'title';
  text: string;
}

/** Badge block rendered as a rounded pill. */
export interface SponsorBadgeBlock {
  id: string;
  type: 'badge';
  text: string;
  /** Background tone for the badge pill. Defaults to forest. */
  highlightTone?: SponsorHighlightTone;
}

/** Predefined background tones available for card content. */
export type SponsorHighlightTone = 'none' | 'cream' | 'amber' | 'caramel' | 'forest' | 'dark';

/** Paragraph block inside a sponsor card section. */
export interface SponsorDescriptionBlock {
  id: string;
  type: 'description';
  text: string;
  /** Background tone for this text block. */
  highlightTone?: SponsorHighlightTone;
  /** Legacy cream background flag. Defaults to cream when no tone is set. */
  highlight?: boolean;
}

/** Button block inside a sponsor card section. */
export interface SponsorButtonBlock extends SponsorButton {
  type: 'button';
}

/** Block that can be placed directly inside a section or inside a group. */
export type SponsorLeafBlock =
  | SponsorTitleBlock
  | SponsorBadgeBlock
  | SponsorDescriptionBlock
  | SponsorButtonBlock;

/** Group block that can wrap a set of leaf blocks with an optional cream background. */
export interface SponsorGroupBlock {
  id: string;
  type: 'group';
  /** Background tone around the group's blocks. */
  highlightTone?: SponsorHighlightTone;
  /** Legacy cream background flag. Defaults to cream when no tone is set. */
  highlight?: boolean;
  blocks: SponsorLeafBlock[];
}

/** Ordered content block inside a sponsor card section. */
export type SponsorBlock = SponsorLeafBlock | SponsorGroupBlock;

/**
 * Editable section rendered inside a sponsor collaborator card.
 * New sections use ordered blocks. Legacy fields are kept for backwards
 * compatibility and are migrated to blocks when editing.
 */
export interface SponsorSection {
  id: string;
  /** Ordered blocks that make up the section content. */
  blocks?: SponsorBlock[];
  /**
   * Legacy section title.
   * @deprecated Use a title block instead.
   */
  title?: string;
  /**
   * Legacy green pill text.
   * @deprecated Use a badge block instead.
   */
  badge?: string;
  /**
   * Legacy section description.
   * @deprecated Use a description block instead.
   */
  description?: string;
  /**
   * Background tone around the whole section.
   */
  highlightTone?: SponsorHighlightTone;
  /**
   * Legacy cream background flag. Defaults to cream when no tone is set.
   */
  highlight?: boolean;
  /**
   * Legacy button list.
   * @deprecated Use individual button blocks instead.
   */
  buttons?: SponsorButton[];
}

/**
 * Sponsor entity representing a partner organization displayed in logo
 * carousels and collaborator cards.
 */
export interface SponsorType extends SponsorLinkConfig {
  id: string;
  name: string;
  /** Sponsor link used by logo carousels. */
  href?: string;
  /**
   * Optional legacy description. New sponsors should use `sections` instead.
   * @deprecated Use `sections` instead.
   */
  description?: string;
  /**
   * Optional legacy main button label. New sponsors should use section buttons.
   * @deprecated Use section buttons instead.
   */
  linkLabel?: string;
  /**
   * Logo layout used on the collaborator card.
   * @deprecated Use `logoWidth` for new sponsors.
   */
  logoAspect?: 'auto' | 'square' | 'wide';
  /**
   * Logo width as a percentage of the card content width (20-100).
   * When set, it takes precedence over `logoAspect`.
   */
  logoWidth?: number;
  /**
   * Whether the collaborator card is shown on the donations page.
   * When undefined, legacy content detection is used.
   */
  showInDonations?: boolean;
  /** Card content sections, rendered in order below the sponsor name. */
  sections?: SponsorSection[];
  image: Img;
}

/** A sponsor logo carousel with its own sponsor list, direction and speed. */
export interface CarouselType {
  id: string;
  name: string;
  direction: 'normal' | 'reverse';
  speed: number;
  sponsorIds: string[];
  active: boolean;
}

/**
 * Singleton config stored at config/carouselsConfig.
 * Each key is a place identifier, value is the ordered array of carousel IDs for that place.
 * Add new keys in Firestore to extend to new pages — no code changes needed.
 * e.g. { main: ['id1', 'id2'], adoptions: ['id3'] }
 */
export type CarouselsConfigType = Record<string, string[]>;

// ---------------------------------------------------------------------------
// Event modal types (used by EventModal component)
// ---------------------------------------------------------------------------

/** Event types available for registration */
export type EventType =
  | 'medical'
  | 'vaccination'
  | 'sterilization'
  | 'emergency'
  | 'supply'
  | 'followup'
  | 'transfer'
  | 'rename'
  | 'deceased'
  | 'other';

/** Form data for event registration modal */
export interface EventFormData {
  eventType: EventType;
  note: string;
  cost: string;
  vaccineName?: string;
  vaccineDate?: string;
  /** Optional outcome classification shown for follow-up events. */
  followUpOutcome?: FollowUpOutcome | '';
}

/** Shared props for action modals that modify animal/private info */
export interface AnimalActionModalProps {
  animal: Animal;
  privateInfo: PrivateInfoType;
  setAnimal: Dispatch<SetStateAction<Animal | null>>;
  setPrivateInfo: Dispatch<SetStateAction<PrivateInfoType | null>>;
  setAllAnimalTransactions: Dispatch<SetStateAction<AnimalTransactionType[]>>;
}
