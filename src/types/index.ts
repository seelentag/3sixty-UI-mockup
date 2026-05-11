export type JobStatus =
  | 'Lead'
  | 'Quote'
  | 'Approved'
  | 'Scheduled'
  | 'Serviced'
  | 'Payment Sent'
  | 'Payment Received'
  | 'Exceptions';

export type JobUrgency = 'Time-Sensitive' | 'Flexible';

export type CommunicationType = 'sms' | 'email';
export type CommunicationDirection = 'inbound' | 'outbound';

export interface Communication {
  type: CommunicationType;
  direction: CommunicationDirection;
  timestamp: string;
  content: string;
}

export interface JobPhoto {
  id: string;
  url: string;
  kind: 'before' | 'after' | 'site' | 'damage';
  caption?: string;
}

export interface Job {
  id: string;
  customerId: string;
  siteId?: string;
  status: JobStatus;
  title: string;
  date: string | null;
  scheduledTime?: string | null;
  estimatedTime: number;
  actualTime: number | null;
  estimatedDriveTime: number;
  actualDriveTime: number | null;
  price: number;
  assignedTo: string | null;
  type: JobUrgency;
  notes: string;
  communications: Communication[];
  tags?: string[];
  photos?: JobPhoto[];
  hasProblem?: boolean;
  problemDescription?: string;
  recurringContractId?: string;
}

export interface Site {
  id: string;
  customerId: string;
  label: string;
  address: string;
  gateCode?: string;
  hazards?: string;
  parkingNotes?: string;
}

export interface Customer {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email?: string;
  address: string;
  isGrandfathered: boolean;
  requiresCallback: boolean;
  callbackNote?: string;
  lastServiceDate: string;
  notes: string;
  referralCode: string;
  creditBalance: number;
  sites?: Site[];
}

export type ContractFrequency = 'Weekly' | 'Bi-Weekly' | 'Monthly' | 'Quarterly' | 'Bi-Annual' | 'Annual';

export interface Contract {
  id: string;
  customerId: string;
  title: string;
  frequency: ContractFrequency;
  value: number;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Inactive' | 'Expired';
  nextRunDate?: string;
}

export type EmployeeRole = 'Technician' | 'Dispatcher' | 'Admin';

export interface Employee {
  id: string;
  name: string;
  role: EmployeeRole;
  avatar: string;
  phone: string;
  hireDate: string;
  status: 'Active' | 'Inactive';
  truckId?: string;
  commissionRate?: number;
}

export interface Van {
  id: string;
  name: string;
  plate: string;
  assignedTo: string | null;
  status: 'Operational' | 'In Shop' | 'Out of Service';
  lastMaintenance: string;
}

export interface Service {
  id: string;
  name: string;
  basePrice: number;
  estimatedDuration: number;
  category: string;
}

export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue';

export interface Invoice {
  id: string;
  jobId: string;
  customerId: string;
  amount: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Metrics {
  dailyRevenue: number;
  weeklyRevenue: number;
  monthlyRevenue: number;
  ytdRevenue: number;
  punctualityRate: number;
  qcPassRate: number;
  totalTechHours: number;
  totalDriveTime: number;
  billedVsActual: number;
  upsellCount: number;
}

export interface AppData {
  customers: Customer[];
  jobs: Job[];
  contracts: Contract[];
  employees: Employee[];
  vans: Van[];
  services: Service[];
  invoices: Invoice[];
  metrics: Metrics;
  availableTags: Tag[];
}
