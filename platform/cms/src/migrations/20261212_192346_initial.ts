import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Aggiunto a mano: lo schema separato da Medusa va creato prima delle tabelle.
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "payload";`)
  await db.execute(sql`
   CREATE TYPE "payload"."_locales" AS ENUM('it', 'en', 'de', 'fr', 'es');
  CREATE TYPE "payload"."enum_pages_stores" AS ENUM('b2c', 'b2b');
  CREATE TYPE "payload"."enum_pages_blocks_hero_align" AS ENUM('left', 'center');
  CREATE TYPE "payload"."enum_pages_blocks_hero_theme" AS ENUM('dark', 'light');
  CREATE TYPE "payload"."enum_pages_blocks_product_carousel_source" AS ENUM('category', 'collection', 'products');
  CREATE TYPE "payload"."enum_pages_blocks_image_text_image_position" AS ENUM('left', 'right');
  CREATE TYPE "payload"."enum_pages_blocks_usp_bar_items_icon" AS ENUM('truck', 'return', 'lock', 'chat', 'star', 'leaf');
  CREATE TYPE "payload"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__pages_v_version_stores" AS ENUM('b2c', 'b2b');
  CREATE TYPE "payload"."enum__pages_v_blocks_hero_align" AS ENUM('left', 'center');
  CREATE TYPE "payload"."enum__pages_v_blocks_hero_theme" AS ENUM('dark', 'light');
  CREATE TYPE "payload"."enum__pages_v_blocks_product_carousel_source" AS ENUM('category', 'collection', 'products');
  CREATE TYPE "payload"."enum__pages_v_blocks_image_text_image_position" AS ENUM('left', 'right');
  CREATE TYPE "payload"."enum__pages_v_blocks_usp_bar_items_icon" AS ENUM('truck', 'return', 'lock', 'chat', 'star', 'leaf');
  CREATE TYPE "payload"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__pages_v_published_locale" AS ENUM('it', 'en', 'de', 'fr', 'es');
  CREATE TYPE "payload"."enum_category_content_stores" AS ENUM('b2c', 'b2b');
  CREATE TYPE "payload"."enum_category_content_blocks_hero_align" AS ENUM('left', 'center');
  CREATE TYPE "payload"."enum_category_content_blocks_hero_theme" AS ENUM('dark', 'light');
  CREATE TYPE "payload"."enum_category_content_blocks_usp_bar_items_icon" AS ENUM('truck', 'return', 'lock', 'chat', 'star', 'leaf');
  CREATE TYPE "payload"."enum_category_content_blocks_product_carousel_source" AS ENUM('category', 'collection', 'products');
  CREATE TYPE "payload"."enum_category_content_blocks_image_text_image_position" AS ENUM('left', 'right');
  CREATE TYPE "payload"."enum_category_content_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__category_content_v_version_stores" AS ENUM('b2c', 'b2b');
  CREATE TYPE "payload"."enum__category_content_v_blocks_hero_align" AS ENUM('left', 'center');
  CREATE TYPE "payload"."enum__category_content_v_blocks_hero_theme" AS ENUM('dark', 'light');
  CREATE TYPE "payload"."enum__category_content_v_blocks_usp_bar_items_icon" AS ENUM('truck', 'return', 'lock', 'chat', 'star', 'leaf');
  CREATE TYPE "payload"."enum__category_content_v_blocks_product_carousel_source" AS ENUM('category', 'collection', 'products');
  CREATE TYPE "payload"."enum__category_content_v_blocks_image_text_image_position" AS ENUM('left', 'right');
  CREATE TYPE "payload"."enum__category_content_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "payload"."enum__category_content_v_published_locale" AS ENUM('it', 'en', 'de', 'fr', 'es');
  CREATE TYPE "payload"."enum_users_role" AS ENUM('admin', 'editor');
  CREATE TABLE "payload"."pages_stores" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "payload"."enum_pages_stores",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"cta_href" varchar,
  	"align" "payload"."enum_pages_blocks_hero_align" DEFAULT 'center',
  	"theme" "payload"."enum_pages_blocks_hero_theme" DEFAULT 'dark',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"subtitle" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_banner_row_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"href" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_banner_row_banners_locales" (
  	"title" varchar,
  	"subtitle" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_banner_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_product_carousel_product_handles" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_product_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"source" "payload"."enum_pages_blocks_product_carousel_source" DEFAULT 'category',
  	"category_handle" varchar,
  	"collection_handle" varchar,
  	"limit" numeric DEFAULT 8,
  	"show_view_all" boolean DEFAULT true,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_product_carousel_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_category_grid_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "payload"."pages_blocks_category_grid_categories_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_category_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_category_grid_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_image_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"body_html" varchar,
  	"cta_href" varchar,
  	"image_position" "payload"."enum_pages_blocks_image_text_image_position" DEFAULT 'left',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_image_text_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"content_html" varchar,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages_blocks_rich_text_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_usp_bar_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "payload"."enum_pages_blocks_usp_bar_items_icon" DEFAULT 'truck'
  );
  
  CREATE TABLE "payload"."pages_blocks_usp_bar_items_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."pages_blocks_usp_bar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar DEFAULT 'home',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."pages_locales" (
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_version_stores" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "payload"."enum__pages_v_version_stores",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"cta_href" varchar,
  	"align" "payload"."enum__pages_v_blocks_hero_align" DEFAULT 'center',
  	"theme" "payload"."enum__pages_v_blocks_hero_theme" DEFAULT 'dark',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"subtitle" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_banner_row_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_banner_row_banners_locales" (
  	"title" varchar,
  	"subtitle" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_banner_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_product_carousel_product_handles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_product_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"source" "payload"."enum__pages_v_blocks_product_carousel_source" DEFAULT 'category',
  	"category_handle" varchar,
  	"collection_handle" varchar,
  	"limit" numeric DEFAULT 8,
  	"show_view_all" boolean DEFAULT true,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_product_carousel_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_category_grid_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_category_grid_categories_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_category_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_category_grid_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_image_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"body_html" varchar,
  	"cta_href" varchar,
  	"image_position" "payload"."enum__pages_v_blocks_image_text_image_position" DEFAULT 'left',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_image_text_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"content_html" varchar,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_rich_text_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_usp_bar_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "payload"."enum__pages_v_blocks_usp_bar_items_icon" DEFAULT 'truck',
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_usp_bar_items_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_pages_v_blocks_usp_bar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar DEFAULT 'home',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "payload"."enum__pages_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "payload"."_pages_v_locales" (
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_stores" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "payload"."enum_category_content_stores",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"cta_href" varchar,
  	"align" "payload"."enum_category_content_blocks_hero_align" DEFAULT 'center',
  	"theme" "payload"."enum_category_content_blocks_hero_theme" DEFAULT 'dark',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"subtitle" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_banner_row_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"href" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_banner_row_banners_locales" (
  	"title" varchar,
  	"subtitle" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_banner_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_usp_bar_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "payload"."enum_category_content_blocks_usp_bar_items_icon" DEFAULT 'truck'
  );
  
  CREATE TABLE "payload"."category_content_blocks_usp_bar_items_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_usp_bar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"content_html" varchar,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_rich_text_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_product_carousel_product_handles" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_product_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"source" "payload"."enum_category_content_blocks_product_carousel_source" DEFAULT 'category',
  	"category_handle" varchar,
  	"collection_handle" varchar,
  	"limit" numeric DEFAULT 8,
  	"show_view_all" boolean DEFAULT true,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_product_carousel_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_category_grid_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "payload"."category_content_blocks_category_grid_categories_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_category_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_category_grid_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content_blocks_image_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"body_html" varchar,
  	"cta_href" varchar,
  	"image_position" "payload"."enum_category_content_blocks_image_text_image_position" DEFAULT 'left',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."category_content_blocks_image_text_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "payload"."category_content" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category_handle" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "payload"."enum_category_content_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "payload"."_category_content_v_version_stores" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "payload"."enum__category_content_v_version_stores",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"cta_href" varchar,
  	"align" "payload"."enum__category_content_v_blocks_hero_align" DEFAULT 'center',
  	"theme" "payload"."enum__category_content_v_blocks_hero_theme" DEFAULT 'dark',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"subtitle" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_banner_row_banners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"mobile_image_id" integer,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_banner_row_banners_locales" (
  	"title" varchar,
  	"subtitle" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_banner_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_usp_bar_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "payload"."enum__category_content_v_blocks_usp_bar_items_icon" DEFAULT 'truck',
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_usp_bar_items_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_usp_bar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"content_html" varchar,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_rich_text_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_product_carousel_product_handles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_product_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"source" "payload"."enum__category_content_v_blocks_product_carousel_source" DEFAULT 'category',
  	"category_handle" varchar,
  	"collection_handle" varchar,
  	"limit" numeric DEFAULT 8,
  	"show_view_all" boolean DEFAULT true,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_product_carousel_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_category_grid_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"handle" varchar,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_category_grid_categories_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_category_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_category_grid_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_image_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"body_html" varchar,
  	"cta_href" varchar,
  	"image_position" "payload"."enum__category_content_v_blocks_image_text_image_position" DEFAULT 'left',
  	"visible_from" timestamp(3) with time zone,
  	"visible_until" timestamp(3) with time zone,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "payload"."_category_content_v_blocks_image_text_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."_category_content_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_category_handle" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "payload"."enum__category_content_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "payload"."enum__category_content_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "payload"."media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"prefix" varchar DEFAULT 'cms',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_mobile_url" varchar,
  	"sizes_mobile_width" numeric,
  	"sizes_mobile_height" numeric,
  	"sizes_mobile_mime_type" varchar,
  	"sizes_mobile_filesize" numeric,
  	"sizes_mobile_filename" varchar,
  	"sizes_tablet_url" varchar,
  	"sizes_tablet_width" numeric,
  	"sizes_tablet_height" numeric,
  	"sizes_tablet_mime_type" varchar,
  	"sizes_tablet_filesize" numeric,
  	"sizes_tablet_filename" varchar,
  	"sizes_desktop_url" varchar,
  	"sizes_desktop_width" numeric,
  	"sizes_desktop_height" numeric,
  	"sizes_desktop_mime_type" varchar,
  	"sizes_desktop_filesize" numeric,
  	"sizes_desktop_filename" varchar
  );
  
  CREATE TABLE "payload"."media_locales" (
  	"alt" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "payload"."_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload"."users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "payload"."users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"role" "payload"."enum_users_role" DEFAULT 'editor' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload"."payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload"."payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"category_content_id" integer,
  	"media_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload"."payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload"."pages_stores" ADD CONSTRAINT "pages_stores_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_hero" ADD CONSTRAINT "pages_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_hero" ADD CONSTRAINT "pages_blocks_hero_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_hero" ADD CONSTRAINT "pages_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_hero_locales" ADD CONSTRAINT "pages_blocks_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_banner_row_banners" ADD CONSTRAINT "pages_blocks_banner_row_banners_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_banner_row_banners" ADD CONSTRAINT "pages_blocks_banner_row_banners_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_banner_row_banners" ADD CONSTRAINT "pages_blocks_banner_row_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_banner_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_banner_row_banners_locales" ADD CONSTRAINT "pages_blocks_banner_row_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_banner_row_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_banner_row" ADD CONSTRAINT "pages_blocks_banner_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_product_carousel_product_handles" ADD CONSTRAINT "pages_blocks_product_carousel_product_handles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_product_carousel" ADD CONSTRAINT "pages_blocks_product_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_product_carousel_locales" ADD CONSTRAINT "pages_blocks_product_carousel_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_category_grid_categories" ADD CONSTRAINT "pages_blocks_category_grid_categories_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_category_grid_categories" ADD CONSTRAINT "pages_blocks_category_grid_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_category_grid_categories_locales" ADD CONSTRAINT "pages_blocks_category_grid_categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_category_grid_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_category_grid" ADD CONSTRAINT "pages_blocks_category_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_category_grid_locales" ADD CONSTRAINT "pages_blocks_category_grid_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_image_text" ADD CONSTRAINT "pages_blocks_image_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_image_text" ADD CONSTRAINT "pages_blocks_image_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_image_text_locales" ADD CONSTRAINT "pages_blocks_image_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_image_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_rich_text" ADD CONSTRAINT "pages_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_rich_text_locales" ADD CONSTRAINT "pages_blocks_rich_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_rich_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_usp_bar_items" ADD CONSTRAINT "pages_blocks_usp_bar_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_usp_bar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_usp_bar_items_locales" ADD CONSTRAINT "pages_blocks_usp_bar_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages_blocks_usp_bar_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_blocks_usp_bar" ADD CONSTRAINT "pages_blocks_usp_bar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_version_stores" ADD CONSTRAINT "_pages_v_version_stores_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_hero" ADD CONSTRAINT "_pages_v_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_hero" ADD CONSTRAINT "_pages_v_blocks_hero_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_hero" ADD CONSTRAINT "_pages_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_hero_locales" ADD CONSTRAINT "_pages_v_blocks_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_banner_row_banners" ADD CONSTRAINT "_pages_v_blocks_banner_row_banners_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_banner_row_banners" ADD CONSTRAINT "_pages_v_blocks_banner_row_banners_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_banner_row_banners" ADD CONSTRAINT "_pages_v_blocks_banner_row_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_banner_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_banner_row_banners_locales" ADD CONSTRAINT "_pages_v_blocks_banner_row_banners_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_banner_row_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_banner_row" ADD CONSTRAINT "_pages_v_blocks_banner_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_product_carousel_product_handles" ADD CONSTRAINT "_pages_v_blocks_product_carousel_product_handles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_product_carousel" ADD CONSTRAINT "_pages_v_blocks_product_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_product_carousel_locales" ADD CONSTRAINT "_pages_v_blocks_product_carousel_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_category_grid_categories" ADD CONSTRAINT "_pages_v_blocks_category_grid_categories_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_category_grid_categories" ADD CONSTRAINT "_pages_v_blocks_category_grid_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_category_grid_categories_locales" ADD CONSTRAINT "_pages_v_blocks_category_grid_categories_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_category_grid_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_category_grid" ADD CONSTRAINT "_pages_v_blocks_category_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_category_grid_locales" ADD CONSTRAINT "_pages_v_blocks_category_grid_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_image_text" ADD CONSTRAINT "_pages_v_blocks_image_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_image_text" ADD CONSTRAINT "_pages_v_blocks_image_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_image_text_locales" ADD CONSTRAINT "_pages_v_blocks_image_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_image_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_rich_text" ADD CONSTRAINT "_pages_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_rich_text_locales" ADD CONSTRAINT "_pages_v_blocks_rich_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_rich_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_usp_bar_items" ADD CONSTRAINT "_pages_v_blocks_usp_bar_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_usp_bar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_usp_bar_items_locales" ADD CONSTRAINT "_pages_v_blocks_usp_bar_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v_blocks_usp_bar_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_blocks_usp_bar" ADD CONSTRAINT "_pages_v_blocks_usp_bar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_stores" ADD CONSTRAINT "category_content_stores_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_hero" ADD CONSTRAINT "category_content_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_hero" ADD CONSTRAINT "category_content_blocks_hero_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_hero" ADD CONSTRAINT "category_content_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_hero_locales" ADD CONSTRAINT "category_content_blocks_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_banner_row_banners" ADD CONSTRAINT "category_content_blocks_banner_row_banners_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_banner_row_banners" ADD CONSTRAINT "category_content_blocks_banner_row_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_banner_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_banner_row_banners" ADD CONSTRAINT "category_content_blocks_banner_row_banners_mobile_i_0d3b90ec_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_banner_row_banners_locales" ADD CONSTRAINT "category_content_blocks_banner_row_banners_locales_parent_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_banner_row_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_banner_row" ADD CONSTRAINT "category_content_blocks_banner_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_usp_bar_items" ADD CONSTRAINT "category_content_blocks_usp_bar_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_usp_bar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_usp_bar_items_locales" ADD CONSTRAINT "category_content_blocks_usp_bar_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_usp_bar_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_usp_bar" ADD CONSTRAINT "category_content_blocks_usp_bar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_rich_text" ADD CONSTRAINT "category_content_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_rich_text_locales" ADD CONSTRAINT "category_content_blocks_rich_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_rich_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_product_carousel_product_handles" ADD CONSTRAINT "category_content_blocks_product_carousel_product_ha_068055fc_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_product_carousel" ADD CONSTRAINT "category_content_blocks_product_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_product_carousel_locales" ADD CONSTRAINT "category_content_blocks_product_carousel_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_category_grid_categories" ADD CONSTRAINT "category_content_blocks_category_grid_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_category_grid_categories" ADD CONSTRAINT "category_content_blocks_category_grid_categories_im_74df5644_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_category_grid_categories_locales" ADD CONSTRAINT "category_content_blocks_category_grid_categories_locales__fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_category_grid_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_category_grid" ADD CONSTRAINT "category_content_blocks_category_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_category_grid_locales" ADD CONSTRAINT "category_content_blocks_category_grid_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_image_text" ADD CONSTRAINT "category_content_blocks_image_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_image_text" ADD CONSTRAINT "category_content_blocks_image_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."category_content_blocks_image_text_locales" ADD CONSTRAINT "category_content_blocks_image_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."category_content_blocks_image_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_version_stores" ADD CONSTRAINT "_category_content_v_version_stores_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_hero" ADD CONSTRAINT "_category_content_v_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_hero" ADD CONSTRAINT "_category_content_v_blocks_hero_mobile_image_id_media_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_hero" ADD CONSTRAINT "_category_content_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_hero_locales" ADD CONSTRAINT "_category_content_v_blocks_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_banner_row_banners" ADD CONSTRAINT "_category_content_v_blocks_banner_row_banners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_banner_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_banner_row_banners" ADD CONSTRAINT "_category_content_v_blocks_banner_row_banners_image_18acf71b_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_banner_row_banners" ADD CONSTRAINT "_category_content_v_blocks_banner_row_banners_mobil_e11e6e8e_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_banner_row_banners_locales" ADD CONSTRAINT "_category_content_v_blocks_banner_row_banners_locales_par_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_banner_row_banners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_banner_row" ADD CONSTRAINT "_category_content_v_blocks_banner_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_usp_bar_items" ADD CONSTRAINT "_category_content_v_blocks_usp_bar_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_usp_bar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_usp_bar_items_locales" ADD CONSTRAINT "_category_content_v_blocks_usp_bar_items_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_usp_bar_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_usp_bar" ADD CONSTRAINT "_category_content_v_blocks_usp_bar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_rich_text" ADD CONSTRAINT "_category_content_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_rich_text_locales" ADD CONSTRAINT "_category_content_v_blocks_rich_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_rich_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_product_carousel_product_handles" ADD CONSTRAINT "_category_content_v_blocks_product_carousel_product_cfb8a016_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_product_carousel" ADD CONSTRAINT "_category_content_v_blocks_product_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_product_carousel_locales" ADD CONSTRAINT "_category_content_v_blocks_product_carousel_locales_paren_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_product_carousel"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_category_grid_categories" ADD CONSTRAINT "_category_content_v_blocks_category_grid_categories_7590cf22_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_category_grid_categories" ADD CONSTRAINT "_category_content_v_blocks_category_grid_categories_7566edd2_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_category_grid_categories_locales" ADD CONSTRAINT "_category_content_v_blocks_category_grid_categories_local_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_category_grid_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_category_grid" ADD CONSTRAINT "_category_content_v_blocks_category_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_category_grid_locales" ADD CONSTRAINT "_category_content_v_blocks_category_grid_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_category_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_image_text" ADD CONSTRAINT "_category_content_v_blocks_image_text_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "payload"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_image_text" ADD CONSTRAINT "_category_content_v_blocks_image_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v_blocks_image_text_locales" ADD CONSTRAINT "_category_content_v_blocks_image_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."_category_content_v_blocks_image_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."_category_content_v" ADD CONSTRAINT "_category_content_v_parent_id_category_content_id_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."category_content"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."media_locales" ADD CONSTRAINT "media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "payload"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_category_content_fk" FOREIGN KEY ("category_content_id") REFERENCES "payload"."category_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "payload"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_stores_order_idx" ON "payload"."pages_stores" USING btree ("order");
  CREATE INDEX "pages_stores_parent_idx" ON "payload"."pages_stores" USING btree ("parent_id");
  CREATE INDEX "pages_stores_value_idx" ON "payload"."pages_stores" USING btree ("value");
  CREATE INDEX "pages_blocks_hero_order_idx" ON "payload"."pages_blocks_hero" USING btree ("_order");
  CREATE INDEX "pages_blocks_hero_parent_id_idx" ON "payload"."pages_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_hero_path_idx" ON "payload"."pages_blocks_hero" USING btree ("_path");
  CREATE INDEX "pages_blocks_hero_image_idx" ON "payload"."pages_blocks_hero" USING btree ("image_id");
  CREATE INDEX "pages_blocks_hero_mobile_image_idx" ON "payload"."pages_blocks_hero" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "pages_blocks_hero_locales_locale_parent_id_unique" ON "payload"."pages_blocks_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_hero_locales_parent_id_idx" ON "payload"."pages_blocks_hero_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banner_row_banners_order_idx" ON "payload"."pages_blocks_banner_row_banners" USING btree ("_order");
  CREATE INDEX "pages_blocks_banner_row_banners_parent_id_idx" ON "payload"."pages_blocks_banner_row_banners" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banner_row_banners_image_idx" ON "payload"."pages_blocks_banner_row_banners" USING btree ("image_id");
  CREATE INDEX "pages_blocks_banner_row_banners_mobile_image_idx" ON "payload"."pages_blocks_banner_row_banners" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "pages_blocks_banner_row_banners_locales_locale_parent_id_uni" ON "payload"."pages_blocks_banner_row_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_banner_row_banners_locales_parent_id_idx" ON "payload"."pages_blocks_banner_row_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banner_row_order_idx" ON "payload"."pages_blocks_banner_row" USING btree ("_order");
  CREATE INDEX "pages_blocks_banner_row_parent_id_idx" ON "payload"."pages_blocks_banner_row" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_banner_row_path_idx" ON "payload"."pages_blocks_banner_row" USING btree ("_path");
  CREATE INDEX "pages_blocks_product_carousel_product_handles_order_idx" ON "payload"."pages_blocks_product_carousel_product_handles" USING btree ("_order");
  CREATE INDEX "pages_blocks_product_carousel_product_handles_parent_id_idx" ON "payload"."pages_blocks_product_carousel_product_handles" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_product_carousel_order_idx" ON "payload"."pages_blocks_product_carousel" USING btree ("_order");
  CREATE INDEX "pages_blocks_product_carousel_parent_id_idx" ON "payload"."pages_blocks_product_carousel" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_product_carousel_path_idx" ON "payload"."pages_blocks_product_carousel" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_product_carousel_locales_locale_parent_id_uniqu" ON "payload"."pages_blocks_product_carousel_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_product_carousel_locales_parent_id_idx" ON "payload"."pages_blocks_product_carousel_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_grid_categories_order_idx" ON "payload"."pages_blocks_category_grid_categories" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_grid_categories_parent_id_idx" ON "payload"."pages_blocks_category_grid_categories" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_grid_categories_image_idx" ON "payload"."pages_blocks_category_grid_categories" USING btree ("image_id");
  CREATE UNIQUE INDEX "pages_blocks_category_grid_categories_locales_locale_parent_" ON "payload"."pages_blocks_category_grid_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_grid_categories_locales_parent_id_idx" ON "payload"."pages_blocks_category_grid_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_grid_order_idx" ON "payload"."pages_blocks_category_grid" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_grid_parent_id_idx" ON "payload"."pages_blocks_category_grid" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_grid_path_idx" ON "payload"."pages_blocks_category_grid" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_category_grid_locales_locale_parent_id_unique" ON "payload"."pages_blocks_category_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_grid_locales_parent_id_idx" ON "payload"."pages_blocks_category_grid_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_image_text_order_idx" ON "payload"."pages_blocks_image_text" USING btree ("_order");
  CREATE INDEX "pages_blocks_image_text_parent_id_idx" ON "payload"."pages_blocks_image_text" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_image_text_path_idx" ON "payload"."pages_blocks_image_text" USING btree ("_path");
  CREATE INDEX "pages_blocks_image_text_image_idx" ON "payload"."pages_blocks_image_text" USING btree ("image_id");
  CREATE UNIQUE INDEX "pages_blocks_image_text_locales_locale_parent_id_unique" ON "payload"."pages_blocks_image_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_image_text_locales_parent_id_idx" ON "payload"."pages_blocks_image_text_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_rich_text_order_idx" ON "payload"."pages_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "pages_blocks_rich_text_parent_id_idx" ON "payload"."pages_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_rich_text_path_idx" ON "payload"."pages_blocks_rich_text" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_rich_text_locales_locale_parent_id_unique" ON "payload"."pages_blocks_rich_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_rich_text_locales_parent_id_idx" ON "payload"."pages_blocks_rich_text_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_usp_bar_items_order_idx" ON "payload"."pages_blocks_usp_bar_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_usp_bar_items_parent_id_idx" ON "payload"."pages_blocks_usp_bar_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_usp_bar_items_locales_locale_parent_id_unique" ON "payload"."pages_blocks_usp_bar_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_usp_bar_items_locales_parent_id_idx" ON "payload"."pages_blocks_usp_bar_items_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_usp_bar_order_idx" ON "payload"."pages_blocks_usp_bar" USING btree ("_order");
  CREATE INDEX "pages_blocks_usp_bar_parent_id_idx" ON "payload"."pages_blocks_usp_bar" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_usp_bar_path_idx" ON "payload"."pages_blocks_usp_bar" USING btree ("_path");
  CREATE INDEX "pages_slug_idx" ON "payload"."pages" USING btree ("slug");
  CREATE INDEX "pages_updated_at_idx" ON "payload"."pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "payload"."pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "payload"."pages" USING btree ("_status");
  CREATE UNIQUE INDEX "pages_locales_locale_parent_id_unique" ON "payload"."pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "payload"."pages_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_stores_order_idx" ON "payload"."_pages_v_version_stores" USING btree ("order");
  CREATE INDEX "_pages_v_version_stores_parent_idx" ON "payload"."_pages_v_version_stores" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_stores_value_idx" ON "payload"."_pages_v_version_stores" USING btree ("value");
  CREATE INDEX "_pages_v_blocks_hero_order_idx" ON "payload"."_pages_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_hero_parent_id_idx" ON "payload"."_pages_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_hero_path_idx" ON "payload"."_pages_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_hero_image_idx" ON "payload"."_pages_v_blocks_hero" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_hero_mobile_image_idx" ON "payload"."_pages_v_blocks_hero" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_hero_locales_locale_parent_id_unique" ON "payload"."_pages_v_blocks_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_hero_locales_parent_id_idx" ON "payload"."_pages_v_blocks_hero_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_row_banners_order_idx" ON "payload"."_pages_v_blocks_banner_row_banners" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_banner_row_banners_parent_id_idx" ON "payload"."_pages_v_blocks_banner_row_banners" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_row_banners_image_idx" ON "payload"."_pages_v_blocks_banner_row_banners" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_banner_row_banners_mobile_image_idx" ON "payload"."_pages_v_blocks_banner_row_banners" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_banner_row_banners_locales_locale_parent_id_" ON "payload"."_pages_v_blocks_banner_row_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_row_banners_locales_parent_id_idx" ON "payload"."_pages_v_blocks_banner_row_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_row_order_idx" ON "payload"."_pages_v_blocks_banner_row" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_banner_row_parent_id_idx" ON "payload"."_pages_v_blocks_banner_row" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_banner_row_path_idx" ON "payload"."_pages_v_blocks_banner_row" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_product_carousel_product_handles_order_idx" ON "payload"."_pages_v_blocks_product_carousel_product_handles" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_product_carousel_product_handles_parent_id_idx" ON "payload"."_pages_v_blocks_product_carousel_product_handles" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_product_carousel_order_idx" ON "payload"."_pages_v_blocks_product_carousel" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_product_carousel_parent_id_idx" ON "payload"."_pages_v_blocks_product_carousel" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_product_carousel_path_idx" ON "payload"."_pages_v_blocks_product_carousel" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_product_carousel_locales_locale_parent_id_un" ON "payload"."_pages_v_blocks_product_carousel_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_product_carousel_locales_parent_id_idx" ON "payload"."_pages_v_blocks_product_carousel_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_categories_order_idx" ON "payload"."_pages_v_blocks_category_grid_categories" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_grid_categories_parent_id_idx" ON "payload"."_pages_v_blocks_category_grid_categories" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_categories_image_idx" ON "payload"."_pages_v_blocks_category_grid_categories" USING btree ("image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_grid_categories_locales_locale_pare" ON "payload"."_pages_v_blocks_category_grid_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_categories_locales_parent__idx" ON "payload"."_pages_v_blocks_category_grid_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_order_idx" ON "payload"."_pages_v_blocks_category_grid" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_grid_parent_id_idx" ON "payload"."_pages_v_blocks_category_grid" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_path_idx" ON "payload"."_pages_v_blocks_category_grid" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_grid_locales_locale_parent_id_uniqu" ON "payload"."_pages_v_blocks_category_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_grid_locales_parent_id_idx" ON "payload"."_pages_v_blocks_category_grid_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_image_text_order_idx" ON "payload"."_pages_v_blocks_image_text" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_image_text_parent_id_idx" ON "payload"."_pages_v_blocks_image_text" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_image_text_path_idx" ON "payload"."_pages_v_blocks_image_text" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_image_text_image_idx" ON "payload"."_pages_v_blocks_image_text" USING btree ("image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_image_text_locales_locale_parent_id_unique" ON "payload"."_pages_v_blocks_image_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_image_text_locales_parent_id_idx" ON "payload"."_pages_v_blocks_image_text_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_rich_text_order_idx" ON "payload"."_pages_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_rich_text_parent_id_idx" ON "payload"."_pages_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_rich_text_path_idx" ON "payload"."_pages_v_blocks_rich_text" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_rich_text_locales_locale_parent_id_unique" ON "payload"."_pages_v_blocks_rich_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_rich_text_locales_parent_id_idx" ON "payload"."_pages_v_blocks_rich_text_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_usp_bar_items_order_idx" ON "payload"."_pages_v_blocks_usp_bar_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_usp_bar_items_parent_id_idx" ON "payload"."_pages_v_blocks_usp_bar_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_usp_bar_items_locales_locale_parent_id_uniqu" ON "payload"."_pages_v_blocks_usp_bar_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_usp_bar_items_locales_parent_id_idx" ON "payload"."_pages_v_blocks_usp_bar_items_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_usp_bar_order_idx" ON "payload"."_pages_v_blocks_usp_bar" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_usp_bar_parent_id_idx" ON "payload"."_pages_v_blocks_usp_bar" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_usp_bar_path_idx" ON "payload"."_pages_v_blocks_usp_bar" USING btree ("_path");
  CREATE INDEX "_pages_v_parent_idx" ON "payload"."_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "payload"."_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "payload"."_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "payload"."_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "payload"."_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "payload"."_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "payload"."_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_snapshot_idx" ON "payload"."_pages_v" USING btree ("snapshot");
  CREATE INDEX "_pages_v_published_locale_idx" ON "payload"."_pages_v" USING btree ("published_locale");
  CREATE INDEX "_pages_v_latest_idx" ON "payload"."_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_autosave_idx" ON "payload"."_pages_v" USING btree ("autosave");
  CREATE UNIQUE INDEX "_pages_v_locales_locale_parent_id_unique" ON "payload"."_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_locales_parent_id_idx" ON "payload"."_pages_v_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_stores_order_idx" ON "payload"."category_content_stores" USING btree ("order");
  CREATE INDEX "category_content_stores_parent_idx" ON "payload"."category_content_stores" USING btree ("parent_id");
  CREATE INDEX "category_content_stores_value_idx" ON "payload"."category_content_stores" USING btree ("value");
  CREATE INDEX "category_content_blocks_hero_order_idx" ON "payload"."category_content_blocks_hero" USING btree ("_order");
  CREATE INDEX "category_content_blocks_hero_parent_id_idx" ON "payload"."category_content_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_hero_path_idx" ON "payload"."category_content_blocks_hero" USING btree ("_path");
  CREATE INDEX "category_content_blocks_hero_image_idx" ON "payload"."category_content_blocks_hero" USING btree ("image_id");
  CREATE INDEX "category_content_blocks_hero_mobile_image_idx" ON "payload"."category_content_blocks_hero" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "category_content_blocks_hero_locales_locale_parent_id_unique" ON "payload"."category_content_blocks_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_hero_locales_parent_id_idx" ON "payload"."category_content_blocks_hero_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_banner_row_banners_order_idx" ON "payload"."category_content_blocks_banner_row_banners" USING btree ("_order");
  CREATE INDEX "category_content_blocks_banner_row_banners_parent_id_idx" ON "payload"."category_content_blocks_banner_row_banners" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_banner_row_banners_image_idx" ON "payload"."category_content_blocks_banner_row_banners" USING btree ("image_id");
  CREATE INDEX "category_content_blocks_banner_row_banners_mobile_image_idx" ON "payload"."category_content_blocks_banner_row_banners" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "category_content_blocks_banner_row_banners_locales_locale_pa" ON "payload"."category_content_blocks_banner_row_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_banner_row_banners_locales_paren_idx" ON "payload"."category_content_blocks_banner_row_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_banner_row_order_idx" ON "payload"."category_content_blocks_banner_row" USING btree ("_order");
  CREATE INDEX "category_content_blocks_banner_row_parent_id_idx" ON "payload"."category_content_blocks_banner_row" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_banner_row_path_idx" ON "payload"."category_content_blocks_banner_row" USING btree ("_path");
  CREATE INDEX "category_content_blocks_usp_bar_items_order_idx" ON "payload"."category_content_blocks_usp_bar_items" USING btree ("_order");
  CREATE INDEX "category_content_blocks_usp_bar_items_parent_id_idx" ON "payload"."category_content_blocks_usp_bar_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "category_content_blocks_usp_bar_items_locales_locale_parent_" ON "payload"."category_content_blocks_usp_bar_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_usp_bar_items_locales_parent_id_idx" ON "payload"."category_content_blocks_usp_bar_items_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_usp_bar_order_idx" ON "payload"."category_content_blocks_usp_bar" USING btree ("_order");
  CREATE INDEX "category_content_blocks_usp_bar_parent_id_idx" ON "payload"."category_content_blocks_usp_bar" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_usp_bar_path_idx" ON "payload"."category_content_blocks_usp_bar" USING btree ("_path");
  CREATE INDEX "category_content_blocks_rich_text_order_idx" ON "payload"."category_content_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "category_content_blocks_rich_text_parent_id_idx" ON "payload"."category_content_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_rich_text_path_idx" ON "payload"."category_content_blocks_rich_text" USING btree ("_path");
  CREATE UNIQUE INDEX "category_content_blocks_rich_text_locales_locale_parent_id_u" ON "payload"."category_content_blocks_rich_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_rich_text_locales_parent_id_idx" ON "payload"."category_content_blocks_rich_text_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_product_carousel_product_h_1d87f77a_idx" ON "payload"."category_content_blocks_product_carousel_product_handles" USING btree ("_order");
  CREATE INDEX "category_content_blocks_product_carousel_product_h_e538a982_idx" ON "payload"."category_content_blocks_product_carousel_product_handles" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_product_carousel_order_idx" ON "payload"."category_content_blocks_product_carousel" USING btree ("_order");
  CREATE INDEX "category_content_blocks_product_carousel_parent_id_idx" ON "payload"."category_content_blocks_product_carousel" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_product_carousel_path_idx" ON "payload"."category_content_blocks_product_carousel" USING btree ("_path");
  CREATE UNIQUE INDEX "category_content_blocks_product_carousel_locales_locale_pare" ON "payload"."category_content_blocks_product_carousel_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_product_carousel_locales_parent__idx" ON "payload"."category_content_blocks_product_carousel_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_categories_order_idx" ON "payload"."category_content_blocks_category_grid_categories" USING btree ("_order");
  CREATE INDEX "category_content_blocks_category_grid_categories_parent_id_idx" ON "payload"."category_content_blocks_category_grid_categories" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_categories_image_idx" ON "payload"."category_content_blocks_category_grid_categories" USING btree ("image_id");
  CREATE UNIQUE INDEX "category_content_blocks_category_grid_categories_locales_loc" ON "payload"."category_content_blocks_category_grid_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_categories_locales_idx" ON "payload"."category_content_blocks_category_grid_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_order_idx" ON "payload"."category_content_blocks_category_grid" USING btree ("_order");
  CREATE INDEX "category_content_blocks_category_grid_parent_id_idx" ON "payload"."category_content_blocks_category_grid" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_path_idx" ON "payload"."category_content_blocks_category_grid" USING btree ("_path");
  CREATE UNIQUE INDEX "category_content_blocks_category_grid_locales_locale_parent_" ON "payload"."category_content_blocks_category_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_category_grid_locales_parent_id_idx" ON "payload"."category_content_blocks_category_grid_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_image_text_order_idx" ON "payload"."category_content_blocks_image_text" USING btree ("_order");
  CREATE INDEX "category_content_blocks_image_text_parent_id_idx" ON "payload"."category_content_blocks_image_text" USING btree ("_parent_id");
  CREATE INDEX "category_content_blocks_image_text_path_idx" ON "payload"."category_content_blocks_image_text" USING btree ("_path");
  CREATE INDEX "category_content_blocks_image_text_image_idx" ON "payload"."category_content_blocks_image_text" USING btree ("image_id");
  CREATE UNIQUE INDEX "category_content_blocks_image_text_locales_locale_parent_id_" ON "payload"."category_content_blocks_image_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "category_content_blocks_image_text_locales_parent_id_idx" ON "payload"."category_content_blocks_image_text_locales" USING btree ("_parent_id");
  CREATE INDEX "category_content_category_handle_idx" ON "payload"."category_content" USING btree ("category_handle");
  CREATE INDEX "category_content_updated_at_idx" ON "payload"."category_content" USING btree ("updated_at");
  CREATE INDEX "category_content_created_at_idx" ON "payload"."category_content" USING btree ("created_at");
  CREATE INDEX "category_content__status_idx" ON "payload"."category_content" USING btree ("_status");
  CREATE INDEX "_category_content_v_version_stores_order_idx" ON "payload"."_category_content_v_version_stores" USING btree ("order");
  CREATE INDEX "_category_content_v_version_stores_parent_idx" ON "payload"."_category_content_v_version_stores" USING btree ("parent_id");
  CREATE INDEX "_category_content_v_version_stores_value_idx" ON "payload"."_category_content_v_version_stores" USING btree ("value");
  CREATE INDEX "_category_content_v_blocks_hero_order_idx" ON "payload"."_category_content_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_hero_parent_id_idx" ON "payload"."_category_content_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_hero_path_idx" ON "payload"."_category_content_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_category_content_v_blocks_hero_image_idx" ON "payload"."_category_content_v_blocks_hero" USING btree ("image_id");
  CREATE INDEX "_category_content_v_blocks_hero_mobile_image_idx" ON "payload"."_category_content_v_blocks_hero" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "_category_content_v_blocks_hero_locales_locale_parent_id_uni" ON "payload"."_category_content_v_blocks_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_hero_locales_parent_id_idx" ON "payload"."_category_content_v_blocks_hero_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_banners_order_idx" ON "payload"."_category_content_v_blocks_banner_row_banners" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_banner_row_banners_parent_id_idx" ON "payload"."_category_content_v_blocks_banner_row_banners" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_banners_image_idx" ON "payload"."_category_content_v_blocks_banner_row_banners" USING btree ("image_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_banners_mobile_ima_idx" ON "payload"."_category_content_v_blocks_banner_row_banners" USING btree ("mobile_image_id");
  CREATE UNIQUE INDEX "_category_content_v_blocks_banner_row_banners_locales_locale" ON "payload"."_category_content_v_blocks_banner_row_banners_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_banners_locales_pa_idx" ON "payload"."_category_content_v_blocks_banner_row_banners_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_order_idx" ON "payload"."_category_content_v_blocks_banner_row" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_banner_row_parent_id_idx" ON "payload"."_category_content_v_blocks_banner_row" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_banner_row_path_idx" ON "payload"."_category_content_v_blocks_banner_row" USING btree ("_path");
  CREATE INDEX "_category_content_v_blocks_usp_bar_items_order_idx" ON "payload"."_category_content_v_blocks_usp_bar_items" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_usp_bar_items_parent_id_idx" ON "payload"."_category_content_v_blocks_usp_bar_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_category_content_v_blocks_usp_bar_items_locales_locale_pare" ON "payload"."_category_content_v_blocks_usp_bar_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_usp_bar_items_locales_parent__idx" ON "payload"."_category_content_v_blocks_usp_bar_items_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_usp_bar_order_idx" ON "payload"."_category_content_v_blocks_usp_bar" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_usp_bar_parent_id_idx" ON "payload"."_category_content_v_blocks_usp_bar" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_usp_bar_path_idx" ON "payload"."_category_content_v_blocks_usp_bar" USING btree ("_path");
  CREATE INDEX "_category_content_v_blocks_rich_text_order_idx" ON "payload"."_category_content_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_rich_text_parent_id_idx" ON "payload"."_category_content_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_rich_text_path_idx" ON "payload"."_category_content_v_blocks_rich_text" USING btree ("_path");
  CREATE UNIQUE INDEX "_category_content_v_blocks_rich_text_locales_locale_parent_i" ON "payload"."_category_content_v_blocks_rich_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_rich_text_locales_parent_id_idx" ON "payload"."_category_content_v_blocks_rich_text_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_product_carousel_produc_0fc74a68_idx" ON "payload"."_category_content_v_blocks_product_carousel_product_handles" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_product_carousel_produc_348b47e8_idx" ON "payload"."_category_content_v_blocks_product_carousel_product_handles" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_product_carousel_order_idx" ON "payload"."_category_content_v_blocks_product_carousel" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_product_carousel_parent_id_idx" ON "payload"."_category_content_v_blocks_product_carousel" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_product_carousel_path_idx" ON "payload"."_category_content_v_blocks_product_carousel" USING btree ("_path");
  CREATE UNIQUE INDEX "_category_content_v_blocks_product_carousel_locales_locale_p" ON "payload"."_category_content_v_blocks_product_carousel_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_product_carousel_locales_pare_idx" ON "payload"."_category_content_v_blocks_product_carousel_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_categories_order_idx" ON "payload"."_category_content_v_blocks_category_grid_categories" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_category_grid_categorie_0f8caddc_idx" ON "payload"."_category_content_v_blocks_category_grid_categories" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_categories_imag_idx" ON "payload"."_category_content_v_blocks_category_grid_categories" USING btree ("image_id");
  CREATE UNIQUE INDEX "_category_content_v_blocks_category_grid_categories_locales_" ON "payload"."_category_content_v_blocks_category_grid_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_categories_loca_idx" ON "payload"."_category_content_v_blocks_category_grid_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_order_idx" ON "payload"."_category_content_v_blocks_category_grid" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_category_grid_parent_id_idx" ON "payload"."_category_content_v_blocks_category_grid" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_path_idx" ON "payload"."_category_content_v_blocks_category_grid" USING btree ("_path");
  CREATE UNIQUE INDEX "_category_content_v_blocks_category_grid_locales_locale_pare" ON "payload"."_category_content_v_blocks_category_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_category_grid_locales_parent__idx" ON "payload"."_category_content_v_blocks_category_grid_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_image_text_order_idx" ON "payload"."_category_content_v_blocks_image_text" USING btree ("_order");
  CREATE INDEX "_category_content_v_blocks_image_text_parent_id_idx" ON "payload"."_category_content_v_blocks_image_text" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_blocks_image_text_path_idx" ON "payload"."_category_content_v_blocks_image_text" USING btree ("_path");
  CREATE INDEX "_category_content_v_blocks_image_text_image_idx" ON "payload"."_category_content_v_blocks_image_text" USING btree ("image_id");
  CREATE UNIQUE INDEX "_category_content_v_blocks_image_text_locales_locale_parent_" ON "payload"."_category_content_v_blocks_image_text_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_category_content_v_blocks_image_text_locales_parent_id_idx" ON "payload"."_category_content_v_blocks_image_text_locales" USING btree ("_parent_id");
  CREATE INDEX "_category_content_v_parent_idx" ON "payload"."_category_content_v" USING btree ("parent_id");
  CREATE INDEX "_category_content_v_version_version_category_handle_idx" ON "payload"."_category_content_v" USING btree ("version_category_handle");
  CREATE INDEX "_category_content_v_version_version_updated_at_idx" ON "payload"."_category_content_v" USING btree ("version_updated_at");
  CREATE INDEX "_category_content_v_version_version_created_at_idx" ON "payload"."_category_content_v" USING btree ("version_created_at");
  CREATE INDEX "_category_content_v_version_version__status_idx" ON "payload"."_category_content_v" USING btree ("version__status");
  CREATE INDEX "_category_content_v_created_at_idx" ON "payload"."_category_content_v" USING btree ("created_at");
  CREATE INDEX "_category_content_v_updated_at_idx" ON "payload"."_category_content_v" USING btree ("updated_at");
  CREATE INDEX "_category_content_v_snapshot_idx" ON "payload"."_category_content_v" USING btree ("snapshot");
  CREATE INDEX "_category_content_v_published_locale_idx" ON "payload"."_category_content_v" USING btree ("published_locale");
  CREATE INDEX "_category_content_v_latest_idx" ON "payload"."_category_content_v" USING btree ("latest");
  CREATE INDEX "_category_content_v_autosave_idx" ON "payload"."_category_content_v" USING btree ("autosave");
  CREATE INDEX "media_updated_at_idx" ON "payload"."media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "payload"."media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "payload"."media" USING btree ("filename");
  CREATE INDEX "media_sizes_mobile_sizes_mobile_filename_idx" ON "payload"."media" USING btree ("sizes_mobile_filename");
  CREATE INDEX "media_sizes_tablet_sizes_tablet_filename_idx" ON "payload"."media" USING btree ("sizes_tablet_filename");
  CREATE INDEX "media_sizes_desktop_sizes_desktop_filename_idx" ON "payload"."media" USING btree ("sizes_desktop_filename");
  CREATE UNIQUE INDEX "media_locales_locale_parent_id_unique" ON "payload"."media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media_locales_parent_id_idx" ON "payload"."media_locales" USING btree ("_parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "payload"."users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "payload"."users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "payload"."users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "payload"."users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "payload"."users" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload"."payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload"."payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload"."payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload"."payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload"."payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload"."payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload"."payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_category_content_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("category_content_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload"."payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload"."payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload"."payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload"."payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload"."payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload"."payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload"."payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload"."payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload"."payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "payload"."pages_stores" CASCADE;
  DROP TABLE "payload"."pages_blocks_hero" CASCADE;
  DROP TABLE "payload"."pages_blocks_hero_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_banner_row_banners" CASCADE;
  DROP TABLE "payload"."pages_blocks_banner_row_banners_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_banner_row" CASCADE;
  DROP TABLE "payload"."pages_blocks_product_carousel_product_handles" CASCADE;
  DROP TABLE "payload"."pages_blocks_product_carousel" CASCADE;
  DROP TABLE "payload"."pages_blocks_product_carousel_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_category_grid_categories" CASCADE;
  DROP TABLE "payload"."pages_blocks_category_grid_categories_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_category_grid" CASCADE;
  DROP TABLE "payload"."pages_blocks_category_grid_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_image_text" CASCADE;
  DROP TABLE "payload"."pages_blocks_image_text_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."pages_blocks_rich_text_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_usp_bar_items" CASCADE;
  DROP TABLE "payload"."pages_blocks_usp_bar_items_locales" CASCADE;
  DROP TABLE "payload"."pages_blocks_usp_bar" CASCADE;
  DROP TABLE "payload"."pages" CASCADE;
  DROP TABLE "payload"."pages_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_version_stores" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_hero" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_hero_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_banner_row_banners" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_banner_row_banners_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_banner_row" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_product_carousel_product_handles" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_product_carousel" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_product_carousel_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_category_grid_categories" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_category_grid_categories_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_category_grid" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_category_grid_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_image_text" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_image_text_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_rich_text_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_usp_bar_items" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_usp_bar_items_locales" CASCADE;
  DROP TABLE "payload"."_pages_v_blocks_usp_bar" CASCADE;
  DROP TABLE "payload"."_pages_v" CASCADE;
  DROP TABLE "payload"."_pages_v_locales" CASCADE;
  DROP TABLE "payload"."category_content_stores" CASCADE;
  DROP TABLE "payload"."category_content_blocks_hero" CASCADE;
  DROP TABLE "payload"."category_content_blocks_hero_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_banner_row_banners" CASCADE;
  DROP TABLE "payload"."category_content_blocks_banner_row_banners_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_banner_row" CASCADE;
  DROP TABLE "payload"."category_content_blocks_usp_bar_items" CASCADE;
  DROP TABLE "payload"."category_content_blocks_usp_bar_items_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_usp_bar" CASCADE;
  DROP TABLE "payload"."category_content_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."category_content_blocks_rich_text_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_product_carousel_product_handles" CASCADE;
  DROP TABLE "payload"."category_content_blocks_product_carousel" CASCADE;
  DROP TABLE "payload"."category_content_blocks_product_carousel_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_category_grid_categories" CASCADE;
  DROP TABLE "payload"."category_content_blocks_category_grid_categories_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_category_grid" CASCADE;
  DROP TABLE "payload"."category_content_blocks_category_grid_locales" CASCADE;
  DROP TABLE "payload"."category_content_blocks_image_text" CASCADE;
  DROP TABLE "payload"."category_content_blocks_image_text_locales" CASCADE;
  DROP TABLE "payload"."category_content" CASCADE;
  DROP TABLE "payload"."_category_content_v_version_stores" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_hero" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_hero_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_banner_row_banners" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_banner_row_banners_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_banner_row" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_usp_bar_items" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_usp_bar_items_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_usp_bar" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_rich_text" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_rich_text_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_product_carousel_product_handles" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_product_carousel" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_product_carousel_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_category_grid_categories" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_category_grid_categories_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_category_grid" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_category_grid_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_image_text" CASCADE;
  DROP TABLE "payload"."_category_content_v_blocks_image_text_locales" CASCADE;
  DROP TABLE "payload"."_category_content_v" CASCADE;
  DROP TABLE "payload"."media" CASCADE;
  DROP TABLE "payload"."media_locales" CASCADE;
  DROP TABLE "payload"."users_sessions" CASCADE;
  DROP TABLE "payload"."users" CASCADE;
  DROP TABLE "payload"."payload_kv" CASCADE;
  DROP TABLE "payload"."payload_locked_documents" CASCADE;
  DROP TABLE "payload"."payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload"."payload_preferences" CASCADE;
  DROP TABLE "payload"."payload_preferences_rels" CASCADE;
  DROP TABLE "payload"."payload_migrations" CASCADE;
  DROP TYPE "payload"."_locales";
  DROP TYPE "payload"."enum_pages_stores";
  DROP TYPE "payload"."enum_pages_blocks_hero_align";
  DROP TYPE "payload"."enum_pages_blocks_hero_theme";
  DROP TYPE "payload"."enum_pages_blocks_product_carousel_source";
  DROP TYPE "payload"."enum_pages_blocks_image_text_image_position";
  DROP TYPE "payload"."enum_pages_blocks_usp_bar_items_icon";
  DROP TYPE "payload"."enum_pages_status";
  DROP TYPE "payload"."enum__pages_v_version_stores";
  DROP TYPE "payload"."enum__pages_v_blocks_hero_align";
  DROP TYPE "payload"."enum__pages_v_blocks_hero_theme";
  DROP TYPE "payload"."enum__pages_v_blocks_product_carousel_source";
  DROP TYPE "payload"."enum__pages_v_blocks_image_text_image_position";
  DROP TYPE "payload"."enum__pages_v_blocks_usp_bar_items_icon";
  DROP TYPE "payload"."enum__pages_v_version_status";
  DROP TYPE "payload"."enum__pages_v_published_locale";
  DROP TYPE "payload"."enum_category_content_stores";
  DROP TYPE "payload"."enum_category_content_blocks_hero_align";
  DROP TYPE "payload"."enum_category_content_blocks_hero_theme";
  DROP TYPE "payload"."enum_category_content_blocks_usp_bar_items_icon";
  DROP TYPE "payload"."enum_category_content_blocks_product_carousel_source";
  DROP TYPE "payload"."enum_category_content_blocks_image_text_image_position";
  DROP TYPE "payload"."enum_category_content_status";
  DROP TYPE "payload"."enum__category_content_v_version_stores";
  DROP TYPE "payload"."enum__category_content_v_blocks_hero_align";
  DROP TYPE "payload"."enum__category_content_v_blocks_hero_theme";
  DROP TYPE "payload"."enum__category_content_v_blocks_usp_bar_items_icon";
  DROP TYPE "payload"."enum__category_content_v_blocks_product_carousel_source";
  DROP TYPE "payload"."enum__category_content_v_blocks_image_text_image_position";
  DROP TYPE "payload"."enum__category_content_v_version_status";
  DROP TYPE "payload"."enum__category_content_v_published_locale";
  DROP TYPE "payload"."enum_users_role";`)
}
