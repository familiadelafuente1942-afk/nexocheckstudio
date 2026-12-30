-- ============================================================
-- FICHAS QR: ficha técnica por plano/local + QR para pegar en la obra
-- Correr UNA vez en el editor SQL de Supabase.
-- ============================================================
create table if not exists public.fichas_qr (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid,
  document_id uuid,
  token text not null unique,
  nombre text not null,
  data jsonb not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.fichas_qr enable row level security;

drop policy if exists "fichas_qr_select" on public.fichas_qr;
drop policy if exists "fichas_qr_insert" on public.fichas_qr;
drop policy if exists "fichas_qr_update" on public.fichas_qr;
drop policy if exists "fichas_qr_delete" on public.fichas_qr;
create policy "fichas_qr_select" on public.fichas_qr for select using (public.is_org_member(organization_id));
create policy "fichas_qr_insert" on public.fichas_qr for insert with check (public.is_org_member(organization_id));
create policy "fichas_qr_update" on public.fichas_qr for update using (public.is_org_member(organization_id));
create policy "fichas_qr_delete" on public.fichas_qr for delete using (public.is_org_member(organization_id));

-- Lectura pública SOLO por token (el QR): no se puede listar, hay que conocer el token.
create or replace function public.ficha_publica(p_token text)
returns jsonb as $$
  select data from public.fichas_qr where token = p_token limit 1;
$$ language sql security definer stable set search_path = public;
grant execute on function public.ficha_publica(text) to anon, authenticated;

-- Imágenes y PDF de las fichas (carpeta con nombre imposible de adivinar)
insert into storage.buckets (id, name, public) values ('fichas', 'fichas', true) on conflict (id) do nothing;
drop policy if exists "fichas_storage_insert" on storage.objects;
drop policy if exists "fichas_storage_delete" on storage.objects;
create policy "fichas_storage_insert" on storage.objects for insert to authenticated with check (bucket_id = 'fichas');
create policy "fichas_storage_delete" on storage.objects for delete to authenticated using (bucket_id = 'fichas');
