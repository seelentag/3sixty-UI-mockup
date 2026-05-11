import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import type {
  AppData, Customer, Job, JobStatus, Invoice, Communication, Contract, Employee,
} from '../types';
import rawData from '../mockData.json';

const seedData = rawData as unknown as AppData;

export type ViewMode = 'admin' | 'tech' | 'customer';

interface AppContextValue extends AppData {
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;

  // Job mutations
  setJobStatus: (jobId: string, status: JobStatus) => void;
  assignJob: (jobId: string, employeeId: string | null) => void;
  scheduleJob: (jobId: string, date: string, time?: string | null) => void;
  updateJob: (jobId: string, patch: Partial<Job>) => void;
  addJob: (job: Job) => void;
  addCommunication: (jobId: string, comm: Communication) => void;
  reorderJobs: (jobIds: string[]) => void;

  // Customer
  updateCustomer: (id: string, patch: Partial<Customer>) => void;

  // Invoice
  upsertInvoice: (invoice: Invoice) => void;

  // Selectors
  getCustomer: (id: string | null | undefined) => Customer | undefined;
  getEmployee: (id: string | null | undefined) => Employee | undefined;
  getJobsForCustomer: (customerId: string) => Job[];
  getInvoicesForCustomer: (customerId: string) => Invoice[];
  getContractsForCustomer: (customerId: string) => Contract[];
  getInvoiceForJob: (jobId: string) => Invoice | undefined;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [customers, setCustomers] = useState<Customer[]>(seedData.customers);
  const [jobs, setJobs] = useState<Job[]>(seedData.jobs);
  const [invoices, setInvoices] = useState<Invoice[]>(seedData.invoices);
  const [contracts] = useState<Contract[]>(seedData.contracts);
  const [employees] = useState<Employee[]>(seedData.employees);
  const [vans] = useState(seedData.vans);
  const [services] = useState(seedData.services);
  const [metrics] = useState(seedData.metrics);
  const [availableTags] = useState(seedData.availableTags);
  const [viewMode, setViewMode] = useState<ViewMode>('admin');

  const setJobStatus = useCallback((jobId: string, status: JobStatus) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status } : j));
  }, []);

  const assignJob = useCallback((jobId: string, employeeId: string | null) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, assignedTo: employeeId } : j));
  }, []);

  const scheduleJob = useCallback((jobId: string, date: string, time?: string | null) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, date, scheduledTime: time ?? j.scheduledTime ?? null } : j));
  }, []);

  const updateJob = useCallback((jobId: string, patch: Partial<Job>) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, ...patch } : j));
  }, []);

  const addJob = useCallback((job: Job) => {
    setJobs(prev => [job, ...prev]);
  }, []);

  const addCommunication = useCallback((jobId: string, comm: Communication) => {
    setJobs(prev => prev.map(j => j.id === jobId
      ? { ...j, communications: [...(j.communications ?? []), comm] }
      : j));
  }, []);

  const reorderJobs = useCallback((jobIds: string[]) => {
    setJobs(prev => {
      const byId = new Map(prev.map(j => [j.id, j]));
      const reordered: Job[] = [];
      for (const id of jobIds) {
        const j = byId.get(id);
        if (j) { reordered.push(j); byId.delete(id); }
      }
      return [...reordered, ...byId.values()];
    });
  }, []);

  const updateCustomer = useCallback((id: string, patch: Partial<Customer>) => {
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c));
  }, []);

  const upsertInvoice = useCallback((invoice: Invoice) => {
    setInvoices(prev => {
      const idx = prev.findIndex(i => i.id === invoice.id);
      if (idx === -1) return [...prev, invoice];
      const copy = [...prev];
      copy[idx] = invoice;
      return copy;
    });
  }, []);

  const value = useMemo<AppContextValue>(() => ({
    customers, jobs, contracts, employees, vans, services, invoices, metrics, availableTags,

    viewMode, setViewMode,

    setJobStatus, assignJob, scheduleJob, updateJob, addJob, addCommunication, reorderJobs,
    updateCustomer, upsertInvoice,

    getCustomer: (id) => id ? customers.find(c => c.id === id) : undefined,
    getEmployee: (id) => id ? employees.find(e => e.id === id) : undefined,
    getJobsForCustomer: (customerId) => jobs.filter(j => j.customerId === customerId),
    getInvoicesForCustomer: (customerId) => invoices.filter(i => i.customerId === customerId),
    getContractsForCustomer: (customerId) => contracts.filter(c => c.customerId === customerId),
    getInvoiceForJob: (jobId) => invoices.find(i => i.jobId === jobId),
  }), [
    customers, jobs, contracts, employees, vans, services, invoices, metrics, availableTags,
    viewMode,
    setJobStatus, assignJob, scheduleJob, updateJob, addJob, addCommunication, reorderJobs,
    updateCustomer, upsertInvoice,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
