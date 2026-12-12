import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261212174735 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "config_entry" drop constraint if exists "config_entry_scope_scope_id_path_unique";`);
    this.addSql(`create table if not exists "config_entry" ("id" text not null, "scope" text check ("scope" in ('default', 'store')) not null default 'default', "scope_id" text not null default '0', "path" text not null, "value" text null, "is_secret" boolean not null default false, "updated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "config_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_config_entry_deleted_at" ON "config_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_config_entry_scope_scope_id_path_unique" ON "config_entry" ("scope", "scope_id", "path") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "config_entry" cascade;`);
  }

}
