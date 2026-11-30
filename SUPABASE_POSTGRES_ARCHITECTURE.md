# Fluentra — Scalable PostgreSQL & Supabase Architecture Blueprint

This technical specification outlines the production architecture for **Fluentra**, detailing the integration of **Supabase PostgreSQL**, connection pooling, indexing strategies, Row Level Security (RLS), object storage, CDN static caching, and automated resource monitoring.

---

## 1. Scalable Infrastructure Architecture

### A. Managed PostgreSQL Database (Supabase)
Fluentra utilizes Supabase as its managed relational database provider.
- **Engine**: PostgreSQL (v15+) with automatic scaling, point-in-time recovery (PITR), and daily automated backups.
- **Connection Pooling**: PgBouncer integration in transaction mode (`port 6543`) to handle high concurrent client connections efficiently without exhausting backend database workers.
- **Replication**: Read replicas deployed across edge zones for ultra-low latency data retrieval.

### B. Scalable Application Hosting & CDN
- **Frontend & Serverless Hosting**: Deployed on globally distributed Edge/Cloud infrastructure with auto-scaling container instances.
- **Static Asset Delivery**: Global Content Delivery Network (CDN) caching immutable JS, CSS, and media bundles with aggressive cache headers (`Cache-Control: public, max-age=31536000, immutable`).

### C. Dedicated Object Storage (Supabase Storage)
Audio recordings, reading passages, teacher-uploaded listening tracks, and document attachments are stored in dedicated Supabase Storage buckets:
- `audio-materials`: MP3, WAV, and WebM files for listening lessons and pronunciation practice.
- `reading-documents`: PDF and structured text resources for critical reading modules.
- `student-submissions`: Audio and document uploads from student assignments.
- **Access Control**: Signed URLs with expiration tokens and bucket-level security policies enforcing authorized read/write permissions.

---

## 2. Relational Database Schema & PostgreSQL DDL

```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Users Table
create table public.users (
    id uuid primary key default uuid_generate_v4(),
    email text unique not null,
    display_name text not null,
    role text not null check (role in ('student', 'teacher')),
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Student Profiles
create table public.student_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    cefr_level text not null check (cefr_level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
    total_xp integer default 0 not null,
    daily_streak integer default 0 not null,
    last_active_date text,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Lessons Table
create table public.lessons (
    id uuid primary key default uuid_generate_v4(),
    title text not null,
    description text not null,
    skill_category text not null check (skill_category in ('listening', 'speaking', 'writing', 'reading', 'grammar')),
    cefr_level text not null,
    content jsonb not null default '{}'::jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Student Progress
create table public.student_progress (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references public.users(id) on delete cascade not null,
    lesson_id uuid references public.lessons(id) on delete cascade not null,
    completed boolean default false not null,
    score integer default 0 not null,
    stats jsonb default '{}'::jsonb,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    unique(user_id, lesson_id)
);

-- 5. Assignments
create table public.assignments (
    id uuid primary key default uuid_generate_v4(),
    title text not null,
    description text not null,
    target_user_id uuid references public.users(id) on delete cascade, -- null means assigned to all
    due_date text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. Submissions
create table public.submissions (
    id uuid primary key default uuid_generate_v4(),
    assignment_id uuid references public.assignments(id) on delete cascade not null,
    user_id uuid references public.users(id) on delete cascade not null,
    content text not null,
    audio_url text,
    status text not null check (status in ('submitted', 'graded')) default 'submitted',
    submitted_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 7. Teacher Feedback
create table public.teacher_feedback (
    id uuid primary key default uuid_generate_v4(),
    submission_id uuid references public.submissions(id) on delete cascade not null,
    teacher_id uuid references public.users(id) on delete cascade not null,
    comments text not null,
    grade text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
```

---

## 3. Database Optimization & Indexing Strategy

To maintain sub-50ms query execution times under heavy concurrent loads, appropriate B-tree and GIN indexes are created on frequently queried foreign keys and status columns:

```sql
-- Indexes for performance optimization
create index idx_student_progress_user_id on public.student_progress(user_id);
create index idx_student_progress_lesson_id on public.student_progress(lesson_id);
create index idx_lessons_skill_cefr on public.lessons(skill_category, cefr_level);
create index idx_submissions_user_id on public.submissions(user_id);
create index idx_assignments_target_user on public.assignments(target_user_id);
create index idx_teacher_feedback_submission on public.teacher_feedback(submission_id);
create index idx_users_email on public.users(email);
```

### Pagination & Query Optimization
- Large datasets (such as submissions and progress logs) implement server-side cursor pagination (`LIMIT` and `OFFSET` or keyset pagination `WHERE id > last_id LIMIT 20`).
- Unnecessary database round-trips are eliminated by utilizing PostgreSQL JOINs and JSONB aggregation.

---

## 4. Row Level Security (RLS) Policies

Row Level Security is enabled on every table to guarantee strict data isolation:

```sql
-- Enable RLS on all tables
alter table public.users enable row level security;
alter table public.student_profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.student_progress enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.teacher_feedback enable row level security;

-- Students can read their own user record; teachers can read all
create policy "Users can view own profile or teachers view all"
    on public.users for select
    using (auth.uid() = id or exists (select 1 from public.users where id = auth.uid() and role = 'teacher'));

-- Students can only access their own profile
create policy "Students access own profile"
    on public.student_profiles for all
    using (user_id = auth.uid() or exists (select 1 from public.users where id = auth.uid() and role = 'teacher'));

-- Lessons are readable by all authenticated users
create policy "Authenticated users read lessons"
    on public.lessons for select
    to authenticated
    using (true);

-- Student progress restricted to owner or teacher
create policy "Student progress privacy"
    on public.student_progress for all
    using (user_id = auth.uid() or exists (select 1 from public.users where id = auth.uid() and role = 'teacher'));

-- Submissions restricted to owner or teacher
create policy "Submissions privacy"
    on public.submissions for all
    using (user_id = auth.uid() or exists (select 1 from public.users where id = auth.uid() and role = 'teacher'));
```

---

## 5. Automated Backups & Storage Monitoring

- **Automated Backups**: Supabase performs daily full database backups accompanied by continuous WAL (Write-Ahead Log) archiving for point-in-time recovery (PITR) up to 30 days.
- **Resource Monitoring**: Prometheus & Grafana telemetry integrated via Supabase Dashboard monitors CPU utilization, active connection pools, disk I/O, and storage bucket quotas in real time.
