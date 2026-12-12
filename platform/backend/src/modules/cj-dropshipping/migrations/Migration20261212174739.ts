import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261212174739 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cj_token" add column if not exists "key_fingerprint" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "cj_token" drop column if exists "key_fingerprint";`);
  }

}
