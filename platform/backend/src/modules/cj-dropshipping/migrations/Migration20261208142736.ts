import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208142736 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "cj_pricing_settings" ("id" text not null, "settings" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_pricing_settings_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_pricing_settings_deleted_at" ON "cj_pricing_settings" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "cj_variant" add column if not exists "shipping_usd" numeric null, add column if not exists "shipping_logistic" text null, add column if not exists "shipping_checked_at" timestamptz null, add column if not exists "raw_shipping_usd" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cj_pricing_settings" cascade;`);

    this.addSql(`alter table if exists "cj_variant" drop column if exists "shipping_usd", drop column if exists "shipping_logistic", drop column if exists "shipping_checked_at", drop column if exists "raw_shipping_usd";`);
  }

}
