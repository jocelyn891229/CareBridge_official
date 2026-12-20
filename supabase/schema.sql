-- CareBridge 正式版資料庫結構
-- 用法：Supabase 後台 → SQL Editor → New query → 貼上整份 → Run（只要跑一次）
-- 設計原則：每個人只能看到自己的資料；陪診師要管理員審核通過才會公開；
-- 狀態變更（接單、取消、審核）一律透過下方的函式，前端不能直接改。

-- ============ 基本資料 ============
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'family' check (role in ('family', 'admin')),
  full_name text not null default '',
  phone text,
  privacy_consent_at timestamptz,
  created_at timestamptz not null default now()
);

-- 註冊時自動建立 profile（角色一律是 family，管理員要在 SQL 手動設定）
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, privacy_consent_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''),
          case when (new.raw_user_meta_data->>'privacy_consent') = 'true' then now() end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- 一般使用者不能把自己改成管理員
create function public.protect_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  -- SQL Editor（管理者直接操作資料庫）不受限制；網站上的一般使用者才檢查
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.role := old.role;
    new.privacy_consent_at := old.privacy_consent_at;
  end if;
  return new;
end $$;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ============ 陪診師（公開資料） ============
create table public.companions (
  id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,
  school text not null,
  department text not null,
  school_year text not null default '',
  rate int not null check (rate between 300 and 3000),
  languages text[] not null default '{}',
  specialties text[] not null default '{}',
  hospitals text[] not null default '{}',
  tags text[] not null default '{}',
  headline text not null default '',
  bio text not null default '',
  slots jsonb not null default '{}',            -- {"1":["am","pm"], ...} 1=週一
  hue int not null default 160,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 陪診師不能自己改審核狀態（只能自己暫停／恢復已核准的檔案）
create function public.protect_companion() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
    elsif not (old.status in ('approved', 'paused') and new.status in ('approved', 'paused')) then
      new.status := old.status;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger protect_companion before insert or update on public.companions
  for each row execute function public.protect_companion();

-- ============ 陪診師申請資料（不公開，只有本人與管理員看得到） ============
create table public.companion_applications (
  id uuid primary key references public.companions (id) on delete cascade,
  school_email text not null,
  phone text not null,
  student_id_note text not null default '',
  motivation text not null default '',
  admin_note text not null default '',
  created_at timestamptz not null default now()
);

-- ============ 就診人（家屬自己的長輩資料） ============
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null,
  birth_year int check (birth_year between 1900 and 2100),
  mobility text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ============ 預約 ============
create table public.bookings (
  id bigint generated always as identity primary key,
  family_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  companion_id uuid not null references public.companions (id) on delete cascade,
  patient_id uuid not null references public.patients (id), -- 有預約的就診人不能單獨刪除；刪帳號時會一併刪除
  package text not null check (package in ('h2', 'h3', 'half', 'full', 'report')),
  hours numeric not null default 0,
  hospital text not null,
  department text not null,
  visit_date date not null,
  slot text not null check (slot in ('am', 'pm', 'ev')),
  rate int not null default 0,
  note text not null default '',
  contact_phone text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'reported', 'done')),
  created_at timestamptz not null default now()
);
-- 同一位陪診師同一時段只能有一筆有效預約
create unique index bookings_no_double on public.bookings (companion_id, visit_date, slot)
  where status in ('pending', 'accepted', 'reported', 'done');

-- 新增預約時：時薪、時數、狀態由資料庫決定，不信任前端
create function public.prepare_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from companions where id = new.companion_id;
  if c is null or c.status <> 'approved' then raise exception '這位陪診師目前無法預約'; end if;
  if new.companion_id = auth.uid() then raise exception '不能預約自己'; end if;
  if not exists (select 1 from patients where id = new.patient_id and owner_id = auth.uid()) then
    raise exception '就診人資料不正確';
  end if;
  if new.visit_date <= current_date then raise exception '請選擇明天以後的日期'; end if;
  new.family_id := auth.uid();
  new.rate := c.rate;
  new.hours := case new.package when 'h2' then 2 when 'h3' then 3 when 'half' then 4 when 'full' then 8 else 1.5 end;
  new.status := 'pending';
  return new;
end $$;
create trigger prepare_booking before insert on public.bookings
  for each row execute function public.prepare_booking();

-- ============ 看診紀錄 ============
create table public.visit_records (
  booking_id bigint primary key references public.bookings (id) on delete cascade,
  doctor_summary text not null default '',
  medication text not null default '',
  watch_for text not null default '',
  seek_care_if text not null default '',
  next_visit text not null default '',
  test_prep text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============ 評價（公開） ============
create table public.reviews (
  booking_id bigint primary key references public.bookings (id) on delete cascade,
  companion_id uuid not null references public.companions (id) on delete cascade,
  family_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '',
  created_at timestamptz not null default now()
);

create function public.prepare_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  select * into b from bookings where id = new.booking_id;
  if b is null or b.family_id <> auth.uid() or b.status <> 'reported' then
    raise exception '這筆預約目前不能評價';
  end if;
  new.family_id := auth.uid();
  new.companion_id := b.companion_id;
  update bookings set status = 'done' where id = b.id;
  return new;
end $$;
create trigger prepare_review before insert on public.reviews
  for each row execute function public.prepare_review();

-- ============ Row Level Security（誰可以看／改什麼） ============
alter table public.profiles enable row level security;
alter table public.companions enable row level security;
alter table public.companion_applications enable row level security;
alter table public.patients enable row level security;
alter table public.bookings enable row level security;
alter table public.visit_records enable row level security;
alter table public.reviews enable row level security;

create policy "本人或管理員可看 profile" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "本人可改 profile" on public.profiles for update
  using (id = auth.uid() or public.is_admin());

create policy "已核准的陪診師公開；本人與管理員可看全部" on public.companions for select
  using (status = 'approved' or id = auth.uid() or public.is_admin());
create policy "本人建立陪診師檔案" on public.companions for insert
  with check (id = auth.uid());
create policy "本人或管理員修改陪診師檔案" on public.companions for update
  using (id = auth.uid() or public.is_admin());

create policy "本人或管理員看申請資料" on public.companion_applications for select
  using (id = auth.uid() or public.is_admin());
create policy "本人送出申請" on public.companion_applications for insert
  with check (id = auth.uid());
create policy "本人或管理員修改申請" on public.companion_applications for update
  using (id = auth.uid() or public.is_admin());

create policy "就診人：家屬本人與負責陪診師可看" on public.patients for select
  using (owner_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.bookings b where b.patient_id = patients.id and b.companion_id = auth.uid()
      and b.status in ('pending', 'accepted', 'reported', 'done')));
create policy "家屬新增就診人" on public.patients for insert with check (owner_id = auth.uid());
create policy "家屬修改就診人" on public.patients for update using (owner_id = auth.uid());
create policy "家屬刪除就診人" on public.patients for delete using (owner_id = auth.uid());

create policy "預約雙方與管理員可看" on public.bookings for select
  using (family_id = auth.uid() or companion_id = auth.uid() or public.is_admin());
create policy "家屬新增預約" on public.bookings for insert with check (family_id = auth.uid());
-- 預約沒有 update policy：狀態只能用 set_booking_status() 改

create policy "預約雙方可看紀錄" on public.visit_records for select
  using (exists (select 1 from public.bookings b where b.id = booking_id
    and (b.family_id = auth.uid() or b.companion_id = auth.uid() or public.is_admin())));
-- 紀錄只能用 save_visit_record() 寫

create policy "評價公開" on public.reviews for select using (true);
create policy "家屬寫評價" on public.reviews for insert with check (family_id = auth.uid());

-- ============ 函式（前端呼叫） ============
-- 預約狀態變更：家屬可取消；陪診師可接受／婉拒
create function public.set_booking_status(p_booking bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  select * into b from bookings where id = p_booking for update;
  if b is null then raise exception '找不到預約'; end if;
  if p_status = 'cancelled' and b.family_id = auth.uid() and b.status in ('pending', 'accepted') then null;
  elsif p_status = 'cancelled' and b.companion_id = auth.uid() and b.status = 'accepted' then null;
  elsif p_status in ('accepted', 'declined') and b.companion_id = auth.uid() and b.status = 'pending' then null;
  elsif public.is_admin() then null;
  else raise exception '沒有權限或狀態不允許'; end if;
  update bookings set status = p_status where id = p_booking;
end $$;

-- 陪診師送出看診紀錄（送出後預約變成「紀錄已送達」）
create function public.save_visit_record(p_booking bigint, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  select * into b from bookings where id = p_booking;
  if b is null or b.companion_id <> auth.uid() or b.status not in ('accepted', 'reported') then
    raise exception '沒有權限或狀態不允許';
  end if;
  insert into visit_records (booking_id, doctor_summary, medication, watch_for, seek_care_if, next_visit, test_prep)
  values (p_booking, coalesce(p->>'doctor_summary', ''), coalesce(p->>'medication', ''), coalesce(p->>'watch_for', ''),
          coalesce(p->>'seek_care_if', ''), coalesce(p->>'next_visit', ''), coalesce(p->>'test_prep', ''))
  on conflict (booking_id) do update set doctor_summary = excluded.doctor_summary, medication = excluded.medication,
    watch_for = excluded.watch_for, seek_care_if = excluded.seek_care_if, next_visit = excluded.next_visit,
    test_prep = excluded.test_prep, updated_at = now();
  update bookings set status = 'reported' where id = p_booking and status = 'accepted';
end $$;

-- 某位陪診師已被預約的時段（不透露是誰預約）
create function public.busy_slots(p_companion uuid, p_from date, p_to date)
returns table (visit_date date, slot text)
language sql stable security definer set search_path = public as $$
  select visit_date, slot from bookings
  where companion_id = p_companion and visit_date between p_from and p_to
    and status in ('pending', 'accepted', 'reported', 'done');
$$;

-- 陪診師公開統計：平均評分、評價數、完成次數
create function public.companion_stats()
returns table (companion_id uuid, rating numeric, reviews bigint, done bigint)
language sql stable security definer set search_path = public as $$
  select c.id,
    (select round(avg(r.rating)::numeric, 1) from reviews r where r.companion_id = c.id),
    (select count(*) from reviews r where r.companion_id = c.id),
    (select count(*) from bookings b where b.companion_id = c.id and b.status = 'done')
  from companions c where c.status = 'approved';
$$;

-- 刪除自己的帳號（個資法：當事人可要求刪除）
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;

-- 只有登入的使用者能呼叫會改資料的函式
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.set_booking_status(bigint, text) from public, anon;
revoke execute on function public.save_visit_record(bigint, jsonb) from public, anon;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.set_booking_status(bigint, text) to authenticated;
grant execute on function public.save_visit_record(bigint, jsonb) to authenticated;

-- ============ 設定第一位管理員（把 Email 換成你的，註冊完再執行這一行） ============
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
