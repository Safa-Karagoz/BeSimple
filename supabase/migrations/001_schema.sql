CREATE TABLE IF NOT EXISTS queues (
  id         text        PRIMARY KEY,
  name       text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submissions (
  id               text        PRIMARY KEY,
  queue_id         text        NOT NULL REFERENCES queues(id),
  labeling_task_id text,
  raw_json         jsonb       NOT NULL,
  created_at       timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id text        NOT NULL REFERENCES submissions(id),
  queue_id      text        NOT NULL REFERENCES queues(id),
  template_id   text        NOT NULL,
  question_type text        NOT NULL,
  question_text text        NOT NULL,
  answer        jsonb       NOT NULL,
  rev           integer     NOT NULL DEFAULT 1,
  UNIQUE (submission_id, template_id)
);

CREATE TABLE IF NOT EXISTS judges (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text        NOT NULL,
  system_prompt text        NOT NULL,
  provider      text        NOT NULL CHECK (provider IN ('openai', 'anthropic', 'google')),
  model         text        NOT NULL,
  is_active     boolean     NOT NULL DEFAULT true,
  prompt_fields jsonb       NOT NULL DEFAULT '["questionText", "questionType", "answer", "revision"]',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS judge_assignments (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_id    text        NOT NULL REFERENCES queues(id),
  template_id text        NOT NULL,
  judge_id    uuid        NOT NULL REFERENCES judges(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (queue_id, template_id, judge_id)
);

CREATE TABLE IF NOT EXISTS evaluation_runs (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_id        text        NOT NULL REFERENCES queues(id),
  status          text        NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'cancelled')),
  planned_count   integer     NOT NULL DEFAULT 0,
  completed_count integer     NOT NULL DEFAULT 0,
  failed_count    integer     NOT NULL DEFAULT 0,
  started_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz
);

CREATE TABLE IF NOT EXISTS evaluations (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id       uuid        NOT NULL REFERENCES evaluation_runs(id),
  question_id  uuid        NOT NULL REFERENCES questions(id),
  judge_id     uuid        NOT NULL REFERENCES judges(id),
  verdict      text        CHECK (verdict IN ('pass', 'fail', 'inconclusive')),
  reasoning    text,
  raw_response jsonb,
  error        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- B. Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_submissions_queue_id            ON submissions(queue_id);
CREATE INDEX IF NOT EXISTS idx_questions_submission_id         ON questions(submission_id);
CREATE INDEX IF NOT EXISTS idx_questions_queue_id              ON questions(queue_id);
CREATE INDEX IF NOT EXISTS idx_judge_assignments_queue_template ON judge_assignments(queue_id, template_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_run_id              ON evaluations(run_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_judge_id            ON evaluations(judge_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_verdict             ON evaluations(verdict);

-- C. Trigger — auto-update judges.updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_judges_updated_at ON judges;
CREATE TRIGGER trigger_judges_updated_at
  BEFORE UPDATE ON judges
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- D. RPC 
-- ============================================================

CREATE OR REPLACE FUNCTION ingest_submissions(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  sub         jsonb;
  q           jsonb;
  ans         jsonb;
  q_id        text;
  s_id        text;
  t_id        text;
  sub_count       int := 0;
  sub_new_count   int := 0;
  q_count         int := 0;
  q_new_count     int := 0;
  queue_ids       text[] := '{}';
  is_new          boolean;
BEGIN
  FOR sub IN SELECT jsonb_array_elements(payload)
  LOOP
    q_id := sub->>'queueId';
    s_id := sub->>'id';

    -- Track distinct queue IDs
    IF NOT q_id = ANY(queue_ids) THEN
      queue_ids := array_append(queue_ids, q_id);
    END IF;

    -- Upsert queue
    INSERT INTO queues (id, name)
    VALUES (q_id, q_id)
    ON CONFLICT (id) DO NOTHING;

    -- Check if submission exists
    SELECT NOT EXISTS(SELECT 1 FROM submissions WHERE id = s_id) INTO is_new;

    -- Upsert submission
    INSERT INTO submissions (id, queue_id, labeling_task_id, raw_json, created_at)
    VALUES (
      s_id,
      q_id,
      sub->>'labelingTaskId',
      sub,
      to_timestamp((sub->>'createdAt')::bigint / 1000.0)
    )
    ON CONFLICT (id) DO UPDATE SET
      raw_json         = EXCLUDED.raw_json,
      labeling_task_id = EXCLUDED.labeling_task_id;
    sub_count := sub_count + 1;
    IF is_new THEN sub_new_count := sub_new_count + 1; END IF;

    -- Upsert questions
    FOR q IN SELECT jsonb_array_elements(sub->'questions')
    LOOP
      t_id := q->'data'->>'id';
      ans  := sub->'answers'->t_id;

      -- Check if question exists
      SELECT NOT EXISTS(SELECT 1 FROM questions WHERE submission_id = s_id AND template_id = t_id) INTO is_new;

      INSERT INTO questions (submission_id, queue_id, template_id, question_type, question_text, answer, rev)
      VALUES (
        s_id,
        q_id,
        t_id,
        q->'data'->>'questionType',
        q->'data'->>'questionText',
        COALESCE(ans, '{}'),
        COALESCE((q->>'rev')::int, 1)
      )
      ON CONFLICT (submission_id, template_id) DO UPDATE SET
        question_type = EXCLUDED.question_type,
        question_text = EXCLUDED.question_text,
        answer        = EXCLUDED.answer,
        rev           = EXCLUDED.rev;
      q_count := q_count + 1;
      IF is_new THEN q_new_count := q_new_count + 1; END IF;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'queues',            array_length(queue_ids, 1),
    'submissions',       sub_count,
    'submissions_new',   sub_new_count,
    'submissions_updated', sub_count - sub_new_count,
    'questions',         q_count,
    'questions_new',     q_new_count,
    'questions_updated', q_count - q_new_count
  );
END;
$$;

-- E. Row Level Security 
-- ============================================================

ALTER TABLE queues             ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE judges             ENABLE ROW LEVEL SECURITY;
ALTER TABLE judge_assignments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_runs    ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluations        ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['queues','submissions','questions','judges','judge_assignments','evaluation_runs','evaluations']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS allow_all ON %I', t);
    EXECUTE format('CREATE POLICY allow_all ON %I FOR ALL USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
