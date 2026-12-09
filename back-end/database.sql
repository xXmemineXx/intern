-- =====================================================================
--  Leave-permit database
--  Order: 0) reset  1) tables  2) functions  3) triggers
--  Run with:  psql -U your_user -d your_database -f schema.sql
-- =====================================================================


-- =====================================================================
-- 0. RESET (drops everything this script creates)
-- =====================================================================

-- Dropping the tables also drops their triggers, indexes and sequences
DROP TABLE IF EXISTS notification     CASCADE;
DROP TABLE IF EXISTS permit_documents CASCADE;
DROP TABLE IF EXISTS review           CASCADE;
DROP TABLE IF EXISTS permit           CASCADE;
DROP TABLE IF EXISTS requests         CASCADE;
DROP TABLE IF EXISTS users            CASCADE;
DROP TABLE IF EXISTS permit_type      CASCADE;
DROP TABLE IF EXISTS services         CASCADE;

DROP FUNCTION IF EXISTS get_subordinate_requests(uuid, varchar)    CASCADE;
DROP FUNCTION IF EXISTS get_subordinates(uuid)                     CASCADE;
-- old signatures (from the previous varchar version of this schema)
DROP FUNCTION IF EXISTS get_subordinate_requests(varchar, varchar) CASCADE;
DROP FUNCTION IF EXISTS get_subordinates(varchar)                  CASCADE;
DROP FUNCTION IF EXISTS apply_request()         CASCADE;
DROP FUNCTION IF EXISTS can_leave()             CASCADE;
DROP FUNCTION IF EXISTS deduct_balance()        CASCADE;
DROP FUNCTION IF EXISTS guard_user_insert()     CASCADE;
DROP FUNCTION IF EXISTS lock_data()             CASCADE;
DROP FUNCTION IF EXISTS lock_request()          CASCADE;
DROP FUNCTION IF EXISTS notify_applicant()      CASCADE;
DROP FUNCTION IF EXISTS notify_reviewer()       CASCADE;
DROP FUNCTION IF EXISTS notify_superior()       CASCADE;
DROP FUNCTION IF EXISTS report()                CASCADE;
DROP FUNCTION IF EXISTS set_default_balance()   CASCADE;
DROP FUNCTION IF EXISTS validate_request()      CASCADE;
DROP FUNCTION IF EXISTS wait_review()           CASCADE;


-- =====================================================================
-- 1. TABLES
-- =====================================================================

CREATE TABLE services (
    service_id       SERIAL PRIMARY KEY,
    service_initials VARCHAR(30) NOT NULL UNIQUE,
    description      TEXT DEFAULT ''
);

CREATE TABLE permit_type (
    type_id   SERIAL PRIMARY KEY,
    type_name VARCHAR(20) NOT NULL UNIQUE,
    min_day   INTEGER NOT NULL,
    max_day   INTEGER
);

CREATE TABLE users (
    id_              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    password_hash    VARCHAR(255) NOT NULL,
    name_            VARCHAR(20)  NOT NULL,
    firstname_       VARCHAR(30)  DEFAULT NULL,
    phone_           VARCHAR(13)  NOT NULL,
    mail_            VARCHAR(40)  DEFAULT '' UNIQUE,
    regime_          VARCHAR(10)  DEFAULT 'civil',
    service          INTEGER      NOT NULL REFERENCES services(service_id),
    poste            VARCHAR(20)  NOT NULL,
    decisional_power BOOLEAN      DEFAULT FALSE,
    superior_id      UUID         DEFAULT NULL REFERENCES users(id_),
    account_role     VARCHAR(20)  DEFAULT 'worker',
    account_status   VARCHAR(15)  DEFAULT 'validated',
    balance          JSONB,

    CONSTRAINT check_regime CHECK (regime_ IN ('civil', 'military')),
    CONSTRAINT check_role   CHECK (account_role IN ('worker', 'admin', 'rh')),
    CONSTRAINT check_status CHECK (account_status IN ('blocked', 'validated')),
    CONSTRAINT is_superior  CHECK (NOT (decisional_power = FALSE AND superior_id IS NULL))
);

CREATE TABLE permit (
    permit_id      SERIAL PRIMARY KEY,
    submit_date    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_DATE,
    special_permit BOOLEAN     NOT NULL DEFAULT FALSE,
    permit_type    INTEGER     NOT NULL REFERENCES permit_type(type_id),
    leave_start    DATE        NOT NULL,
    leave_duration INTEGER     NOT NULL,
    account_id     UUID        NOT NULL REFERENCES users(id_),
    permit_status  VARCHAR(10) NOT NULL DEFAULT 'waiting',

    CONSTRAINT valid_status CHECK (permit_status IN ('accordee', 'refusee', 'waiting'))
);

CREATE TABLE review (
    review_id SERIAL PRIMARY KEY,
    permit_id INTEGER     NOT NULL REFERENCES permit(permit_id),
    reviewer  UUID        NOT NULL REFERENCES users(id_),
    motif     TEXT        DEFAULT '',
    status    VARCHAR(15) NOT NULL DEFAULT 'waiting',

    CONSTRAINT valid_status CHECK (status IN ('positif', 'negatif', 'waiting'))
);

CREATE TABLE permit_documents (
    document_id   SERIAL PRIMARY KEY,
    permit        INTEGER      NOT NULL REFERENCES permit(permit_id),
    document_name VARCHAR(50)  DEFAULT '',
    storage_path  VARCHAR(200) NOT NULL
);

CREATE TABLE notification (
    notif_id   SERIAL PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users(id_),
    sender_id  UUID,
    notif_type VARCHAR(30) NOT NULL,
    permit     INTEGER REFERENCES permit(permit_id),
    message    TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at    TIMESTAMPTZ
);

CREATE INDEX idx_notif_unread ON notification (user_id) WHERE read_at IS NULL;

CREATE TABLE requests (
    request_id  SERIAL PRIMARY KEY,
    req_type    VARCHAR(20) NOT NULL,
    req_content JSONB       NOT NULL,
    submit_date DATE        NOT NULL DEFAULT CURRENT_DATE,
    status      VARCHAR(15) NOT NULL DEFAULT 'waiting',

    CONSTRAINT valid_status CHECK (status IN ('waiting', 'approved', 'declined')),
    CONSTRAINT valid_type   CHECK (req_type IN ('create_user', 'update_user', 'block_user', 'unblock_user'))
);


-- =====================================================================
-- 2. FUNCTIONS
-- =====================================================================

-- ---------- users ----------

-- Gives a new user a default leave balance (30 days civil / 45 military)
CREATE FUNCTION set_default_balance() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.balance IS NULL THEN
    NEW.balance := jsonb_build_object(
      extract(year FROM now())::int::text,
      CASE WHEN NEW.regime_ = 'civil' THEN 30 ELSE 45 END
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Accounts can only be created through an approved request
-- (the very first account is allowed, so you can bootstrap an admin)
CREATE FUNCTION guard_user_insert() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF COALESCE(current_setting('app.approving_request', true), 'off') = 'on' THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM users) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'accounts can only be created through an approved request';
END;
$$;

-- ---------- requests ----------

-- Checks a request before it is stored
CREATE FUNCTION validate_request() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid;
  f    text;
BEGIN
  -- a new account gets its UUID here if the request did not bring one
  IF NEW.req_type = 'create_user' AND NEW.req_content->>'id_' IS NULL THEN
    NEW.req_content := NEW.req_content || jsonb_build_object('id_', gen_random_uuid());
  END IF;

  v_id := (NEW.req_content->>'id_')::uuid;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'request content must contain "id_"';
  END IF;

  -- the service is an id referencing services(service_id)
  IF NEW.req_type IN ('create_user', 'update_user')
     AND NEW.req_content->>'service' IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM services
                    WHERE service_id = (NEW.req_content->>'service')::integer) THEN
      RAISE EXCEPTION 'service % does not exist', NEW.req_content->>'service';
    END IF;
  END IF;

  IF NEW.req_type = 'create_user' THEN
    FOREACH f IN ARRAY ARRAY['password_hash', 'name_', 'phone_', 'service', 'poste'] LOOP
      IF NEW.req_content->>f IS NULL THEN
        RAISE EXCEPTION 'account creation request is missing "%"', f;
      END IF;
    END LOOP;

    IF EXISTS (SELECT 1 FROM users WHERE id_ = v_id) THEN
      RAISE EXCEPTION 'user % already exists', v_id;
    END IF;
    IF EXISTS (SELECT 1 FROM requests
                WHERE req_type = 'create_user'
                  AND status = 'waiting'
                  AND req_content->>'id_' = v_id::text) THEN
      RAISE EXCEPTION 'a creation request for % is already waiting', v_id;
    END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM users WHERE id_ = v_id) THEN
      RAISE EXCEPTION 'user % not found', v_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Notifies the declared superior when a new account request lists them
CREATE FUNCTION notify_superior() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_superior uuid := (NEW.req_content->>'superior_id')::uuid;
BEGIN
  -- only notify if a superior was declared AND is already registered
  IF v_superior IS NOT NULL
     AND EXISTS (SELECT 1 FROM users WHERE id_ = v_superior) THEN
    INSERT INTO notification(user_id, notif_type, message, sender_id)
    VALUES (
      v_superior,
      'account_request',
      'A new account request for ' || (NEW.req_content->>'id_') || ' lists you as superior',
      (NEW.req_content->>'id_')::uuid
    );
  END IF;
  RETURN NEW;
END;
$$;

-- A processed request can no longer be modified (only its status may change once)
CREATE FUNCTION lock_request() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'waiting' THEN
    RAISE EXCEPTION 'request already processed';
  END IF;

  IF OLD.request_id  IS DISTINCT FROM NEW.request_id
  OR OLD.req_type    IS DISTINCT FROM NEW.req_type
  OR OLD.submit_date IS DISTINCT FROM NEW.submit_date THEN
    RAISE EXCEPTION 'attempt to change a read-only field';
  END IF;
  RETURN NEW;
END;
$$;

-- Executes an approved request (create / update / block / unblock a user)
CREATE FUNCTION apply_request() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  r jsonb := NEW.req_content;
BEGIN
  PERFORM set_config('app.approving_request', 'on', true);  -- transaction-local

  CASE NEW.req_type
    WHEN 'create_user' THEN
      INSERT INTO users (id_, password_hash, name_, firstname_, phone_, mail_, regime_,
                         service, poste, decisional_power, superior_id, account_role)
      VALUES (
        COALESCE((r->>'id_')::uuid, gen_random_uuid()),
        r->>'password_hash',
        r->>'name_',
        r->>'firstname_',
        r->>'phone_',
        COALESCE(r->>'mail_', ''),
        COALESCE(r->>'regime_', 'civil'),
        (r->>'service')::integer,
        r->>'poste',
        COALESCE((r->>'decisional_power')::boolean, false),
        (r->>'superior_id')::uuid,
        COALESCE(r->>'account_role', 'worker')
      );

    WHEN 'update_user' THEN
      UPDATE users SET
        password_hash    = COALESCE(r->>'password_hash', password_hash),
        name_            = COALESCE(r->>'name_', name_),
        firstname_       = COALESCE(r->>'firstname_', firstname_),
        phone_           = COALESCE(r->>'phone_', phone_),
        mail_            = COALESCE(r->>'mail_', mail_),
        regime_          = COALESCE(r->>'regime_', regime_),
        service          = COALESCE((r->>'service')::integer, service),
        poste            = COALESCE(r->>'poste', poste),
        decisional_power = COALESCE((r->>'decisional_power')::boolean, decisional_power),
        account_role     = COALESCE(r->>'account_role', account_role),
        -- explicit null in the request clears the superior
        superior_id      = CASE WHEN r ? 'superior_id' THEN (r->>'superior_id')::uuid ELSE superior_id END
      WHERE id_ = (r->>'id_')::uuid;

    WHEN 'block_user' THEN
      UPDATE users SET account_status = 'blocked'   WHERE id_ = (r->>'id_')::uuid;

    WHEN 'unblock_user' THEN
      UPDATE users SET account_status = 'validated' WHERE id_ = (r->>'id_')::uuid;
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user % not found', r->>'id_';
  END IF;

  PERFORM set_config('app.approving_request', 'off', true);
  RETURN NEW;
END;
$$;

-- ---------- permit ----------

-- Refuses a permit that exceeds the yearly allowance (30 civil / 45 military)
CREATE FUNCTION can_leave() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_limit int;
  v_taken int;
BEGIN
  IF NEW.special_permit THEN
    RETURN NEW;
  END IF;

  SELECT CASE WHEN regime_ = 'military' THEN 45 ELSE 30 END
    INTO v_limit
    FROM users WHERE id_ = NEW.account_id;

  SELECT COALESCE(SUM(leave_duration), 0) INTO v_taken
    FROM permit
   WHERE account_id = NEW.account_id
     AND NOT special_permit
     AND permit_status <> 'refusee'
     AND EXTRACT(YEAR FROM leave_start) = EXTRACT(YEAR FROM NEW.leave_start);

  IF v_taken + NEW.leave_duration > v_limit THEN
    RAISE EXCEPTION 'more leave than the % days allowed for this year (% already taken or pending)',
      v_limit, v_taken;
  END IF;
  RETURN NEW;
END;
$$;

-- Creates the first review for the applicant's superior when a permit is submitted
CREATE FUNCTION wait_review() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_superior uuid;
BEGIN
  SELECT superior_id INTO v_superior FROM users WHERE id_ = NEW.account_id;
  IF v_superior IS NOT NULL THEN
    INSERT INTO review(permit_id, reviewer) VALUES (NEW.permit_id, v_superior);
  END IF;
  RETURN NEW;
END;
$$;

-- Prevents overturning a decision or editing read-only fields of a permit
CREATE FUNCTION lock_data() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.permit_status IN ('accordee', 'refusee') AND OLD.permit_status <> NEW.permit_status THEN
    RAISE EXCEPTION 'cannot overturn a decision on a permit';
  END IF;

  IF OLD.permit_id      IS DISTINCT FROM NEW.permit_id
  OR OLD.submit_date    IS DISTINCT FROM NEW.submit_date
  OR OLD.special_permit IS DISTINCT FROM NEW.special_permit
  OR OLD.permit_type    IS DISTINCT FROM NEW.permit_type
  OR OLD.leave_start    IS DISTINCT FROM NEW.leave_start
  OR OLD.leave_duration IS DISTINCT FROM NEW.leave_duration
  OR OLD.account_id     IS DISTINCT FROM NEW.account_id THEN
    RAISE EXCEPTION 'attempt to change a read-only field';
  END IF;
  RETURN NEW;
END;
$$;

-- Takes the granted days out of the user's balance, oldest year first
CREATE FUNCTION deduct_balance() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_balance   jsonb;
  v_year      text;
  v_val       int;
  v_take      int;
  v_remaining int := NEW.leave_duration;
BEGIN
  SELECT balance INTO v_balance FROM users WHERE id_ = NEW.account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User % not found', NEW.account_id;
  END IF;

  FOR v_year, v_val IN
    SELECT key, value::int FROM jsonb_each_text(v_balance) ORDER BY key::int
  LOOP
    EXIT WHEN v_remaining <= 0;

    v_take      := LEAST(v_val, v_remaining);
    v_remaining := v_remaining - v_take;

    IF v_val = v_take THEN
      v_balance := v_balance - v_year;
    ELSE
      v_balance := jsonb_set(v_balance, ARRAY[v_year], to_jsonb(v_val - v_take));
    END IF;
  END LOOP;

  IF v_remaining > 0 THEN
    RAISE EXCEPTION 'Insufficient balance: % days missing', v_remaining;
  END IF;

  UPDATE users SET balance = v_balance WHERE id_ = NEW.account_id;
  RETURN NEW;
END;
$$;

-- Notifies the applicant once their permit is accepted or refused
CREATE FUNCTION notify_applicant() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO notification(user_id, sender_id, notif_type, permit, message)
  VALUES (
    NEW.account_id,
    (SELECT reviewer FROM review
      WHERE permit_id = NEW.permit_id
        AND status IN ('positif', 'negatif')
      ORDER BY review_id DESC
      LIMIT 1),
    'permit_' || NEW.permit_status,
    NEW.permit_id,
    'Your permit was ' || NEW.permit_status
  );
  RETURN NEW;
END;
$$;

-- ---------- review ----------

-- Notifies a reviewer that a permit is waiting for them
CREATE FUNCTION notify_reviewer() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO notification(user_id, sender_id, notif_type, permit, message)
  VALUES (
    NEW.reviewer,
    (SELECT account_id FROM permit WHERE permit_id = NEW.permit_id),
    'review_request',
    NEW.permit_id,
    'A permit is waiting for your review'
  );
  RETURN NEW;
END;
$$;

-- Handles a reviewer's decision: final answer if they have decisional power,
-- otherwise forwards the permit to their own superior
CREATE FUNCTION report() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_power    boolean;
  v_superior uuid;
BEGIN
  IF NEW.review_id <> OLD.review_id
  OR NEW.permit_id <> OLD.permit_id
  OR NEW.reviewer  <> OLD.reviewer THEN
    RAISE EXCEPTION 'attempt to change read-only fields';
  END IF;

  -- already decided: nothing may change, and nothing is forwarded twice
  IF OLD.status IN ('positif', 'negatif') THEN
    IF NEW.status <> OLD.status THEN
      RAISE EXCEPTION 'cannot change decision';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status NOT IN ('positif', 'negatif') THEN
    RAISE EXCEPTION 'invalid status was set';
  END IF;

  SELECT decisional_power, superior_id INTO v_power, v_superior
    FROM users WHERE id_ = OLD.reviewer;

  IF v_power THEN
    UPDATE permit
       SET permit_status = CASE NEW.status WHEN 'positif' THEN 'accordee' ELSE 'refusee' END
     WHERE permit_id = OLD.permit_id;
  ELSE
    INSERT INTO review(permit_id, reviewer) VALUES (OLD.permit_id, v_superior);
  END IF;
  RETURN NEW;
END;
$$;

-- ---------- query helpers ----------

-- Requests concerning the direct subordinates of p_superior (optionally filtered by status)
CREATE FUNCTION get_subordinate_requests(p_superior uuid, p_status varchar DEFAULT NULL)
RETURNS SETOF requests
LANGUAGE sql STABLE AS $$
  SELECT r.*
  FROM requests r
  LEFT JOIN users u ON u.id_ = (r.req_content->>'id_')::uuid
  WHERE (CASE WHEN r.req_type = 'create_user'
              THEN (r.req_content->>'superior_id')::uuid
              ELSE u.superior_id
         END) = p_superior
    AND (p_status IS NULL OR r.status = p_status)
  ORDER BY r.submit_date DESC, r.request_id DESC;
$$;

-- All direct and indirect subordinates of p_id, with their depth in the hierarchy
CREATE FUNCTION get_subordinates(p_id uuid)
RETURNS TABLE(id_ uuid, name_ varchar, firstname_ varchar, regime_ varchar,
              account_role varchar, service varchar, poste varchar,
              superior_id uuid, depth integer)
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE sub AS (
    SELECT u.id_, u.name_, u.firstname_, u.regime_, u.account_role,
           u.service, u.poste, u.superior_id,
           1 AS depth,
           ARRAY[p_id, u.id_]::uuid[] AS path
      FROM users u
     WHERE u.superior_id = p_id
       AND u.id_ <> p_id

    UNION ALL

    SELECT u.id_, u.name_, u.firstname_, u.regime_, u.account_role,
           u.service, u.poste, u.superior_id,
           s.depth + 1,
           s.path || u.id_
      FROM users u
      JOIN sub s ON u.superior_id = s.id_
     WHERE NOT (u.id_ = ANY (s.path))
  )
  SELECT s.id_, s.name_, s.firstname_, s.regime_, s.account_role,
         sv.service_initials, s.poste, s.superior_id, s.depth
    FROM sub s
    JOIN services sv ON sv.service_id = s.service
   ORDER BY s.depth, s.id_;
$$;


-- =====================================================================
-- 3. TRIGGERS
-- =====================================================================

-- ---------- users ----------
CREATE TRIGGER default_balance
  BEFORE INSERT ON users
  FOR EACH ROW EXECUTE FUNCTION set_default_balance();

CREATE TRIGGER only_via_request
  BEFORE INSERT ON users
  FOR EACH ROW EXECUTE FUNCTION guard_user_insert();

-- ---------- requests ----------
CREATE TRIGGER check_request
  BEFORE INSERT ON requests
  FOR EACH ROW EXECUTE FUNCTION validate_request();

CREATE TRIGGER notify_declared_superior
  AFTER INSERT ON requests
  FOR EACH ROW WHEN (NEW.req_type = 'create_user')
  EXECUTE FUNCTION notify_superior();

CREATE TRIGGER block_request_changes
  BEFORE UPDATE ON requests
  FOR EACH ROW EXECUTE FUNCTION lock_request();

CREATE TRIGGER process_request
  AFTER UPDATE ON requests
  FOR EACH ROW WHEN (OLD.status = 'waiting' AND NEW.status = 'approved')
  EXECUTE FUNCTION apply_request();

-- ---------- permit ----------
CREATE TRIGGER check_duration
  BEFORE INSERT ON permit
  FOR EACH ROW EXECUTE FUNCTION can_leave();

CREATE TRIGGER ask_permission
  AFTER INSERT ON permit
  FOR EACH ROW EXECUTE FUNCTION wait_review();

CREATE TRIGGER block_changes
  BEFORE UPDATE ON permit
  FOR EACH ROW EXECUTE FUNCTION lock_data();

CREATE TRIGGER notify_on_decision
  AFTER UPDATE ON permit
  FOR EACH ROW WHEN (OLD.permit_status = 'waiting' AND NEW.permit_status <> 'waiting')
  EXECUTE FUNCTION notify_applicant();

CREATE TRIGGER refresh_balance
  AFTER UPDATE ON permit
  FOR EACH ROW WHEN (OLD.permit_status = 'waiting'
                     AND NEW.permit_status = 'accordee'
                     AND NOT NEW.special_permit)
  EXECUTE FUNCTION deduct_balance();

-- ---------- review ----------
CREATE TRIGGER notify_on_review
  AFTER INSERT ON review
  FOR EACH ROW EXECUTE FUNCTION notify_reviewer();

CREATE TRIGGER report_permit
  AFTER UPDATE ON review
  FOR EACH ROW EXECUTE FUNCTION report();