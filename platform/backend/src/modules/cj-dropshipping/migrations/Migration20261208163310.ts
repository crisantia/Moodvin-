import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208163310 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cj_category_pricing_rule" drop constraint if exists "cj_category_pricing_rule_category_id_unique";`);
    this.addSql(`create table if not exists "cj_category_pricing_rule" ("id" text not null, "category_id" text not null, "settings" jsonb not null, "active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_category_pricing_rule_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_category_pricing_rule_deleted_at" ON "cj_category_pricing_rule" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cj_category_pricing_rule_category_id_unique" ON "cj_category_pricing_rule" ("category_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "cj_variant" add column if not exists "manual_price" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cj_category_pricing_rule" cascade;`);

    this.addSql(`alter table if exists "cj_variant" drop column if exists "manual_price";`);
  }

}
