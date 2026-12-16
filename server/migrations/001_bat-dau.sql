-- Nongdan 2.0.0: tài khoản, vườn, bản ghi của app (JSON), ảnh, nhật ký đăng nhập.
-- Bản ghi giữ nguyên dạng của app trên điện thoại, nên app thêm trường mới không phải sửa máy chủ.

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         text NOT NULL UNIQUE,
  name          text NOT NULL DEFAULT '',
  pass_hash     text NOT NULL,
  recovery_hash text NOT NULL,
  consent_at    timestamptz NOT NULL,
  consent_ver   int NOT NULL,
  failed        int NOT NULL DEFAULT 0,
  locked_until  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id           text PRIMARY KEY,
  token_hash   text NOT NULL UNIQUE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device       text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE gardens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  rev        bigint NOT NULL DEFAULT 0,
  schema     int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE records (
  garden_id  uuid NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  store      text NOT NULL,
  id         text NOT NULL,
  data       jsonb,
  deleted    boolean NOT NULL DEFAULT false,
  rev        bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (garden_id, store, id)
);
CREATE INDEX records_rev ON records(garden_id, rev);

-- Bản bị máy khác ghi đè, giữ 30 ngày để lấy lại được
CREATE TABLE history (
  garden_id   uuid NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  store       text NOT NULL,
  id          text NOT NULL,
  data        jsonb,
  deleted     boolean NOT NULL,
  rev         bigint NOT NULL,
  replaced_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX history_rec ON history(garden_id, store, id);

CREATE TABLE photos (
  garden_id  uuid NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  id         text NOT NULL,
  sha256     text NOT NULL,
  size       int NOT NULL,
  mime       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (garden_id, id)
);

-- Việc liên quan tới tài khoản. Chỉ giữ 3 số đầu của địa chỉ IP.
CREATE TABLE audit (
  at        timestamptz NOT NULL DEFAULT now(),
  user_id   uuid,
  action    text NOT NULL,
  ip_prefix text NOT NULL DEFAULT ''
);
CREATE INDEX audit_user ON audit(user_id, at);
