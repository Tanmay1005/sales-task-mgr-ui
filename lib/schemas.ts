import { z } from 'zod';

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(500, 'Title must be 500 characters or fewer'),
  description: z.string().trim().nullable().optional(),
  owner: z.string().trim().max(200).nullable().optional(),
  due_date: z.string().nullable().optional(),
  status: z.enum(['open', 'in_progress', 'completed']).default('open'),
});

export const taskUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(500, 'Title must be 500 characters or fewer').optional(),
  description: z.string().trim().nullable().optional(),
  owner: z.string().trim().max(200).nullable().optional(),
  due_date: z.string().nullable().optional(),
  status: z.enum(['open', 'in_progress', 'completed']).optional(),
}).refine(
  (data) => Object.values(data).some((v) => v !== undefined),
  { message: 'At least one field required' }
);

export const importConfirmSchema = z.object({
  import_token: z.string().min(1, 'Import token is required'),
});

export const sellerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable().optional(),
});

export type TaskCreate = z.infer<typeof taskCreateSchema>;
export type TaskUpdate = z.infer<typeof taskUpdateSchema>;
export type Seller = z.infer<typeof sellerSchema>;

export interface Task {
  id: string;
  opportunity_id: string;
  title: string;
  description: string | null;
  owner: string | null;
  due_date: string | null;
  status: 'open' | 'in_progress' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: string;
  account_id: string;
  name: string;
  deal_size: number | null;
  stage: string | null;
  close_date: string | null;
  probability: number | null;
  next_step: string | null;
  lead_source: string | null;
  type: string | null;
  age: number | null;
  created_date: string | null;
  renewal: boolean | null;
  fiscal_period: string | null;
  metadata: string | null;
}

export interface Account {
  id: string;
  seller_id: string;
  name: string;
}

export interface OpportunityWithAccount extends Opportunity {
  account_name: string;
  task_count: number;
}
