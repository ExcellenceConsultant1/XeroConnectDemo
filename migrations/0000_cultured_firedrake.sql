CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password" text NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "xero_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"expires_at" bigint
);
