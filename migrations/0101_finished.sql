-- When somebody first approved a price list. The mark stays when the list is opened again. Only an owner can delete a list that has it.
alter table price_list add column finished_at text;
create trigger price_list_approved after update of state on price_list when new.state = 'approved' and new.finished_at is null begin
  update price_list set finished_at = coalesce(new.approved_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger price_list_added after insert on price_list when new.state = 'approved' begin
  update price_list set finished_at = coalesce(new.approved_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;

-- The prices as somebody approved them, kept when the list is opened again.
create table approved_prices (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  list_id text not null references price_list(id) on delete cascade,
  approved_by text not null,
  approved_at text not null,
  opened_by text not null,
  -- [{"name":"Wings","now":1400,"chosen":1599}]: the ticked dishes with a new price.
  lines text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index approved_prices_list on approved_prices (workspace_id, list_id, created_at);

-- lists from before this change
update price_list set finished_at = coalesce(approved_at, updated_at) where state = 'approved';
