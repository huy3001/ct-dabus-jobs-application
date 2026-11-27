export interface PastJobItem {
  id: string;
  jobName: string;
  entityType: string;
  lastRunAt: string | null;
  recordsObserved: number;
  status: 'SUCCESS' | 'FAILED' | 'NO_DATA';
  errorMessage?: string;
}

export interface UpcomingJobItem {
  id: string;
  jobName: string;
  cronExpression: string;
  scheduleLabel: string;
  nextRunAt: string;
  enabled: boolean;
}

export interface DabusJobsResponse {
  fetchedAt: string;
  pastJobs: PastJobItem[];
  upcomingJobs: UpcomingJobItem[];
}
