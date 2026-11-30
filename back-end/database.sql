--
-- PostgreSQL database dump
--

\restrict sTDcH8EkUfv3xQxSYmaE7bvMgBTfwS9oQcZ8EqND91n8VtLAGJhosB4OmzWd5UJ

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: apply_request(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.apply_request() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
        (r->>'service')::integer,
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
        service          = COALESCE((r->>'service')::integer, service),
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
$$;


--
-- Name: can_leave(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_leave() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: deduct_balance(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.deduct_balance() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: get_subordinates(character varying); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_subordinates(p_id character varying) RETURNS TABLE(id_ character varying, name_ character varying, firstname_ character varying, regime_ character varying, account_role character varying, service character varying, poste character varying, superior_id character varying, depth integer)
    LANGUAGE sql STABLE
    AS $$
  WITH RECURSIVE sub AS (
    SELECT u.id_, u.name_, u.firstname_, u.regime_, u.account_role,
           u.service, u.poste, u.superior_id,
           1 AS depth,
           ARRAY[p_id, u.id_]::varchar[] AS path
      FROM users u
     WHERE u.superior_id = p_id
       AND u.id_ <> p_id

    UNION ALL

    SELECT u.id_, u.name_, u.firstname_, u.regime_, u.account_role,
           u.service, u.poste, u.superior_id,
           s.depth + 1,
           s.path || u.id_::varchar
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


--
-- Name: guard_user_insert(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_user_insert() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: lock_data(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lock_data() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: lock_request(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lock_request() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: notify_applicant(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_applicant() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  INSERT INTO notification(user_id, sender_id, notif_type, permit, message)
  VALUES (
    NEW.account_id,
    (SELECT reviewer FROM review
      WHERE permit = NEW.permit_id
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


--
-- Name: notify_reviewer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_reviewer() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  INSERT INTO notification(user_id, sender_id, notif_type, permit, message)
  VALUES (
    NEW.reviewer,
    (SELECT account_id FROM permit WHERE permit_id = NEW.permit),
    'review_request',
    NEW.permit,
    'A permit is waiting for your review'
  );
  RETURN NEW;
END;
$$;


--
-- Name: notify_superior(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_superior() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_superior text := NEW.req_content->>'superior_id';
BEGIN
  -- only notify if a superior was declared AND is already registered
  IF v_superior IS NOT NULL
     AND EXISTS (SELECT 1 FROM users WHERE id_ = v_superior) THEN
    INSERT INTO notification(user_id, notif_type, message, sender_id)
    VALUES (
      v_superior,
      'account_request',
      'A new account request for ' || (NEW.req_content->>'id_') || ' lists you as superior',
      (NEW.req_content->>'id_')
    );
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: report(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.report() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: set_default_balance(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_default_balance() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validate_request(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_request() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_id text := NEW.req_content->>'id_';
  f    text;
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'request content must contain "id_"';
  END IF;

  -- the service is now an id referencing services(service_id)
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
$$;


--
-- Name: wait_review(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.wait_review() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_superior varchar(20);
BEGIN
  SELECT superior_id INTO v_superior FROM users WHERE id_ = NEW.account_id;
  IF v_superior IS NOT NULL THEN
    INSERT INTO review(permit, reviewer) VALUES (NEW.permit_id, v_superior);
  END IF;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: notification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification (
    notif_id integer NOT NULL,
    user_id character varying(20) NOT NULL,
    sender_id character varying(20),
    notif_type character varying(30) NOT NULL,
    permit integer,
    message text DEFAULT ''::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    read_at timestamp with time zone
);


--
-- Name: notification_notif_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notification_notif_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notification_notif_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notification_notif_id_seq OWNED BY public.notification.notif_id;


--
-- Name: permit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permit (
    permit_id integer NOT NULL,
    submit_date date DEFAULT CURRENT_DATE NOT NULL,
    special_permit boolean DEFAULT false NOT NULL,
    permit_type integer NOT NULL,
    leave_start date NOT NULL,
    leave_duration integer NOT NULL,
    account_id character varying(20) NOT NULL,
    permit_status character varying(10) DEFAULT 'waiting'::character varying NOT NULL,
    CONSTRAINT valid_status CHECK (((permit_status)::text = ANY ((ARRAY['accordee'::character varying, 'refusee'::character varying, 'waiting'::character varying])::text[])))
);


--
-- Name: permit_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permit_documents (
    document_id integer NOT NULL,
    permit integer NOT NULL,
    document_name character varying(50) DEFAULT ''::character varying,
    storage_path character varying(200) NOT NULL
);


--
-- Name: permit_documents_document_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permit_documents_document_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permit_documents_document_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permit_documents_document_id_seq OWNED BY public.permit_documents.document_id;


--
-- Name: permit_permit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permit_permit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permit_permit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permit_permit_id_seq OWNED BY public.permit.permit_id;


--
-- Name: permit_type; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permit_type (
    type_id integer NOT NULL,
    type_name character varying(20) NOT NULL,
    min_day integer NOT NULL,
    max_day integer
);


--
-- Name: permit_type_type_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permit_type_type_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permit_type_type_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permit_type_type_id_seq OWNED BY public.permit_type.type_id;


--
-- Name: requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.requests (
    request_id integer NOT NULL,
    req_type character varying(20) NOT NULL,
    req_content jsonb NOT NULL,
    submit_date date DEFAULT CURRENT_DATE NOT NULL,
    status character varying(15) DEFAULT 'waiting'::character varying NOT NULL,
    CONSTRAINT valid_status CHECK (((status)::text = ANY ((ARRAY['waiting'::character varying, 'approved'::character varying, 'declined'::character varying])::text[]))),
    CONSTRAINT valid_type CHECK (((req_type)::text = ANY ((ARRAY['create_user'::character varying, 'update_user'::character varying, 'block_user'::character varying, 'unblock_user'::character varying])::text[])))
);


--
-- Name: requests_request_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.requests_request_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: requests_request_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.requests_request_id_seq OWNED BY public.requests.request_id;


--
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    review_id integer NOT NULL,
    permit integer NOT NULL,
    reviewer character varying(20) NOT NULL,
    motif text DEFAULT ''::text,
    status character varying(15) DEFAULT 'waiting'::character varying NOT NULL,
    CONSTRAINT valid_status CHECK (((status)::text = ANY ((ARRAY['positif'::character varying, 'negatif'::character varying, 'waiting'::character varying])::text[])))
);


--
-- Name: review_review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: review_review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_review_id_seq OWNED BY public.review.review_id;


--
-- Name: services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.services (
    service_id integer NOT NULL,
    service_initials character varying(30) NOT NULL,
    description text DEFAULT ''::text
);


--
-- Name: services_service_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.services_service_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: services_service_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.services_service_id_seq OWNED BY public.services.service_id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id_ character varying(20) NOT NULL,
    password_hash character varying(255) NOT NULL,
    name_ character varying(20) NOT NULL,
    firstname_ character varying(30) DEFAULT NULL::character varying,
    phone_ character varying(13) NOT NULL,
    mail_ character varying(40) DEFAULT ''::character varying,
    regime_ character varying(10) DEFAULT 'civil'::character varying,
    service integer NOT NULL,
    poste character varying(20) NOT NULL,
    decisional_power boolean DEFAULT false,
    superior_id character varying(20) DEFAULT NULL::character varying,
    account_role character varying(20) DEFAULT 'worker'::character varying,
    account_status character varying(15) DEFAULT 'validated'::character varying,
    balance jsonb,
    CONSTRAINT check_regime CHECK (((regime_)::text = ANY ((ARRAY['civil'::character varying, 'military'::character varying])::text[]))),
    CONSTRAINT check_role CHECK (((account_role)::text = ANY ((ARRAY['worker'::character varying, 'admin'::character varying, 'rh'::character varying])::text[]))),
    CONSTRAINT check_status CHECK (((account_status)::text = ANY ((ARRAY['blocked'::character varying, 'validated'::character varying])::text[]))),
    CONSTRAINT is_superior CHECK ((NOT ((decisional_power = false) AND (superior_id IS NULL))))
);


--
-- Name: notification notif_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification ALTER COLUMN notif_id SET DEFAULT nextval('public.notification_notif_id_seq'::regclass);


--
-- Name: permit permit_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit ALTER COLUMN permit_id SET DEFAULT nextval('public.permit_permit_id_seq'::regclass);


--
-- Name: permit_documents document_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_documents ALTER COLUMN document_id SET DEFAULT nextval('public.permit_documents_document_id_seq'::regclass);


--
-- Name: permit_type type_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_type ALTER COLUMN type_id SET DEFAULT nextval('public.permit_type_type_id_seq'::regclass);


--
-- Name: requests request_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.requests ALTER COLUMN request_id SET DEFAULT nextval('public.requests_request_id_seq'::regclass);


--
-- Name: review review_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN review_id SET DEFAULT nextval('public.review_review_id_seq'::regclass);


--
-- Name: services service_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services ALTER COLUMN service_id SET DEFAULT nextval('public.services_service_id_seq'::regclass);


--
-- Name: notification notification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_pkey PRIMARY KEY (notif_id);


--
-- Name: permit_documents permit_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_documents
    ADD CONSTRAINT permit_documents_pkey PRIMARY KEY (document_id);


--
-- Name: permit permit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit
    ADD CONSTRAINT permit_pkey PRIMARY KEY (permit_id);


--
-- Name: permit_type permit_type_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_type
    ADD CONSTRAINT permit_type_pkey PRIMARY KEY (type_id);


--
-- Name: permit_type permit_type_type_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_type
    ADD CONSTRAINT permit_type_type_name_key UNIQUE (type_name);


--
-- Name: requests requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.requests
    ADD CONSTRAINT requests_pkey PRIMARY KEY (request_id);


--
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (review_id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (service_id);


--
-- Name: services services_service_initials_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_service_initials_key UNIQUE (service_initials);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id_);


--
-- Name: idx_notif_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notif_unread ON public.notification USING btree (user_id) WHERE (read_at IS NULL);


--
-- Name: permit ask_permission; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ask_permission AFTER INSERT ON public.permit FOR EACH ROW EXECUTE FUNCTION public.wait_review();


--
-- Name: permit block_changes; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER block_changes BEFORE UPDATE ON public.permit FOR EACH ROW EXECUTE FUNCTION public.lock_data();


--
-- Name: requests block_request_changes; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER block_request_changes BEFORE UPDATE ON public.requests FOR EACH ROW EXECUTE FUNCTION public.lock_request();


--
-- Name: permit check_duration; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER check_duration BEFORE INSERT ON public.permit FOR EACH ROW EXECUTE FUNCTION public.can_leave();


--
-- Name: requests check_request; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER check_request BEFORE INSERT ON public.requests FOR EACH ROW EXECUTE FUNCTION public.validate_request();


--
-- Name: users default_balance; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER default_balance BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_default_balance();


--
-- Name: requests notify_declared_superior; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notify_declared_superior AFTER INSERT ON public.requests FOR EACH ROW WHEN (((new.req_type)::text = 'create_user'::text)) EXECUTE FUNCTION public.notify_superior();


--
-- Name: permit notify_on_decision; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notify_on_decision AFTER UPDATE ON public.permit FOR EACH ROW WHEN ((((old.permit_status)::text = 'waiting'::text) AND ((new.permit_status)::text <> 'waiting'::text))) EXECUTE FUNCTION public.notify_applicant();


--
-- Name: review notify_on_review; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notify_on_review AFTER INSERT ON public.review FOR EACH ROW EXECUTE FUNCTION public.notify_reviewer();


--
-- Name: users only_via_request; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER only_via_request BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION public.guard_user_insert();


--
-- Name: requests process_request; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER process_request AFTER UPDATE ON public.requests FOR EACH ROW WHEN ((((old.status)::text = 'waiting'::text) AND ((new.status)::text = 'approved'::text))) EXECUTE FUNCTION public.apply_request();


--
-- Name: permit refresh_balance; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER refresh_balance AFTER UPDATE ON public.permit FOR EACH ROW WHEN ((((old.permit_status)::text = 'waiting'::text) AND ((new.permit_status)::text = 'accordee'::text) AND (NOT new.special_permit))) EXECUTE FUNCTION public.deduct_balance();


--
-- Name: review report_permit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER report_permit AFTER UPDATE ON public.review FOR EACH ROW EXECUTE FUNCTION public.report();


--
-- Name: notification notification_permit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_permit_fkey FOREIGN KEY (permit) REFERENCES public.permit(permit_id);


--
-- Name: notification notification_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id_);


--
-- Name: permit permit_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit
    ADD CONSTRAINT permit_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.users(id_);


--
-- Name: permit_documents permit_documents_permit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit_documents
    ADD CONSTRAINT permit_documents_permit_fkey FOREIGN KEY (permit) REFERENCES public.permit(permit_id);


--
-- Name: permit permit_permit_type_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permit
    ADD CONSTRAINT permit_permit_type_fkey FOREIGN KEY (permit_type) REFERENCES public.permit_type(type_id);


--
-- Name: review review_permit_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_permit_fkey FOREIGN KEY (permit) REFERENCES public.permit(permit_id);


--
-- Name: review review_reviewer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_reviewer_fkey FOREIGN KEY (reviewer) REFERENCES public.users(id_);


--
-- Name: users users_service_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_service_fkey FOREIGN KEY (service) REFERENCES public.services(service_id);


--
-- Name: users users_superior_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_superior_id_fkey FOREIGN KEY (superior_id) REFERENCES public.users(id_);


--
-- PostgreSQL database dump complete
--

\unrestrict sTDcH8EkUfv3xQxSYmaE7bvMgBTfwS9oQcZ8EqND91n8VtLAGJhosB4OmzWd5UJ

