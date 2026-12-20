-- ==============================================================================
-- DEPRECATED: This file is a stale snapshot. Do NOT use for fresh provisioning.
-- The canonical schema is defined in supabase/migrations/*.sql (SALGES_pos).
-- Run migrations in order to get the correct, up-to-date schema.
-- ==============================================================================
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table (linked to auth.users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  agency_code text,
  agency_name text,
  full_name text
);

-- Clients table
create table if not exists public.clients (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  name text not null,
  phone text,
  address text,
  sector text,
  ice text,
  email text,
  type text,
  prix_type text,
  seller_id uuid references auth.users(id),
  balance numeric default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.clients add column if not exists type text;
alter table public.clients add column if not exists prix_type text;
alter table public.clients add column if not exists seller_id uuid references auth.users(id);
alter table public.clients add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

-- Products table
create table if not exists public.products (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  name text not null,
  unit_price numeric not null,
  stock numeric default 0,
  ref text
);

-- Sales table
create table if not exists public.sales (
  id uuid default gen_random_uuid() primary key,
  client_id uuid references public.clients(id) not null,
  seller_id uuid references auth.users(id) not null,
  sale_date timestamp with time zone default timezone('utc'::text, now()) not null,
  total numeric not null,
  payment_method text not null check (payment_method in ('cash','check','credit')),
  check_number text,
  is_validated boolean default false
);

-- Sale items table
create table if not exists public.sale_items (
  id uuid default gen_random_uuid() primary key,
  sale_id uuid references public.sales(id) on delete cascade not null,
  product_id uuid references public.products(id) not null,
  quantity numeric not null,
  unit_price numeric not null,
  discount numeric default 0,
  total numeric not null
);

-- Stock movements table
create table if not exists public.stock_movements (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references public.products(id) not null,
  change numeric not null,
  reason text,
  reference_id uuid,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Expenses table
create table if not exists public.expenses (
  id uuid default gen_random_uuid() primary key,
  category text not null,
  amount numeric not null,
  date date not null default timezone('utc'::text, now())::date,
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Transfers table
create table if not exists public.transfers (
  id uuid default gen_random_uuid() primary key,
  from_warehouse text not null,
  to_warehouse text not null,
  product_id uuid references public.products(id) not null,
  quantity numeric not null,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Returns table
create table if not exists public.returns (
  id uuid default gen_random_uuid() primary key,
  client_id uuid references public.clients(id),
  client_name text not null,
  product_id uuid references public.products(id) not null,
  quantity numeric not null,
  reason text not null,
  refund_amount numeric not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Agencies table
create table if not exists public.agencies (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  name text not null,
  phone text,
  address text,
  header1 text,
  header2 text,
  footer1 text,
  footer2 text,
  quartier text,
  logo_url text,
  cachet_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS Policies

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;

-- Profiles: users can read their own profile
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- Clients: authenticated users can CRUD
create policy "Authenticated users can view clients" on public.clients
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert clients" on public.clients
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update clients" on public.clients
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete clients" on public.clients
  for delete using (auth.role() = 'authenticated');

-- Products: authenticated users can CRUD
create policy "Authenticated users can view products" on public.products
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert products" on public.products
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update products" on public.products
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete products" on public.products
  for delete using (auth.role() = 'authenticated');

-- Sales: authenticated users can CRUD
create policy "Authenticated users can view sales" on public.sales
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert sales" on public.sales
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update sales" on public.sales
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete sales" on public.sales
  for delete using (auth.role() = 'authenticated');

-- Sale items: authenticated users can CRUD
create policy "Authenticated users can view sale_items" on public.sale_items
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert sale_items" on public.sale_items
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update sale_items" on public.sale_items
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete sale_items" on public.sale_items
  for delete using (auth.role() = 'authenticated');

-- Stock movements: authenticated users can CRUD
create policy "Authenticated users can view stock_movements" on public.stock_movements
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert stock_movements" on public.stock_movements
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update stock_movements" on public.stock_movements
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete stock_movements" on public.stock_movements
  for delete using (auth.role() = 'authenticated');

-- Expenses: authenticated users can CRUD
alter table public.expenses enable row level security;

create policy "Authenticated users can view expenses" on public.expenses
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert expenses" on public.expenses
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update expenses" on public.expenses
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete expenses" on public.expenses
  for delete using (auth.role() = 'authenticated');

-- Transfers: authenticated users can CRUD
alter table public.transfers enable row level security;

create policy "Authenticated users can view transfers" on public.transfers
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert transfers" on public.transfers
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update transfers" on public.transfers
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete transfers" on public.transfers
  for delete using (auth.role() = 'authenticated');

-- Returns: authenticated users can CRUD
alter table public.returns enable row level security;

create policy "Authenticated users can view returns" on public.returns
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert returns" on public.returns
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update returns" on public.returns
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete returns" on public.returns
  for delete using (auth.role() = 'authenticated');

-- Payments table
create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  client_id uuid references public.clients(id) on delete cascade not null,
  amount numeric not null,
  date timestamp with time zone default timezone('utc'::text, now()) not null,
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Financial movements table
create table if not exists public.financial_movements (
  id uuid default gen_random_uuid() primary key,
  type text not null,
  amount numeric not null,
  description text,
  reference_id uuid,
  reference_type text,
  date timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.payments enable row level security;
alter table public.financial_movements enable row level security;

create policy "Authenticated users can view payments" on public.payments
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert payments" on public.payments
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update payments" on public.payments
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete payments" on public.payments
  for delete using (auth.role() = 'authenticated');

create policy "Authenticated users can view financial_movements" on public.financial_movements
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users can insert financial_movements" on public.financial_movements
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update financial_movements" on public.financial_movements
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete financial_movements" on public.financial_movements
  for delete using (auth.role() = 'authenticated');

-- Agencies RLS
alter table public.agencies enable row level security;

create policy "Anyone can view agencies" on public.agencies
  for select using (true);

create policy "Authenticated users can insert agencies" on public.agencies
  for insert with check (auth.role() = 'authenticated');

create policy "Authenticated users can update agencies" on public.agencies
  for update using (auth.role() = 'authenticated');

create policy "Authenticated users can delete agencies" on public.agencies
  for delete using (auth.role() = 'authenticated');

-- ==============================================================================
-- Suppliers (Fournisseurs)
-- ==============================================================================
create table if not exists public.suppliers (
  id uuid default gen_random_uuid() primary key,
  code text unique,
  name text not null,
  phone text,
  address text,
  email text,
  ice text,
  is_cash boolean default false,
  balance numeric default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.suppliers enable row level security;
create policy "Authenticated users can select suppliers" on public.suppliers for select using (true);
create policy "Authenticated users can insert suppliers" on public.suppliers for insert with check (true);
create policy "Authenticated users can update suppliers" on public.suppliers for update using (true);
create policy "Authenticated users can delete suppliers" on public.suppliers for delete using (true);

-- ==============================================================================
-- Purchases (BL Achats / Bons de Réception)
-- ==============================================================================
create table if not exists public.purchases (
  id uuid default gen_random_uuid() primary key,
  bl_number text not null,
  date date not null default current_date,
  supplier_id uuid references public.suppliers(id) on delete restrict not null,
  agency_id uuid references public.agencies(id),
  total_ht numeric not null default 0,
  total_tva numeric not null default 0,
  total_ttc numeric not null default 0,
  total_charges numeric default 0,
  remise numeric default 0,
  net_a_payer numeric not null default 0,
  due_date date,
  status text not null default 'validated' check (status in ('draft', 'validated', 'cancelled')),
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.purchases enable row level security;
create policy "Authenticated users can select purchases" on public.purchases for select using (true);
create policy "Authenticated users can insert purchases" on public.purchases for insert with check (true);
create policy "Authenticated users can update purchases" on public.purchases for update using (true);
create policy "Authenticated users can delete purchases" on public.purchases for delete using (true);

-- ==============================================================================
-- Purchase Items (Lignes de BL Achat)
-- ==============================================================================
create table if not exists public.purchase_items (
  id uuid default gen_random_uuid() primary key,
  purchase_id uuid references public.purchases(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete restrict not null,
  packaging_qty integer default 1,
  cartons_qty numeric default 0,
  quantity numeric not null,
  unit_price_ht numeric not null default 0,
  tva_rate numeric default 0,
  pu_charges numeric default 0,
  remise_percent numeric default 0,
  total_ht numeric not null default 0,
  total_ttc numeric not null default 0,
  packaging_type text default 'CARTON',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.purchase_items enable row level security;
create policy "Authenticated users can select purchase_items" on public.purchase_items for select using (true);
create policy "Authenticated users can insert purchase_items" on public.purchase_items for insert with check (true);
create policy "Authenticated users can update purchase_items" on public.purchase_items for update using (true);
create policy "Authenticated users can delete purchase_items" on public.purchase_items for delete using (true);

-- ==============================================================================
-- Invoices (Factures Clients - Groupement de BLs)
-- ==============================================================================
create table if not exists public.invoices (
  id uuid default gen_random_uuid() primary key,
  invoice_number text unique not null,
  date date not null default current_date,
  due_date date,
  client_id uuid references public.clients(id) on delete restrict not null,
  agency_id uuid references public.agencies(id),
  total_ht numeric not null default 0,
  total_tva numeric not null default 0,
  total_ttc numeric not null default 0,
  timbre_fiscal numeric default 0,
  net_a_payer numeric not null default 0,
  is_marche boolean default false,
  status text not null default 'validee' check (status in ('brouillon', 'validee', 'annulee', 'payee')),
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.invoices enable row level security;
create policy "Authenticated users can select invoices" on public.invoices for select using (true);
create policy "Authenticated users can insert invoices" on public.invoices for insert with check (true);
create policy "Authenticated users can update invoices" on public.invoices for update using (true);
create policy "Authenticated users can delete invoices" on public.invoices for delete using (true);

-- Sales alterations for Invoicing
alter table public.sales add column if not exists bl_number text;
alter table public.sales add column if not exists invoice_id uuid references public.invoices(id);
alter table public.sales add column if not exists is_invoiced boolean default false;
alter table public.sales add column if not exists total_ht numeric;
alter table public.sales add column if not exists total_tva numeric;

-- ==============================================================================
-- Client Avoirs (Bons d'Avoir / Retours Clients)
-- ==============================================================================
create table if not exists public.client_avoirs (
  id uuid default gen_random_uuid() primary key,
  avoir_number text unique not null,
  date date not null default current_date,
  client_id uuid references public.clients(id) on delete restrict not null,
  agency_id uuid references public.agencies(id),
  seller_id uuid references auth.users(id),
  bl_ref text,
  total_ht numeric not null default 0,
  total_tva numeric default 0,
  total_ttc numeric not null default 0,
  status text not null default 'valide' check (status in ('brouillon', 'valide', 'annule')),
  motif text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.client_avoirs enable row level security;
create policy "Authenticated users can select client_avoirs" on public.client_avoirs for select using (true);
create policy "Authenticated users can insert client_avoirs" on public.client_avoirs for insert with check (true);
create policy "Authenticated users can update client_avoirs" on public.client_avoirs for update using (true);
create policy "Authenticated users can delete client_avoirs" on public.client_avoirs for delete using (true);

-- Client Avoir Items (Lignes d'Avoir Client)
create table if not exists public.client_avoir_items (
  id uuid default gen_random_uuid() primary key,
  avoir_id uuid references public.client_avoirs(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete restrict not null,
  packaging_qty integer default 1,
  cartons_qty numeric default 0,
  quantity numeric not null,
  unit_price numeric not null,
  total numeric not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.client_avoir_items enable row level security;
create policy "Authenticated users can select client_avoir_items" on public.client_avoir_items for select using (true);
create policy "Authenticated users can insert client_avoir_items" on public.client_avoir_items for insert with check (true);
create policy "Authenticated users can update client_avoir_items" on public.client_avoir_items for update using (true);
create policy "Authenticated users can delete client_avoir_items" on public.client_avoir_items for delete using (true);


-- ==============================================================================
-- PHASE 3: Cycle Chargement Camions, Vendeurs & Transferts d'Agences
-- ==============================================================================

-- 1. Truck Inventory (Stock Mobile Camion par Vendeur)
create table if not exists public.truck_inventory (
  id uuid default gen_random_uuid() primary key,
  seller_id uuid references auth.users(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete restrict not null,
  stock numeric not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (seller_id, product_id)
);

alter table public.truck_inventory enable row level security;
create policy "Authenticated users can select truck_inventory" on public.truck_inventory for select using (true);
create policy "Authenticated users can insert truck_inventory" on public.truck_inventory for insert with check (true);
create policy "Authenticated users can update truck_inventory" on public.truck_inventory for update using (true);
create policy "Authenticated users can delete truck_inventory" on public.truck_inventory for delete using (true);

-- 2. Truck Loads (Bons de Chargement & Déchargement Camion)
create table if not exists public.truck_loads (
  id uuid default gen_random_uuid() primary key,
  load_number text unique not null,
  date date not null default current_date,
  seller_id uuid references auth.users(id) on delete restrict not null,
  agency_id uuid references public.agencies(id),
  type text not null default 'CHARGEMENT' check (type in ('CHARGEMENT', 'DECHARGEMENT')),
  status text not null default 'valide' check (status in ('brouillon', 'valide', 'annule')),
  total_ht numeric default 0,
  total_ttc numeric default 0,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.truck_loads enable row level security;
create policy "Authenticated users can select truck_loads" on public.truck_loads for select using (true);
create policy "Authenticated users can insert truck_loads" on public.truck_loads for insert with check (true);
create policy "Authenticated users can update truck_loads" on public.truck_loads for update using (true);
create policy "Authenticated users can delete truck_loads" on public.truck_loads for delete using (true);

-- 3. Truck Load Items (Lignes de Chargement Camion)
create table if not exists public.truck_load_items (
  id uuid default gen_random_uuid() primary key,
  load_id uuid references public.truck_loads(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete restrict not null,
  packaging_qty integer default 1,
  cartons_qty numeric default 0,
  quantity numeric not null,
  unit_price numeric default 0,
  total numeric default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.truck_load_items enable row level security;
create policy "Authenticated users can select truck_load_items" on public.truck_load_items for select using (true);
create policy "Authenticated users can insert truck_load_items" on public.truck_load_items for insert with check (true);
create policy "Authenticated users can update truck_load_items" on public.truck_load_items for update using (true);
create policy "Authenticated users can delete truck_load_items" on public.truck_load_items for delete using (true);

-- 4. Transfer Enhancements (Bons de Transferts Dépôt <-> Agences / Vendeurs)
alter table public.transfers add column if not exists transfer_number text;
alter table public.transfers add column if not exists num_interne text;
alter table public.transfers add column if not exists date date default current_date;
alter table public.transfers add column if not exists source_agency_id text;
alter table public.transfers add column if not exists dest_agency_id text;
alter table public.transfers add column if not exists chauffeur text;
alter table public.transfers add column if not exists matricule text;
alter table public.transfers add column if not exists transport_fournisseur text;
alter table public.transfers add column if not exists valeur numeric default 0;
alter table public.transfers add column if not exists status text default 'valide';

create table if not exists public.transfer_items (
  id uuid default gen_random_uuid() primary key,
  transfer_id uuid references public.transfers(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete restrict not null,
  packaging_qty integer default 1,
  cartons_qty numeric default 0,
  quantity numeric not null,
  unit_price numeric default 0,
  total numeric default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.transfer_items enable row level security;
create policy "Authenticated users can select transfer_items" on public.transfer_items for select using (true);
create policy "Authenticated users can insert transfer_items" on public.transfer_items for insert with check (true);
create policy "Authenticated users can update transfer_items" on public.transfer_items for update using (true);
create policy "Authenticated users can delete transfer_items" on public.transfer_items for delete using (true);

-- ==============================================================================
-- PHASE 4: Trésorerie, Caisses & Lettrage Factures / Règlements
-- ==============================================================================

create table if not exists public.reconciliations (
  id uuid default gen_random_uuid() primary key,
  lettrage_code text not null,
  date date not null default current_date,
  total_amount numeric not null default 0,
  type text not null default 'CLIENT' check (type in ('CLIENT', 'FOURNISSEUR')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.reconciliations enable row level security;
create policy "Authenticated users can select reconciliations" on public.reconciliations for select using (true);
create policy "Authenticated users can insert reconciliations" on public.reconciliations for insert with check (true);
create policy "Authenticated users can update reconciliations" on public.reconciliations for update using (true);
create policy "Authenticated users can delete reconciliations" on public.reconciliations for delete using (true);

alter table public.sales add column if not exists is_reconciled boolean default false;
alter table public.sales add column if not exists lettrage_code text;
alter table public.purchases add column if not exists is_reconciled boolean default false;
alter table public.purchases add column if not exists lettrage_code text;


-- ====================================================
-- COMPLETE CENTRAL DANONE ARTICLES MIGRATION (101 ROWS)
-- ====================================================
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ref text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS packaging_qty integer DEFAULT 1;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS tva numeric DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS pmp numeric DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS prix_min numeric DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_mobile boolean DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS pos_name text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS info text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS un text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS designation text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS pu numeric DEFAULT 0;

INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1010', '1010  LP SALIM ELO 47CL', '1010  LP SALIM ELO 47CL', 'C1035', 3.7, 3.7, 1, 'LP', 0.0, 3.7, 0.0, true, true, 'LP SALIM ELO 47CL حليب طري', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1011', '1011 LAIT DEMI-ECREME 200ML', '1011 LAIT DEMI-ECREME 200ML', 'C1102', 2.25, 2.25, 1, 'Lait', 0.0, 2.25, 2.25, true, true, '', '1102 LAIT DEMI-ECREME 200ML', '1', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1022', '1022 CENTRALE JIBI *24', '1022 CENTRALE JIBI *24', 'C1180', 3.55, 3.55, 1, 'Dérive', 0.0, 3.55, 0.0, true, true, 'الجبلي', 'VANILLE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1022_C1179', '1022 CENTRALE JIBI CHOCO *24', '1022 CENTRALE JIBI CHOCO *24', 'C1179', 3.55, 3.55, 1, 'Dérive', 20.0, 3.55, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1023', '1023 CENTRALE JIBI FRAISE *24', '1023 CENTRALE JIBI FRAISE *24', 'C1183', 3.55, 3.55, 1, 'Dérive', 0.0, 3.55, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1024', '1024 MOUFID JIBI PECHE ABRICOT', '1024 MOUFID JIBI PECHE ABRICOT', 'C3056', 3.55, 3.55, 1, 'Dérive', 20.0, 3.55, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1030', '1030 LAIT DE CROISSANCE  500ML', '1030 LAIT DE CROISSANCE  500ML', 'C1005', 8.3572, 8.3572, 1, 'UHT', 0.0, 6.5, 8.3572, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1040', '1040  SALIM 1L  ENTIER', '1040  SALIM 1L  ENTIER', 'C1187', 10.1, 10.1, 1, 'UHT', 0.0, 9.14, 10.1, true, true, 'سليم كبير 1L', 'SALIM 1L  ENTIER', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1041', '1041 UHT ENTIER SALIM 1L SQUAR', '1041 UHT ENTIER SALIM 1L SQUAR', 'C1192', 10.1, 10.1, 1, 'UHT', 0.0, 10.1, 10.1, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1050', '1050 SALIM  1/2L ENTIER', '1050 SALIM  1/2L ENTIER', 'C1189', 5.5, 5.5, 1, 'UHT', 0.0, 5.5, 5.5, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1051', '1051 SALIM UHT ECREME 1L', '1051 SALIM UHT ECREME 1L', 'C1100', 10.55, 10.55, 1, 'UHT', 0.0, 10.55, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1052', '1052 SALIM UHT DEMI ECREME 1L', '1052 SALIM UHT DEMI ECREME 1L', 'C1101', 10.55, 10.55, 1, 'UHT', 0.0, 10.55, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1060', '1060 GERVAIS LAIT UHT ENTIER 1l', '1060 GERVAIS LAIT UHT ENTIER 1l', 'C1167', 10.5, 10.5, 1, 'UHT', 0.0, 10.5, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1061', '1061 GERVAIS LAIT UHT DEMI-ECREME 1L', '1061 GERVAIS LAIT UHT DEMI-ECREME 1L', 'C1169', 10.5, 10.5, 1, 'UHT', 0.0, 10.5, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1070', '1070 DANONE MAX 250G', '1070 DANONE MAX 250G', 'C1267', 4.3374, 4.3374, 6, 'Dérive', 20.0, 3.47, 4.3374, true, true, '', 'FRUITS ROUGES', '6', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1071', '1071 DANONE MAX 250G VANILLE', '1071 DANONE MAX 250G VANILLE', 'C1268', 4.3374, 4.3374, 1, 'Dérive', 20.0, 3.47, 4.3374, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1072', '1072 DANONE MAX 440G', '1072 DANONE MAX 440G', 'C1285', 5.196, 5.196, 1, 'Dérive', 20.0, 5.2, 5.196, true, true, '', '', 'CARTON', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1080', '1080 DANONE A BOIRE   170 G', '1080 DANONE A BOIRE   170 G', 'C1223', 3.4858, 3.4858, 1, 'Dérive', 20.0, 3.05, 3.4858, true, true, '', 'VANILLE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1081', '1081 DANONE A BOIRE  170 G  FRAISE', '1081 DANONE A BOIRE  170 G  FRAISE', 'C1224', 3.4858, 3.4858, 1, 'Dérive', 20.0, 3.05, 3.4858, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1082', '1082 DANONE A BOIRE  170G PECHE ABRI', '1082 DANONE A BOIRE  170G PECHE ABRI', 'C1228', 3.4858, 3.4858, 1, 'Dérive', 20.0, 3.05, 3.4858, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1090', '1090 P''TIT DANUP 130G', '1090 P''TIT DANUP 130G', 'C1244', 2.64, 2.64, 1, '#', 20.0, 2.64, 2.64, true, true, '', 'FRAISE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1091', '1091 PETIT DAN''UP 130G VANILLE', '1091 PETIT DAN''UP 130G VANILLE', 'C1250', 2.64, 2.64, 1, 'Dérive', 20.0, 2.2, 2.64, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('150', '1092 DANUP BUBBLES', '1092 DANUP BUBBLES', 'C1229', 6.936, 6.936, 1, 'Dérive', 20.0, 0.0, 6.936, true, true, '', '1092 DANUP BUBBLES', 'POT', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1100', '1100 ACTIMEL PROTECT   100G', '1100 ACTIMEL PROTECT   100G', 'C1280', 3.0333, 3.0333, 1, 'Dérive', 20.0, 2.6, 3.0333, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1101', '1101 ACTIMEL PROTECT  100G GING-CITR', '1101 ACTIMEL PROTECT  100G GING-CITR', 'C1281', 3.0333, 3.0333, 1, '#', 20.0, 2.6, 3.0333, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1111', '1111 DANAO  240ML', '1111 DANAO  240ML', 'C1364', 3.4858, 3.4858, 1, 'Dérive', 20.0, 3.05, 3.4858, true, true, '', 'PECHE ABRICOT', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1112', '1112 DANAO 240ML  ORANGE ANANAS', '1112 DANAO 240ML  ORANGE ANANAS', 'C1365', 3.4858, 3.4858, 1, 'Dérive', 20.0, 3.05, 3.4858, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1113', '1113 DANAO 240ML FRAISE ORANGE', '1113 DANAO 240ML FRAISE ORANGE', 'C1371', 3.4858, 3.4858, 1, '#', 20.0, 3.049, 3.4858, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1120', '1120 DANAO 150ML', '1120 DANAO 150ML', 'C1370', 2.199, 2.199, 1, 'Dérive', 20.0, 2.199, 0.0, false, false, '', 'FRAISE ORANGE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1132', '1121 DANONE ASSIRI SACHE 700G', '1121 DANONE ASSIRI SACHE 700G', 'C14770', 6.8568, 6.8568, 1, 'Dérive', 20.0, 0.0, 6.8568, false, false, '', '1121 DANONE ASSIRI SACHE 700G', 'SACHET', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1125', '1125  DANAO 440G  TROPICAL', '1125  DANAO 440G  TROPICAL', 'C1372', 5.196, 5.196, 1, 'Dérive', 20.0, 5.196, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1133', '1133 DANONE SACHET 200G FRAISE', '1133 DANONE SACHET 200G FRAISE', 'C1247', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1134', '1134 DANONE SACHET 200G', '1134 DANONE SACHET 200G', 'C1248', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, true, true, '', 'PANACHE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1141', '1141 ASSIRI 440G', '1141 ASSIRI 440G', 'C1463', 5.196, 5.196, 1, 'Dérive', 20.0, 5.196, 5.196, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1142', '1142 ASSIRI AVOCAT 440G AMANDE', '1142 ASSIRI AVOCAT 440G AMANDE', 'C1475', 5.196, 5.196, 1, 'Dérive', 20.0, 5.196, 5.196, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1143', '1143 DAN,ASSIRI 440G  PANACHE', '1143 DAN,ASSIRI 440G  PANACHE', 'C1464', 5.196, 5.196, 1, 'Dérive', 20.0, 5.196, 5.196, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1150', '1150 SALIM RAIB A BOIRE 440G', '1150 SALIM RAIB A BOIRE 440G', 'C8013', 5.3, 5.3, 1, 'Dérive', 20.0, 5.304, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1151', '1151 DANONE RAIBI A BOIRE BANAN 440G', '1151 DANONE RAIBI A BOIRE BANAN 440G', 'C8016', 5.3, 5.3, 1, 'Dérive', 20.0, 5.304, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1152', '1152 SALIM RAIBI A BOIRE VANILLE 440G', '1152 SALIM RAIBI A BOIRE VANILLE 440G', 'C8019', 5.3, 5.3, 1, 'Dérive', 20.0, 5.304, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1153', '1153 SALIM RAIBI A BOIRE BANANE 440G', '1153 SALIM RAIBI A BOIRE BANANE 440G', 'C8021', 5.3, 5.3, 1, 'Dérive', 20.0, 5.304, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1160', '1160 JAMILA GRENADINE 165G', '1160 JAMILA GRENADINE 165G', 'C2001', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1161', '1161 JAMILA ELOPAK 440G', '1161 JAMILA ELOPAK 440G', 'C2041', 5.196, 5.196, 1, 'Dérive', 20.0, 5.196, 5.196, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1170', '1170 JAMILA CUP 220G', '1170 JAMILA CUP 220G', 'C2042', 4.335, 4.335, 1, 'Dérive', 20.0, 3.468, 4.335, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1180', '1180 JAMILA MINI 75G', '1180 JAMILA MINI 75G', 'C2043', 1.3, 1.3, 1, 'Dérive', 20.0, 1.3, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1191', '1191 ASSIL 110G', '1191 ASSIL 110G', 'C3402', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', 'BANANE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1192', '1192 DANONE ASSIL COCO 110G', '1192 DANONE ASSIL COCO 110G', 'C3405', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1193', '1193 DANONE ASSIL VANILLE 110G', '1193 DANONE ASSIL VANILLE 110G', 'C3403', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1194', '1194 DANONE CEREALES 110G', '1194 DANONE CEREALES 110G', 'C3442', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1195', '1195  NATURE 110G', '1195  NATURE 110G', 'C3429', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1', '1195.1 VELOUTE 110g', '1195.1 VELOUTE 110g', 'C3410', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', 'FRAISE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1196', '1196 DANONE ASSIL NAT,S 105G', '1196 DANONE ASSIL NAT,S 105G', 'C3491', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1197', '1197 DANONE VELOUTE FRAM MYRTI 110G', '1197 DANONE VELOUTE FRAM MYRTI 110G', 'C3492', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1200', '1200 DANONE 00% ANANAS-COCO 105G', '1200 DANONE 00% ANANAS-COCO 105G', 'C3494', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1200_C3495', '1200 DANONE 00% NATURE 105G', '1200 DANONE 00% NATURE 105G', 'C3495', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1200_C3493', '1200 DANONE 000% CERISE 105G', '1200 DANONE 000% CERISE 105G', 'C3493', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, true, true, '', 'CERISE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1201', '1201 DANONE 000% POMME-KIWI', '1201 DANONE 000% POMME-KIWI', 'C1479', 5.16, 5.16, 1, 'Dérive', 20.0, 5.16, 5.16, true, true, '', 'POMME-KIWI', 'POT', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1210', '1210 DAN XTRA CRE DAT FRAM CRL 110G', '1210 DAN XTRA CRE DAT FRAM CRL 110G', 'C3484', 3.474, 3.474, 1, 'Dérive', 20.0, 3.474, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1210_C3483', '1210 DANONE XTRA CREM NATU SUC 110G', '1210 DANONE XTRA CREM NATU SUC 110G', 'C3483', 3.474, 3.474, 1, 'Dérive', 20.0, 3.474, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1220', '1220 MOUFID PECHE ABRICOT 50G', '1220 MOUFID PECHE ABRICOT 50G', 'C3104', 0.9, 0.9, 1, 'Dérive', 20.0, 0.9, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1220_C3103', '1220 MOUFID VIT,FRAISE 50G', '1220 MOUFID VIT,FRAISE 50G', 'C3103', 0.9, 0.9, 1, 'Dérive', 20.0, 0.9, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1220_C3102', '1220 MOUFID VIT,VANILLE  50g', '1220 MOUFID VIT,VANILLE  50g', 'C3102', 0.9, 0.9, 1, 'Dérive', 20.0, 0.9, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1230', '1230 ACTIVIA  110G', '1230 ACTIVIA  110G', 'C3331', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, true, true, '', 'BRASSE CEREALE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1240', '1240 ACTIVIA SELECTI GRENADE FRAMBO', '1240 ACTIVIA SELECTI GRENADE FRAMBO', 'C3372', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1240_C3371', '1240 ACTIVIA SELECTION', '1240 ACTIVIA SELECTION', 'C3371', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, true, true, '', 'ANANAS PASSION', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1250', '1250 ACTIVIA A BOIRE 240G ANA FRAIS', '1250 ACTIVIA A BOIRE 240G ANA FRAIS', 'C3367', 5.16, 5.16, 1, 'Dérive', 20.0, 4.3, 5.16, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1250_C3370', '1250 ACTIVIA COCO 110G', '1250 ACTIVIA COCO 110G', 'C3370', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1251', '1251 ACTIVIA A BOIRE 240G', '1251 ACTIVIA A BOIRE 240G', 'C3366', 5.16, 5.16, 1, 'Dérive', 20.0, 4.3, 5.16, true, true, '', 'NATU SUCR', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1252', '1252  FAWAKIH BLADI', '1252  FAWAKIH BLADI', 'C00001', 4.3, 4.3, 1, 'CARTON', 20.0, 0.0, 4.3, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1260', '1260 DAN VELOUTE FRUITS EXOTIQ 110 G', '1260 DAN VELOUTE FRUITS EXOTIQ 110 G', 'C3360', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1260_C3414', '1260 DANONE VELOUTE  PISTACHE  110g', '1260 DANONE VELOUTE  PISTACHE  110g', 'C3414', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1260_C3411', '1260 DANONE VELOUTE  VANILLE    110g', '1260 DANONE VELOUTE  VANILLE    110g', 'C3411', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1270', '1270 BEURRE  CL 2,5 Kg', '1270 BEURRE  CL 2,5 Kg', 'C5009', 245.0, 245.0, 1, 'Beurre', 0.0, 245.0, 245.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1280', '1280 BEURRE  CL  1 Kg', '1280 BEURRE  CL  1 Kg', 'C5011', 98.0, 98.0, 1, 'Beurre', 0.0, 98.0, 98.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1290', '1290 DANETTE CREME CHOC 80 G', '1290 DANETTE CREME CHOC 80 G', 'C6505', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1300', '1300 DANETTE FLAN CARA 80G', '1300 DANETTE FLAN CARA 80G', 'C6528', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1310', '1310 DANETTE CREME DESS CARA', '1310 DANETTE CREME DESS CARA', 'C6536', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1311', '1311 DANETTE FLAN MHALABYA 80G', '1311 DANETTE FLAN MHALABYA 80G', 'C6538', 2.2, 2.2, 1, 'Dérive', 20.0, 0.0, 2.2, true, true, '', '1322 DANETTE FLAN MHALABYA 80G', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('2', '1312 DANETTE STYLE CHOCO DUBAI', '1312 DANETTE STYLE CHOCO DUBAI', 'C6545', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, false, false, '', '1320 DANETTE STYLE CHOCO DUBAI', 'POT', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1_C6546', '1312.1 DANETTE TIRAMISU 80G', '1312.1 DANETTE TIRAMISU 80G', 'C6546', 2.2, 2.2, 1, 'Dérive', 20.0, 0.0, 2.2, true, true, '', '1312.1 DANETTE TIRAMISU 80G', 'POT', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1313', '1313 DANETTE PANACOTTA', '1313 DANETTE PANACOTTA', 'C6563', 2.2, 2.2, 1, 'Dérive', 20.0, 2.2, 2.2, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1319', '1319 CREME DESSERT FRAISE', '1319 CREME DESSERT FRAISE', 'C6544', 2.2, 2.2, 1, 'Dérive', 20.0, 0.0, 2.2, false, false, '', 'CREME DESSERT FRAISE', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1326', '1326 MINI DANETTE CHOCOLAT 50G', '1326 MINI DANETTE CHOCOLAT 50G', 'C6564', 1.3, 1.3, 1, 'Dérive', 20.0, 1.3, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1327', '1327 MINI DANETTE CARAMEL 50G', '1327 MINI DANETTE CARAMEL 50G', 'C6565', 1.3, 1.3, 1, 'Dérive', 20.0, 1.3, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1330', '1330 DANINO N,S 40G', '1330 DANINO N,S 40G', 'C7032', 1.33, 1.33, 1, 'Dérive', 20.0, 1.33, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1340', '1340 DANINO FRAISE 40G', '1340 DANINO FRAISE 40G', 'C7033', 1.33, 1.33, 1, 'Dérive', 20.0, 1.33, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1350', '1350 DANINO  FRAISE 80 G', '1350 DANINO  FRAISE 80 G', 'C7070', 3.038, 3.038, 1, 'Dérive', 20.0, 2.604, 3.038, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1360', '1360 DANINO A BOIRE FRAISE 130G', '1360 DANINO A BOIRE FRAISE 130G', 'C7073', 2.6, 2.6, 1, 'Dérive', 20.0, 2.6, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1370', '1370 SALIM LBEN ELO', '1370 SALIM LBEN ELO', 'C8017', 4.5, 4.5, 1, 'Dérive', 20.0, 4.5, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1380', '1380 SALIM LBEN SACHET 440G', '1380 SALIM LBEN SACHET 440G', 'C8018', 3.5, 3.5, 1, 'Dérive', 20.0, 3.5, 3.5, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1390', '1390 GERVAIS FROMAGE 80 GR', '1390 GERVAIS FROMAGE 80 GR', 'C3448', 3.038, 3.038, 1, 'Dérive', 20.0, 2.604, 3.038, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1400', '1400 CDL  96P', '1400 CDL  96P', 'F9013', 71.004, 71.004, 1, 'Fromage FDD', 20.0, 71.004, 71.004, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1401', '1401   CREMIO 96P', '1401   CREMIO 96P', 'F9039', 71.004, 71.004, 1, 'Fromage FDD', 20.0, 71.004, 71.004, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1402', '1402 CREMIO CARRE 40P', '1402 CREMIO CARRE 40P', 'F9058', 32.0, 32.0, 1, 'CARTON', 20.0, 32.0, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1420', '1420 JEBLI 190G', '1420 JEBLI 190G', 'F9220', 13.0, 13.0, 1, 'Fromage FDD', 20.0, 13.0, 0.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1421', '1421 JEBLI 190G PROMO', '1421 JEBLI 190G PROMO', 'F9309', 12.0, 12.0, 1, 'Fromage FDD', 20.0, 12.0, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1422', '1422 JEBLI MINI ORIGINAL 120G', '1422 JEBLI MINI ORIGINAL 120G', 'F9228', 9.0, 9.0, 1, 'LP', 20.0, 0.0, 9.0, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1423', '1423 GERVAIS CARRE CREMLE 8P', '1423 GERVAIS CARRE CREMLE 8P', 'F9053', 12.4999, 12.4999, 1, 'Dérive', 20.0, 12.5, 12.4999, true, true, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1990', '1990 PALETTE EN BOIS', '1990 PALETTE EN BOIS', '294000', 0.0, 0.0, 1, 'Emballages', 0.0, 200.0, 0.0, false, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1991', '1991CASIER A LAIT VIERGE', '1991CASIER A LAIT VIERGE', '293335', 0.0, 0.0, 1, 'Emballages', 0.0, 0.0, 0.0, true, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1992', '1992 CASIER 24 VIERGE', '1992 CASIER 24 VIERGE', '293345', 0.0, 0.0, 1, 'Emballages', 0.0, 0.0, 0.0, true, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
INSERT INTO public.products (code, name, designation, ref, unit_price, pu, packaging_qty, category, tva, pmp, prix_min, is_active, is_mobile, pos_name, info, un, stock)
VALUES ('1993', '1993 CASSIER PLF D40 HAUT', '1993 CASSIER PLF D40 HAUT', '293325', 0.0, 0.0, 1, 'Emballages', 0.0, 0.0, 0.0, true, false, '', '', '', 100)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  ref = EXCLUDED.ref,
  unit_price = EXCLUDED.unit_price,
  pu = EXCLUDED.pu,
  packaging_qty = EXCLUDED.packaging_qty,
  category = EXCLUDED.category,
  tva = EXCLUDED.tva,
  pmp = EXCLUDED.pmp,
  prix_min = EXCLUDED.prix_min,
  is_active = EXCLUDED.is_active,
  is_mobile = EXCLUDED.is_mobile,
  pos_name = EXCLUDED.pos_name,
  info = EXCLUDED.info,
  un = EXCLUDED.un;
