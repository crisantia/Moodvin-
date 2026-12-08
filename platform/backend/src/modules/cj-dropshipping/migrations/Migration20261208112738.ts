import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208112738 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cj_webhook_event" drop constraint if exists "cj_webhook_event_message_id_unique";`);
    this.addSql(`alter table if exists "cj_variant" drop constraint if exists "cj_variant_cj_vid_unique";`);
    this.addSql(`alter table if exists "cj_product" drop constraint if exists "cj_product_cj_pid_unique";`);
    this.addSql(`alter table if exists "cj_order" drop constraint if exists "cj_order_order_number_unique";`);
    this.addSql(`create table if not exists "cj_order" ("id" text not null, "order_number" text not null, "cj_order_id" text null, "status" text check ("status" in ('pending', 'created', 'paid', 'shipped', 'delivered', 'cancelled', 'failed')) not null default 'pending', "cj_status" text null, "logistic_name" text null, "tracking_number" text null, "fulfillment_id" text null, "product_amount_usd" numeric null, "postage_amount_usd" numeric null, "attempts" integer not null default 0, "last_error" text null, "sandbox" boolean not null default false, "raw_product_amount_usd" jsonb null, "raw_postage_amount_usd" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cj_order_order_number_unique" ON "cj_order" ("order_number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_order_deleted_at" ON "cj_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_order_status" ON "cj_order" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cj_product" ("id" text not null, "cj_pid" text not null, "cj_sku" text null, "name" text not null, "from_country_code" text not null default 'CN', "last_synced_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_product_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cj_product_cj_pid_unique" ON "cj_product" ("cj_pid") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_product_deleted_at" ON "cj_product" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cj_token" ("id" text not null, "open_id" text null, "access_token" text not null, "access_token_expires_at" timestamptz not null, "refresh_token" text not null, "refresh_token_expires_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_token_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_token_deleted_at" ON "cj_token" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cj_variant" ("id" text not null, "cj_vid" text not null, "cj_sku" text null, "cost_usd" numeric not null, "weight_g" integer null, "last_known_stock" integer not null default 0, "last_synced_at" timestamptz null, "product_id" text not null, "raw_cost_usd" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_variant_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cj_variant_cj_vid_unique" ON "cj_variant" ("cj_vid") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_variant_product_id" ON "cj_variant" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_variant_deleted_at" ON "cj_variant" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_variant_last_synced_at" ON "cj_variant" ("last_synced_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cj_webhook_event" ("id" text not null, "message_id" text not null, "type" text not null, "message_type" text not null, "payload" jsonb not null, "processed_at" timestamptz null, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cj_webhook_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cj_webhook_event_message_id_unique" ON "cj_webhook_event" ("message_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_webhook_event_deleted_at" ON "cj_webhook_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cj_webhook_event_processed_at" ON "cj_webhook_event" ("processed_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "cj_variant" add constraint "cj_variant_product_id_foreign" foreign key ("product_id") references "cj_product" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "cj_variant" drop constraint if exists "cj_variant_product_id_foreign";`);

    this.addSql(`drop table if exists "cj_order" cascade;`);

    this.addSql(`drop table if exists "cj_product" cascade;`);

    this.addSql(`drop table if exists "cj_token" cascade;`);

    this.addSql(`drop table if exists "cj_variant" cascade;`);

    this.addSql(`drop table if exists "cj_webhook_event" cascade;`);
  }

}
