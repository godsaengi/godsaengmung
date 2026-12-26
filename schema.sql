CREATE TABLE IF NOT EXISTS questions (
 id integer PRIMARY KEY CHECK(id>=0), topic text NOT NULL,
 prompt text NOT NULL UNIQUE, options jsonb NOT NULL CHECK(jsonb_typeof(options)='array' AND jsonb_array_length(options) BETWEEN 2 AND 4),
 answer integer NOT NULL CHECK(answer>=0 AND answer<jsonb_array_length(options)),
 explanation text NOT NULL, takeaway text NOT NULL, daily_date date UNIQUE
);
CREATE TABLE IF NOT EXISTS learners(id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS attempts(
 id uuid PRIMARY KEY, learner_id uuid NOT NULL REFERENCES learners ON DELETE CASCADE,
 question_id int NOT NULL REFERENCES questions, choice int NOT NULL CHECK(choice BETWEEN 0 AND 3),
 correct boolean NOT NULL, mode text NOT NULL CHECK(mode IN ('daily','free','challenge','wrong')),
 answered_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS recent ON attempts(learner_id,answered_at DESC);
CREATE TABLE IF NOT EXISTS progress(
 learner_id uuid PRIMARY KEY REFERENCES learners ON DELETE CASCADE,
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'), updated_at timestamptz NOT NULL DEFAULT now()
);
