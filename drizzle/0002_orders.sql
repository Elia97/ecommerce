SET LOCAL lock_timeout = '5s';--> statement-breakpoint
CREATE TABLE "order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"status" text NOT NULL,
	"carrier_id" uuid,
	"tracking_code" text,
	"email" text NOT NULL,
	"locale" text NOT NULL,
	"phone" text,
	"ship_first_name" text NOT NULL,
	"ship_last_name" text NOT NULL,
	"ship_address" text NOT NULL,
	"ship_postal_code" text NOT NULL,
	"ship_city" text NOT NULL,
	"ship_province" text,
	"ship_country" text NOT NULL,
	"bill_first_name" text,
	"bill_last_name" text,
	"bill_address" text,
	"bill_postal_code" text,
	"bill_city" text,
	"bill_province" text,
	"bill_country" text,
	"currency" text NOT NULL,
	"goods_cents" integer NOT NULL,
	"shipping_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_number_unique" UNIQUE("number"),
	CONSTRAINT "order_currency_iso_4217" CHECK ("order"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "order_ship_country_iso_3166" CHECK ("order"."ship_country" ~ '^[A-Z]{2}$'),
	CONSTRAINT "order_amounts_positive" CHECK ("order"."goods_cents" >= 0 and "order"."shipping_cents" >= 0),
	CONSTRAINT "order_amounts_add_up" CHECK ("order"."goods_cents" + "order"."shipping_cents" = "order"."total_cents"),
	CONSTRAINT "order_billing_all_or_none" CHECK (("order"."bill_first_name" is null) = ("order"."bill_country" is null) and ("order"."bill_last_name" is null) = ("order"."bill_country" is null) and ("order"."bill_address" is null) = ("order"."bill_country" is null) and ("order"."bill_postal_code" is null) = ("order"."bill_country" is null) and ("order"."bill_city" is null) = ("order"."bill_country" is null)),
	CONSTRAINT "order_status_known" CHECK ("order"."status" in ('preparing', 'shipped', 'delivered')),
	CONSTRAINT "order_shipment_complete" CHECK ("order"."status" in ('preparing') or ("order"."carrier_id" is not null and "order"."tracking_code" is not null and btrim("order"."tracking_code") <> ''))
);
--> statement-breakpoint
CREATE TABLE "order_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"variant_id" uuid,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_cents" integer NOT NULL,
	CONSTRAINT "order_line_quantity_positive" CHECK ("order_line"."quantity" > 0),
	CONSTRAINT "order_line_unit_positive" CHECK ("order_line"."unit_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "order_transition" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"from_status" text NOT NULL,
	"to_status" text NOT NULL,
	"actor_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_transition_allowed" CHECK (("order_transition"."from_status", "order_transition"."to_status") in (('preparing', 'shipped'), ('shipped', 'delivered')))
);
--> statement-breakpoint
CREATE TABLE "carrier" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"tracking_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "carrier_code_unique" UNIQUE("code"),
	CONSTRAINT "carrier_tracking_url_template" CHECK ("carrier"."tracking_url" is null or ("carrier"."tracking_url" like 'https://%' and strpos("carrier"."tracking_url", '{codice}') > 0))
);
--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_carrier_id_carrier_id_fk" FOREIGN KEY ("carrier_id") REFERENCES "public"."carrier"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_line" ADD CONSTRAINT "order_line_variant_id_product_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_transition" ADD CONSTRAINT "order_transition_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_transition" ADD CONSTRAINT "order_transition_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_status_number_idx" ON "order" USING btree ("status","number");--> statement-breakpoint
CREATE INDEX "order_email_lower_idx" ON "order" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "order_line_order_idx" ON "order_line" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_transition_order_created_idx" ON "order_transition" USING btree ("order_id","created_at");