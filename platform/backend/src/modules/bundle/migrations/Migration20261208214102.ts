import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261208214102 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "bundle" ("id" text not null, "title" text not null, "active" boolean not null default true, "discount_type" text check ("discount_type" in ('percentage', 'fixed')) not null default 'percentage', "discount_value" numeric not null, "currency_code" text not null default 'eur', "starts_at" timestamptz null, "ends_at" timestamptz null, "metadata" jsonb null, "raw_discount_value" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "bundle_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_deleted_at" ON "bundle" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_active" ON "bundle" ("active") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "bundle_item" ("id" text not null, "product_id" text not null, "variant_id" text null, "quantity" integer not null default 1, "position" integer not null default 0, "is_main" boolean not null default false, "bundle_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "bundle_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_item_bundle_id" ON "bundle_item" ("bundle_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_item_deleted_at" ON "bundle_item" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_item_product_id" ON "bundle_item" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_bundle_item_variant_id" ON "bundle_item" ("variant_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "bundle_item" add constraint "bundle_item_bundle_id_foreign" foreign key ("bundle_id") references "bundle" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "bundle_item" drop constraint if exists "bundle_item_bundle_id_foreign";`);

    this.addSql(`drop table if exists "bundle" cascade;`);

    this.addSql(`drop table if exists "bundle_item" cascade;`);
  }

}
