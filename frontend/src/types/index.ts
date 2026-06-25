// ─── Enums ─────────────────────────────────────────────────
export type UserRole = 'admin' | 'tutor' | 'advisor' | 'student';
export type RiskCategory = 'Low' | 'Medium' | 'High' | 'Critical';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type InterventionStatus = 'scheduled' | 'completed' | 'cancelled';

// ─── Auth ───────────────────────────────────────────────────
export interface User {
  id: number;
  email: string;
  name: string;
  full_name?: string;
  role: UserRole;
  is_active: boolean;
  last_login?: string;
  created_at: string;
  student_profile_id?: number;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
  user: User;
}

// ─── Course ─────────────────────────────────────────────────
export interface Course {
  id: number;
  code_module: string;
  code_presentation: string;
  module_presentation_length?: number;
}

// ─── Student ────────────────────────────────────────────────
export interface Student {
  id: number;
  student_id: number;
  name?: string;
  gender?: string;
  region?: string;
  age_band?: string;
  imd_band?: string;
  highest_education?: string;
  studied_credits?: number;
  num_of_prev_attempts: number;
  disability?: string;
  final_result?: string;
  engagement_score: number;
  current_status: string;
  course?: Course;
  latest_risk_score?: number;
  latest_risk_category?: RiskCategory;
  predicted_at?: string;
}

export interface StudentDetail extends Student {
  weekly_activity: WeeklyActivity[];
  recent_assessments: AssessmentRecord[];
  interventions: InterventionRecord[];
  top_factors: ShapFactor[];
  shap_values: Record<string, number>;
  features: Record<string, number>;
  peer_group?: PeerGroupSummary;
}

export interface WeeklyActivity {
  week: number;
  total_clicks: number;
  login_count: number;
  active_days: number;
}

export interface AssessmentRecord {
  id: number;
  assessment_id: number;
  type?: string;
  score?: number;
  date_submitted?: number;
  weight: number;
}

export interface InterventionRecord {
  id: number;
  type: string;
  status: InterventionStatus;
  notes?: string;
  advisor?: string;
  risk_before?: number;
  risk_after?: number;
  scheduled_at?: string;
  created_at?: string;
}

export interface ShapFactor {
  feature: string;
  display_name: string;
  value: number;
  shap_value: number;
  impact: 'increases_risk' | 'decreases_risk';
}

export interface PeerGroupSummary {
  id: number;
  name: string;
  avg_risk_score: number;
  member_count: number;
}

// ─── Dashboard ──────────────────────────────────────────────
export interface DashboardStats {
  total_students: number;
  active_students: number;
  at_risk_students: number;
  critical_risk_students: number;
  retention_rate: number;
  avg_engagement_score: number;
  total_courses: number;
  total_assessments: number;
  total_alerts: number;
  total_interventions: number;
  model_accuracy?: number;
  last_training?: string;
}

export interface RiskDistribution {
  low: number;
  medium: number;
  high: number;
  critical: number;
}

export interface WeeklyTrend {
  week: number;
  avg_engagement: number;
  student_count: number;
  low: number;
  medium: number;
  high: number;
  critical: number;
}

export interface EngagementTrend {
  week: number;
  avg_clicks: number;
  avg_active_days: number;
  active_students: number;
}

export interface CoursePerformance {
  course: string;
  student_count: number;
  avg_engagement: number;
  avg_score: number;
}

// ─── Alerts ─────────────────────────────────────────────────
export interface Alert {
  id: number;
  student_id: number;
  student_name?: string;
  alert_type: string;
  severity: AlertSeverity;
  message: string;
  details?: Record<string, unknown>;
  is_read: boolean;
  is_resolved: boolean;
  created_at: string;
  resolved_at?: string;
}

// ─── Interventions ──────────────────────────────────────────
export interface Intervention {
  id: number;
  student_id: number;
  student_name?: string;
  advisor_id: number;
  advisor_name?: string;
  intervention_type: string;
  notes?: string;
  status: InterventionStatus;
  risk_score_before?: number;
  risk_score_after?: number;
  scheduled_at?: string;
  completed_at?: string;
  created_at: string;
}

// ─── Training ───────────────────────────────────────────────
export interface TrainingStatus {
  id?: number;
  status: 'not_started' | 'running' | 'completed' | 'failed';
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1_score?: number;
  confusion_matrix?: number[][];
  feature_importance?: FeatureImportance[];
  num_students?: number;
  training_time_seconds?: number;
  model_version?: string;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  message?: string;
}

export interface FeatureImportance {
  feature: string;
  importance: number;
}

// ─── Peer Groups ────────────────────────────────────────────
export interface PeerGroup {
  id: number;
  name: string;
  course_id?: number;
  avg_risk_score: number;
  avg_engagement_score: number;
  member_count: number;
  members: PeerGroupMember[];
  created_at: string;
}

export interface PeerGroupMember {
  id: number;
  student_id: number;
  name?: string;
  engagement_score: number;
  risk_category?: RiskCategory;
}

// ─── Pagination ─────────────────────────────────────────────
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

// ─── Upload ─────────────────────────────────────────────────
export interface UploadResult {
  status: string;
  message: string;
  files_processed: string[];
  stats?: Record<string, number>;
  errors?: string[];
}

// ─── Reports Summary ────────────────────────────────────────
export interface ReportSummary {
  total_students: number;
  total_interventions: number;
  completed_interventions: number;
  intervention_completion_rate: number;
  total_alerts: number;
  resolved_alerts: number;
  alert_resolution_rate: number;
  effective_interventions: number;
  intervention_effectiveness_rate: number;
}
