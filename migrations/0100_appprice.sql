-- One workspace is one restaurant. Money is whole cents everywhere. No sum is stored: each is worked out again from these rows.
create table shop (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  -- Bags, cutlery and napkins for one order.
  bag integer not null default 0,
  -- [{"id":"doordash","name":"DoorDash","plan":"Plus","delivery":25,"pickup":6}]
  apps text not null default '[]',
  nyc integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table ingredient (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  pack integer not null,
  size real not null,
  unit text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index ingredient_workspace on ingredient (workspace_id, name);

create table dish (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  category text not null default '',
  store integer,
  -- The food cost as one figure. A recipe, when there is one, is used in its place.
  food integer,
  recipe text,
  pack integer not null default 0,
  -- {"doordash": 1450}: delivery prices now.
  prices text not null default '{}',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index dish_workspace on dish (workspace_id, name);

-- How an app writes a dish's name. No dish and "free" means it costs nothing, such as cutlery.
create table item_name (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  plain text not null,
  dish_id text references dish(id) on delete cascade,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index item_name_one on item_name (workspace_id, plain);

create table report (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  app text not null,
  kind text not null check (kind in ('orders', 'items', 'totals')),
  file_id text,
  file_name text not null,
  file_hash text not null default '',
  from_day text not null default '',
  to_day text not null default '',
  -- Rows kept, rows left out, and how many payouts our sum explains.
  counts text not null default '{}',
  added_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index report_workspace on report (workspace_id, created_at);

create table order_event (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  app text not null,
  ref text not null,
  day text not null,
  kind text not null,
  what text not null default '',
  sales integer not null,
  commission integer not null,
  processing integer not null,
  marketing integer not null,
  discount integer not null,
  refund integer not null,
  other integer not null,
  paid integer,
  tax integer not null default 0,
  tip integer not null default 0
);
create index order_event_day on order_event (workspace_id, day);
create index order_event_ref on order_event (workspace_id, app, ref);
create index order_event_report on order_event (report_id);

create table order_line (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  app text not null,
  ref text not null,
  day text,
  name text not null,
  qty integer not null,
  amount integer
);
create index order_line_ref on order_line (workspace_id, app, ref);
create index order_line_report on order_line (report_id);

create table charge (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  app text not null,
  day text not null,
  what text not null,
  amount integer not null
);
create index charge_day on charge (workspace_id, day);

create table item_total (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  report_id text not null references report(id) on delete cascade,
  name text not null,
  qty integer not null,
  amount integer not null
);
create index item_total_report on item_total (report_id);

create table offer (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('off', 'free')),
  app text not null,
  from_day text not null,
  to_day text not null,
  dishes text not null default '[]',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index offer_workspace on offer (workspace_id, from_day);

-- New prices for one app. The sums behind each line are kept as they were when the list was made.
create table price_list (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  app text not null,
  goal text not null,
  limit_pct integer not null,
  ending text not null,
  rates text not null,
  state text not null default 'draft' check (state in ('draft', 'approved')),
  approved_by text not null default '',
  approved_at text,
  -- The day the prices went into the app.
  live_on text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index price_list_workspace on price_list (workspace_id, created_at);

create table price_line (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  list_id text not null references price_list(id) on delete cascade,
  dish_id text references dish(id) on delete set null,
  name text not null,
  position integer not null,
  now integer not null,
  store integer,
  food integer not null,
  pack integer not null,
  bag integer not null,
  sold integer not null default 0,
  suggested integer not null,
  state text not null,
  needed integer,
  chosen integer not null,
  ticked integer not null default 1
);
create index price_line_list on price_line (list_id, position);

create table bundle (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  app text not null,
  -- ["dish id", ...]. The same dish may be there twice.
  dishes text not null,
  price integer not null,
  added_by text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index bundle_workspace on bundle (workspace_id, created_at);
