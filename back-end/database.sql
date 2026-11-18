-- =====================================================================
-- RESET (CASCADE also drops every trigger attached to these tables)
-- =====================================================================
DROP TABLE IF EXISTS requests         CASCADE;
DROP TABLE IF EXISTS review           CASCADE;
DROP TABLE IF EXISTS permit_documents CASCADE;
DROP TABLE IF EXISTS permit           CASCADE;
DROP TABLE IF EXISTS permit_type      CASCADE;
DROP TABLE IF EXISTS users            CASCADE;
DROP TABLE IF EXISTS notification     CASCADE;

-- =====================================================================
-- TABLES
-- users only ever contains registered accounts: pending accounts live
-- in "requests" until approved, so 'pending' is no longer a status.
-- =====================================================================
CREATE TABLE users (
  id_              varchar(20)  PRIMARY KEY,
  password_hash    varchar(255) NOT NULL,
  name_            varchar(20)  NOT NULL,
  firstname_       varchar(30)  DEFAULT NULL,
  phone_           varchar(13)  NOT NULL,
  mail_            varchar(40)  DEFAULT '',
  regime_          varchar(10)  DEFAULT 'civil',
  service          varchar(40)  NOT NULL,
  poste            varchar(20)  NOT NULL,
  decisional_power boolean      DEFAULT false,
  superior_id      varchar(20)  REFERENCES users(id_) DEFAULT NULL,
  account_role     varchar(20)  DEFAULT 'worker',
  account_status   varchar(15)  DEFAULT 'validated',
  balance          jsonb,

  CONSTRAINT check_status CHECK (account_status IN ('blocked', 'validated')),
  CONSTRAINT check_role   CHECK (account_role   IN ('worker', 'admin', 'rh')),
  CONSTRAINT check_regime CHECK (regime_        IN ('civil', 'military')),
  CONSTRAINT is_superior  CHECK (NOT (decisional_power = false AND superior_id IS NULL))
);

CREATE TABLE permit_type (
  type_id   serial      PRIMARY KEY,
  type_name varchar(20) UNIQUE NOT NULL,
  min_day   integer     NOT NULL,
  max_day   integer
);

CREATE TABLE permit (
  permit_id      serial      PRIMARY KEY,
  submit_date    date        DEFAULT current_date NOT NULL,
  special_permit boolean     DEFAULT false NOT NULL,
  permit_type    integer     REFERENCES permit_type(type_id) NOT NULL,
  leave_start    date        NOT NULL,
  leave_duration integer     NOT NULL,
  account_id     varchar(20) REFERENCES users(id_) NOT NULL,
  permit_status  varchar(10) DEFAULT 'waiting' NOT NULL,

  CONSTRAINT valid_status CHECK (permit_status IN ('accordee', 'refusee', 'waiting'))
);

CREATE TABLE permit_documents (
  document_id   serial       PRIMARY KEY,
  permit        integer      REFERENCES permit(permit_id) NOT NULL,
  document_name varchar(50)  DEFAULT '',
  storage_path  varchar(200) NOT NULL
);

CREATE TABLE review (
  review_id serial      PRIMARY KEY,
  permit    integer     REFERENCES permit(permit_id) NOT NULL,
  reviewer  varchar(20) REFERENCES users(id_) NOT NULL,
  motif     text        DEFAULT '',
  status    varchar(15) DEFAULT 'waiting' NOT NULL,

  CONSTRAINT valid_status CHECK (status IN ('positif', 'negatif', 'waiting'))
);

CREATE TABLE notification (
  notif_id   serial       PRIMARY KEY,
  user_id    varchar(20)  REFERENCES users(id_) NOT NULL,
  kind       varchar(30)  NOT NULL,          -- 'review_request', 'permit_accordee', ...
  permit     integer      REFERENCES permit(permit_id),
  message    text         DEFAULT '',
  created_at timestamptz  DEFAULT now() NOT NULL,
  read_at    timestamptz                      -- NULL = unread
);

CREATE INDEX idx_notif_unread ON notification (user_id) WHERE read_at IS NULL;

-- req_content examples:
--   create_user  : {"id_":"jdoe","password_hash":"...","name_":"Doe","phone_":"0341234567",
--                   "service":"DSI","poste":"dev","regime_":"civil","decisional_power":false,
--                   "superior_id":"boss1"}
--   update_user  : {"id_":"jdoe","poste":"lead","superior_id":"boss2"}   (only the fields to change)
--   block_user   : {"id_":"jdoe"}
--   unblock_user : {"id_":"jdoe"}
CREATE TABLE requests (
  request_id  serial      PRIMARY KEY,
  req_type    varchar(20) NOT NULL,
  req_content jsonb       NOT NULL,
  submit_date date        DEFAULT current_date NOT NULL,
  status      varchar(15) DEFAULT 'waiting' NOT NULL,

  CONSTRAINT valid_type   CHECK (req_type IN ('create_user', 'update_user', 'block_user', 'unblock_user')),
  CONSTRAINT valid_status CHECK (status   IN ('waiting', 'approved', 'declined'))
);

-- =====================================================================
-- USERS : default balance (30 days civil / 45 days military)
-- =====================================================================
CREATE OR REPLACE FUNCTION set_default_balance()
RETURNS trigger AS $$
BEGIN
  IF NEW.balance IS NULL THEN
    NEW.balance := jsonb_build_object(
      extract(year FROM now())::int::text,
      CASE WHEN NEW.regime_ = 'civil' THEN 30 ELSE 45 END
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER default_balance
BEFORE INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION set_default_balance();

-- =====================================================================
-- USERS : only an approved request may create an account.
-- apply_request() raises a transaction-local flag around its INSERT.
-- The very first account (empty table) is allowed so the system can be
-- bootstrapped with an admin who has decisional_power.
-- =====================================================================
CREATE OR REPLACE FUNCTION guard_user_insert()
RETURNS trigger AS $$
BEGIN
  IF COALESCE(current_setting('app.approving_request', true), 'off') = 'on' THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM users) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'accounts can only be created through an approved request';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER only_via_request
BEFORE INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION guard_user_insert();

-- =====================================================================
-- PERMIT : yearly limit check (special permits are exempt)
-- Counts waiting + accepted permits only; refused ones do not count.
-- =====================================================================
CREATE OR REPLACE FUNCTION can_leave()
RETURNS trigger AS $$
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
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_duration
BEFORE INSERT ON permit
FOR EACH ROW
EXECUTE FUNCTION can_leave();

-- =====================================================================
-- PERMIT : open the first review with the user's superior
-- =====================================================================
CREATE OR REPLACE FUNCTION wait_review()
RETURNS trigger AS $$
DECLARE
  v_superior varchar(20);
BEGIN
  SELECT superior_id INTO v_superior FROM users WHERE id_ = NEW.account_id;
  IF v_superior IS NOT NULL THEN
    INSERT INTO review(permit, reviewer) VALUES (NEW.permit_id, v_superior);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ask_permission
AFTER INSERT ON permit
FOR EACH ROW
EXECUTE FUNCTION wait_review();

-- =====================================================================
-- PERMIT : protect decided/read-only data
-- =====================================================================
CREATE OR REPLACE FUNCTION lock_data()
RETURNS trigger AS $$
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
$$ LANGUAGE plpgsql;

CREATE TRIGGER block_changes
BEFORE UPDATE ON permit
FOR EACH ROW
EXECUTE FUNCTION lock_data();

-- =====================================================================
-- PERMIT : deduct balance once accepted (oldest year first)
-- Special permits never touch the balance.
-- =====================================================================
CREATE OR REPLACE FUNCTION deduct_balance()
RETURNS trigger AS $$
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
$$ LANGUAGE plpgsql;

CREATE TRIGGER refresh_balance
AFTER UPDATE ON permit
FOR EACH ROW
WHEN (OLD.permit_status = 'waiting'
      AND NEW.permit_status = 'accordee'
      AND NOT NEW.special_permit)
EXECUTE FUNCTION deduct_balance();

-- =====================================================================
-- REVIEW : a decision either settles the permit (decisional reviewer)
-- or is forwarded to the reviewer's superior.
-- =====================================================================
CREATE OR REPLACE FUNCTION report()
RETURNS trigger AS $$
DECLARE
  v_power    boolean;
  v_superior varchar(20);
BEGIN
  IF NEW.review_id <> OLD.review_id
  OR NEW.permit    <> OLD.permit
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
     WHERE permit_id = OLD.permit;
  ELSE
    INSERT INTO review(permit, reviewer) VALUES (OLD.permit, v_superior);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER report_permit
AFTER UPDATE ON review
FOR EACH ROW
EXECUTE FUNCTION report();

-- =====================================================================
-- REQUESTS : validate content when a request is submitted
-- =====================================================================
CREATE OR REPLACE FUNCTION validate_request()
RETURNS trigger AS $$
DECLARE
  v_id text := NEW.req_content->>'id_';
  f    text;
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'request content must contain "id_"';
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
                  AND req_content->>'id_' = v_id) THEN
      RAISE EXCEPTION 'a creation request for % is already waiting', v_id;
    END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM users WHERE id_ = v_id) THEN
      RAISE EXCEPTION 'user % not found', v_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_request
BEFORE INSERT ON requests
FOR EACH ROW
EXECUTE FUNCTION validate_request();

-- =====================================================================
-- REQUESTS : a processed request is frozen, content is read-only
-- =====================================================================
CREATE OR REPLACE FUNCTION lock_request()
RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'waiting' THEN
    RAISE EXCEPTION 'request already processed';
  END IF;

  IF OLD.request_id  IS DISTINCT FROM NEW.request_id
  OR OLD.req_type    IS DISTINCT FROM NEW.req_type
  OR OLD.req_content IS DISTINCT FROM NEW.req_content
  OR OLD.submit_date IS DISTINCT FROM NEW.submit_date THEN
    RAISE EXCEPTION 'attempt to change a read-only field';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER block_request_changes
BEFORE UPDATE ON requests
FOR EACH ROW
EXECUTE FUNCTION lock_request();

-- =====================================================================
-- REQUESTS : apply the request to the users table once approved.
-- Any constraint failure (e.g. is_superior) rolls the approval back.
-- =====================================================================
CREATE OR REPLACE FUNCTION apply_request()
RETURNS trigger AS $$
DECLARE
  r jsonb := NEW.req_content;
BEGIN
  PERFORM set_config('app.approving_request', 'on', true);  -- transaction-local

  CASE NEW.req_type
    WHEN 'create_user' THEN
      INSERT INTO users (id_, password_hash, name_, firstname_, phone_, mail_, regime_,
                         service, poste, decisional_power, superior_id, account_role)
      VALUES (
        r->>'id_',
        r->>'password_hash',
        r->>'name_',
        r->>'firstname_',
        r->>'phone_',
        COALESCE(r->>'mail_', ''),
        COALESCE(r->>'regime_', 'civil'),
        r->>'service',
        r->>'poste',
        COALESCE((r->>'decisional_power')::boolean, false),
        r->>'superior_id',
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
        service          = COALESCE(r->>'service', service),
        poste            = COALESCE(r->>'poste', poste),
        decisional_power = COALESCE((r->>'decisional_power')::boolean, decisional_power),
        account_role     = COALESCE(r->>'account_role', account_role),
        -- explicit null in the request clears the superior
        superior_id      = CASE WHEN r ? 'superior_id' THEN r->>'superior_id' ELSE superior_id END
      WHERE id_ = r->>'id_';

    WHEN 'block_user' THEN
      UPDATE users SET account_status = 'blocked'   WHERE id_ = r->>'id_';

    WHEN 'unblock_user' THEN
      UPDATE users SET account_status = 'validated' WHERE id_ = r->>'id_';
  END CASE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user % not found', r->>'id_';
  END IF;

  PERFORM set_config('app.approving_request', 'off', true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER process_request
AFTER UPDATE ON requests
FOR EACH ROW
WHEN (OLD.status = 'waiting' AND NEW.status = 'approved')
EXECUTE FUNCTION apply_request();

-- =====================================================================
-- HIERARCHY : every direct and indirect subordinate of a user
-- (subordinates, their subordinates, ...). depth 1 = direct reports.
-- The path array protects against loops (A -> B -> A) in bad data.
--   SELECT * FROM get_subordinates('jdoe');
-- =====================================================================
CREATE OR REPLACE FUNCTION get_subordinates(p_id varchar)
RETURNS TABLE (
  id_         varchar,
  name_       varchar,
  firstname_  varchar,
  service     varchar,
  poste       varchar,
  superior_id varchar,
  depth       int
) AS $$
  WITH RECURSIVE sub AS (
    SELECT u.id_, u.name_, u.firstname_, u.service, u.poste, u.superior_id,
           1 AS depth,
           ARRAY[p_id, u.id_]::varchar[] AS path
      FROM users u
     WHERE u.superior_id = p_id
       AND u.id_ <> p_id

    UNION ALL

    SELECT u.id_, u.name_, u.firstname_, u.service, u.poste, u.superior_id,
           s.depth + 1,
           s.path || u.id_::varchar
      FROM users u
      JOIN sub s ON u.superior_id = s.id_
     WHERE NOT (u.id_ = ANY (s.path))
  )
  SELECT id_, name_, firstname_, service, poste, superior_id, depth
    FROM sub
   ORDER BY depth, id_;
$$ LANGUAGE sql STABLE;

--===========================================================================
-- NOTIFICATIONS
--===========================================================================
-- a reviewer receives a permit to review
CREATE OR REPLACE FUNCTION notify_reviewer() RETURNS trigger AS $$
BEGIN
  INSERT INTO notification(user_id, kind, permit, message)
  VALUES (NEW.reviewer, 'review_request', NEW.permit, 'A permit is waiting for your review');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notify_on_review
AFTER INSERT ON review
FOR EACH ROW EXECUTE FUNCTION notify_reviewer();

-- the applicant learns the final decision
CREATE OR REPLACE FUNCTION notify_applicant() RETURNS trigger AS $$
BEGIN
  INSERT INTO notification(user_id, kind, permit, message)
  VALUES (NEW.account_id, 'permit_' || NEW.permit_status, NEW.permit_id,
          'Your permit was ' || NEW.permit_status);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notify_on_decision
AFTER UPDATE ON permit
FOR EACH ROW
WHEN (OLD.permit_status = 'waiting' AND NEW.permit_status <> 'waiting')
EXECUTE FUNCTION notify_applicant();