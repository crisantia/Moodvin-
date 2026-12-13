import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261213094544 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "config_audit_log" ("id" text not null, "scope" text check ("scope" in ('default', 'store')) not null default 'default', "scope_id" text not null default '0', "path" text not null, "action" text check ("action" in ('set', 'reset', 'restore')) not null, "is_secret" boolean not null default false, "actor_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "config_audit_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_config_audit_log_deleted_at" ON "config_audit_log" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_config_audit_log_path_created_at" ON "config_audit_log" ("path", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "config_audit_log" cascade;`);
  }

}
